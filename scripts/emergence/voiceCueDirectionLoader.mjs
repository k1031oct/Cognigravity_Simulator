/**
 * 測定のみ（voiceCueDirectionProbe.ts 用の読み込みの差し込み）。ディスクの src は書き換えない。
 * src/engine/WInference.ts と src/engine/InformationPropagation.ts を読み込む時だけ、メモリ上の写しに「外から数える呼び出し」を足す：
 *   - utter・hearVoice・seeSign（2026-12-22 以降の src にだけある）・moveGuess を同じ名前の包みで囲み、元の本体はそのまま呼ぶ（引数・戻り値・呼ぶ順は変えない）
 *   - utter の中の三か所（話した直後・届く様式か・聞き手ごと）で、すでに計算済みの値を globalThis.__vp へ渡す
 * __vp は数えるだけで値を返さず、判断へ戻さない。hearVoice の perceived は元のとおり一度だけ・同じ所で呼ばれる（結果を写すだけ）。
 * 当てる文字列が一度ずつ見つからなければ例外で止める（測定を黙って欠かさない）。
 */
const PATCHES = {
  'src/engine/InformationPropagation.ts': [
    ['export function utter(', 'function __orig_utter('],
    ['  stats.utterances++;\n', '  stats.utterances++;\n  (globalThis as any).__vp?.spoke(range);\n'],
    ['  if (range <= 0 || !def.topics.includes(packet.topic)) return understood;\n', '  (globalThis as any).__vp?.carry(range > 0, def.topics.includes(packet.topic));\n  if (range <= 0 || !def.topics.includes(packet.topic)) return understood;\n'],
    // 2026-12-22 以降（seeSign を足した src）は if の後が「{」で改行。前の src（e954596 まで）は同じ行に hearVoice。どちらか一つが1回だけ当たる
    [['    if (Math.min(def.maxFidelity, plain) >= UNDERSTAND_FIDELITY) {\n      hearVoice(', '    if (Math.min(def.maxFidelity, plain) >= UNDERSTAND_FIDELITY) hearVoice('], (from) => '    (globalThis as any).__vp?.listener(l, plain, def.maxFidelity, modality, mistLoss, UNDERSTAND_FIDELITY);\n' + from],
  ],
  'src/engine/WInference.ts': [
    ['export function hearVoice(', 'function __orig_hearVoice('],
    ['export function moveGuess(', 'function __orig_moveGuess('],
    [['export function seeSign(', null], () => 'function __orig_seeSign('],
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
/*__SEESIGN__*/
export function moveGuess(state: SimulationWorldState, observer: WorldAgent, c: ContactMemory, cue: WCue, clarity: number, perceived: boolean): void {
  const h = (globalThis as any).__vp;
  const before = c.guessW ? [c.guessW[0], c.guessW[1], c.guessW[2], c.guessW[3]] : null;
  __orig_moveGuess(state, observer, c, cue, clarity, perceived);
  h?.move(observer, c, cue.how, before, perceived);
}
`,
};
const SEESIGN_TAIL = `
export function seeSign(state: SimulationWorldState, l: WorldAgent, speaker: WorldAgent, topic: InfoTopic, channel: CommChannel, perceived: () => boolean): void {
  const h = (globalThis as any).__vp;
  if (channel === 'finger_sign') h?.sign(l, speaker, topic, channel, signCue(topic, channel) !== null);
  __orig_seeSign(state, l, speaker, topic, channel, () => {
    const r = perceived();
    h?.signPerceived(r);
    return r;
  });
  if (channel === 'finger_sign') h?.signDone();
}
`;
export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  for (const [path, list] of Object.entries(PATCHES)) {
    if (!url.endsWith('/' + path)) continue;
    let s = typeof r.source === 'string' ? r.source : Buffer.from(r.source).toString('utf8');
    let hasSign = false;
    for (const [from, to] of list) {
      // from が配列なら候補（null は「無くてもよい」）。to が関数なら当たった文字列から作る
      const cands = Array.isArray(from) ? from : [from];
      const hit = cands.filter((x) => x !== null && s.split(x).length - 1 === 1);
      if (hit.length !== 1) {
        if (cands.includes(null) && hit.length === 0) continue;
        throw new Error(`voiceCueDirectionLoader: ${path} の当てる文字列が1回だけ当たらない: ${JSON.stringify(cands)}`);
      }
      if (hit[0] === 'export function seeSign(') hasSign = true;
      s = s.replace(hit[0], typeof to === 'function' ? to(hit[0]) : to);
    }
    return { ...r, source: s + TAILS[path].replace('/*__SEESIGN__*/', hasSign ? SEESIGN_TAIL : '') };
  }
  return r;
}
