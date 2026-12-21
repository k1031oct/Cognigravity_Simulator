/**
 * 測定のみ（voiceCueDirectionProbe.ts 用の読み込みの差し込み）。ディスクの src は書き換えない。
 * src/engine/WInference.ts と src/engine/InformationPropagation.ts を読み込む時だけ、メモリ上の写しに「外から数える呼び出し」を足す：
 *   - utter・hearVoice・moveGuess を同じ名前の包みで囲み、元の本体はそのまま呼ぶ（引数・戻り値・呼ぶ順は変えない）
 *   - utter の中の三か所（話した直後・届く様式か・聞き手ごと）で、すでに計算済みの値を globalThis.__vp へ渡す
 * __vp は数えるだけで値を返さず、判断へ戻さない。hearVoice の perceived は元のとおり一度だけ・同じ所で呼ばれる（結果を写すだけ）。
 * 当てる文字列が一度ずつ見つからなければ例外で止める（測定を黙って欠かさない）。
 */
const PATCHES = {
  'src/engine/InformationPropagation.ts': [
    ['export function utter(', 'function __orig_utter('],
    ['  stats.utterances++;\n', '  stats.utterances++;\n  (globalThis as any).__vp?.spoke(range);\n'],
    ['  if (range <= 0 || !def.topics.includes(packet.topic)) return understood;\n', '  (globalThis as any).__vp?.carry(range > 0, def.topics.includes(packet.topic));\n  if (range <= 0 || !def.topics.includes(packet.topic)) return understood;\n'],
    ['    if (Math.min(def.maxFidelity, plain) >= UNDERSTAND_FIDELITY) hearVoice(', '    (globalThis as any).__vp?.listener(l, plain, def.maxFidelity, modality, mistLoss, UNDERSTAND_FIDELITY);\n    if (Math.min(def.maxFidelity, plain) >= UNDERSTAND_FIDELITY) hearVoice('],
  ],
  'src/engine/WInference.ts': [
    ['export function hearVoice(', 'function __orig_hearVoice('],
    ['export function moveGuess(', 'function __orig_moveGuess('],
  ],
};
const TAILS = {
  'src/engine/InformationPropagation.ts': `
export function utter(...args: Parameters<typeof __orig_utter>): WorldAgent[] {
  const h = (globalThis as any).__vp;
  h?.enter(args[2], args[3].topic, args[5]);
  try {
    return __orig_utter(...args);
  } finally {
    h?.exit();
  }
}
`,
  'src/engine/WInference.ts': `
export function hearVoice(state: SimulationWorldState, l: WorldAgent, speaker: WorldAgent, topic: InfoTopic, channel: CommChannel, perceived: () => boolean): void {
  const h = (globalThis as any).__vp;
  h?.voice(l, speaker, topic, channel, voiceCue(topic, channel) !== null);
  __orig_hearVoice(state, l, speaker, topic, channel, () => {
    const r = perceived();
    h?.perceived(r);
    return r;
  });
  h?.voiceDone();
}
export function moveGuess(state: SimulationWorldState, observer: WorldAgent, c: ContactMemory, cue: WCue, clarity: number, perceived: boolean): void {
  const h = (globalThis as any).__vp;
  const before = c.guessW ? [c.guessW[0], c.guessW[1], c.guessW[2], c.guessW[3]] : null;
  __orig_moveGuess(state, observer, c, cue, clarity, perceived);
  h?.move(observer, c, cue.how, before, perceived);
}
`,
};
export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  for (const [path, list] of Object.entries(PATCHES)) {
    if (!url.endsWith('/' + path)) continue;
    let s = typeof r.source === 'string' ? r.source : Buffer.from(r.source).toString('utf8');
    for (const [from, to] of list) {
      const n = s.split(from).length - 1;
      if (n !== 1) throw new Error(`voiceCueDirectionLoader: ${path} の当てる文字列が ${n} 回（1回であるべき）: ${JSON.stringify(from)}`);
      s = s.replace(from, to);
    }
    return { ...r, source: s + TAILS[path] };
  }
  return r;
}
