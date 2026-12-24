/**
 * 測定のみ（src は書き換えない。判断へ戻さない）。声の手がかり（WInference.voiceCue／hearVoice、185b3c9）の段ごとの内訳を、
 * 話し手と聞き手の種の組（向き）ごとに数える。山の民→海の民の推量が立ち、海の民→山の民の推量が 0 のままの理由を段で分ける。
 *
 * 使い方（読み込みの差し込みが要る）:
 *   node --import tsx --import ./scripts/emergence/voiceCueDirectionHook.mjs scripts/emergence/voiceCueDirectionProbe.ts <seed=1000> <ticks=3000>
 * 条件は perceivedContactProbe.ts・relayPlaceMateTrack.ts と同じ（三機構すべて有効、METER_COMPARE on）。
 *
 * 向きの書き方：
 *   - 声の段（発話・届き・手がかり）は「話し手→聞き手」。推量を持つのは聞き手
 *   - 蓄積の呼び出し（前の報告の 616 件の表）は「推量の持ち主→相手」（relayPlaceMateTrack と同じ。持ち主＝聞き手、相手＝話し手）
 *   - 例：前の報告の「山の民→海の民で推量あり 616」は、持ち主＝意識直後の山の民、相手＝海の民。声で言えば 話し手＝海の民 → 聞き手＝山の民
 *
 * 段（utter の中の順。voiceCueDirectionLoader.mjs が外から写す。値・規則はそのまま）：
 *   U1 発話の呼び出し（utter に入った。話す番・鉱脈の発見・警告・助けを求める声・作り方を答える）
 *   U2 話した（stats.utterances が増えた＝言葉のない子の止め・霧で黙るの止めを抜けた）
 *   U3 様式が話題を運び届く距離が正（届く範囲の聞き手を数え始める）
 *   L1 届く範囲の聞き手（聞き手ごと）
 *   L2 言葉の理解を掛ける前の正確さ ≥ UNDERSTAND_FIDELITY（＝hearVoice が呼ばれた）
 *   C1 voiceCue が手がかりを返した（緊急の声 threat・sos と手話 finger_sign は返さない）
 *   C2 聞き手が話し手を知覚していた（perceivesPerson。C1 を通った時だけ呼ばれる）
 *   C3 聞き手の接触の記憶に話し手がいた（V7 の前提。C1・C2 を通った時だけ見る。C1 で止まった件も、器にいたかは外から読んで別欄に出す）
 *   C4 推量が動いた（新しく持ち始めた／既にあった）・動きが 0 か
 * 2026-12-22 から（seeSign のある src）：手話の手がかり（見た行い）の段を同じ形で S0〜S4 として数える（S0 seeSign が手話で呼ばれた、
 *   S1 手がかり／緊急の話題で手がかりにしない、S2 知覚していない、S3 器に話し手がいない、S4 推量が動いた）。
 *   moveGuess の経路名は、手話の発話の中の「見た行い」を「見た行い(手話)」として数える（職・掘るの見た行いは発話の外で呼ばれる）
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { ContactMemory } from '../../src/models/RelationTypes';
import { mateConsentSummary } from '../../src/engine/MateConsentMeter';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
setMeterCompare(true);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 3000);

const tag = (a: WorldAgent): string =>
  a.species === 'highlander' ? (a.genesis === 'conscious' ? '山の民(意識直後)' : a.genesis === 'climbed' ? '山の民(登り終えた)' : `山の民(${a.genesis})`) : a.species === 'abyssal' ? '海の民' : '人間';

const c: Record<string, number> = {};
const bump = (k: string, n = 1): void => {
  c[k] = (c[k] ?? 0) + n;
};

interface Ctx {
  speaker: WorldAgent;
  topic: string;
  channel: string;
  /** 今の hearVoice の聞き手（無ければ null） */
  voice: { l: WorldAgent; key: string; cue: boolean; perceived: boolean | null } | null;
  /** 今の seeSign の見る側（無ければ null） */
  sign?: { l: WorldAgent; key: string; cue: boolean; perceived: boolean | null } | null;
}
const stack: Ctx[] = [];

/** 推量の出どころ（接触の記憶 c ごと。押し出されて作り直された器は別の記録） */
interface Prov {
  firstHow: string;
  firstCtx: string;
  moves: Record<string, number>;
}
const prov = new WeakMap<ContactMemory, Prov>();
/** 聞き手→話し手の組（id）ごとの声の段の延べ */
const pairVoice = new Map<string, Record<string, number>>();
const pv = (l: number, s: number): Record<string, number> => {
  const k = `${l}>${s}`;
  let r = pairVoice.get(k);
  if (!r) pairVoice.set(k, (r = {}));
  return r;
};

const bandOf = (v: number): string => (v >= 0.3 ? '≥0.3' : v >= 0.2 ? '0.2-0.3' : v >= 0.1 ? '0.1-0.2' : '<0.1');

(globalThis as any).__vp = {
  enter(speaker: WorldAgent, topic: string, channel: string) {
    stack.push({ speaker, topic, channel, voice: null });
    bump(`U1 発話の呼び出し:${tag(speaker)}:${topic}/${channel}`);
  },
  exit() {
    stack.pop();
  },
  spoke(range: number) {
    const x = stack[stack.length - 1];
    bump(`U2 話した:${tag(x.speaker)}:${x.topic}/${x.channel}`);
    if (range <= 0) bump(`U2 話した:${tag(x.speaker)}:${x.topic}/${x.channel}:届く距離が0以下`);
  },
  carry(rangeOk: boolean, topicOk: boolean) {
    const x = stack[stack.length - 1];
    if (rangeOk && topicOk) bump(`U3 届く範囲の聞き手を数え始めた:${tag(x.speaker)}:${x.topic}/${x.channel}`);
    else bump(`U3 止まった:${tag(x.speaker)}:${x.topic}/${x.channel}:${!topicOk ? '様式が話題を運ばない' : '届く距離が0以下'}`);
  },
  listener(l: WorldAgent, plain: number, maxF: number, modality: number, mistLoss: number, thr: number) {
    const x = stack[stack.length - 1];
    const d = `${tag(x.speaker)}→${tag(l)}`;
    const f = Math.min(maxF, plain);
    bump(`L1 届く範囲の聞き手:${d}`);
    bump(`L1 届く範囲の聞き手:${d}:${x.topic}/${x.channel}`);
    bump(`L1 様式の受け取りやすさ:${d}:${x.channel}:${modality}`);
    if (f >= thr) bump(`L2 理解前の正確さ≥閾値（hearVoice へ）:${d}`);
    else {
      bump(`L2 理解前の正確さ<閾値（声が届かない）:${d}`);
      bump(`L2 理解前の正確さ<閾値（声が届かない）:${d}:${x.topic}/${x.channel}:正確さ ${bandOf(f)}・霧の損 ${mistLoss < 1 ? 'あり' : 'なし'}`);
    }
  },
  voice(l: WorldAgent, speaker: WorldAgent, topic: string, channel: string, cue: boolean) {
    const x = stack[stack.length - 1];
    const d = `${tag(speaker)}→${tag(l)}`;
    const inMem = l.contacts.some((m) => m.fromId === speaker.id);
    x.voice = { l, key: d, cue, perceived: null };
    const r = pv(l.id, speaker.id);
    bump(`C0 hearVoice:${d}`);
    bump(`C0 hearVoice:${d}:${topic}/${channel}`);
    if (!cue) {
      const why = topic === 'threat' || topic === 'sos' ? '緊急の声' : '手話';
      bump(`C1 手がかりにしない:${d}:${why}`);
      bump(`C1 手がかりにしない:${d}:${why}:${topic}/${channel}:聞き手の器に話し手が${inMem ? 'いた' : 'いない'}（外から読んだ）`);
      r[`C1 手がかりにしない:${why}`] = (r[`C1 手がかりにしない:${why}`] ?? 0) + 1;
    } else {
      bump(`C1 手がかりが出た:${d}`);
      bump(`C1 手がかりが出た:${d}:${topic}/${channel}`);
      r['C1 手がかりが出た'] = (r['C1 手がかりが出た'] ?? 0) + 1;
      if (!inMem) {
        // C2 を通ったかは perceived で分かる（器の確認は知覚の後）
      }
    }
  },
  perceived(p: boolean) {
    const x = stack[stack.length - 1];
    if (x.voice) x.voice.perceived = p;
  },
  voiceDone() {
    const x = stack[stack.length - 1];
    const v = x.voice;
    if (!v || !v.cue) {
      x.voice = null;
      return;
    }
    const r = pv(v.l.id, x.speaker.id);
    if (v.perceived === false) {
      bump(`C2 知覚していない（動かない）:${v.key}`);
      r['C2 知覚していない'] = (r['C2 知覚していない'] ?? 0) + 1;
    } else if (!v.l.contacts.some((m) => m.fromId === x.speaker.id)) {
      bump(`C3 器に話し手がいない（動かない。V7）:${v.key}`);
      bump(`C3 器に話し手がいない（動かない。V7）:${v.key}:${x.topic}/${x.channel}`);
      r['C3 器にいない'] = (r['C3 器にいない'] ?? 0) + 1;
    }
    x.voice = null;
  },
  sign(l: WorldAgent, speaker: WorldAgent, topic: string, channel: string, cue: boolean) {
    const x = stack[stack.length - 1];
    const d = `${tag(speaker)}→${tag(l)}`;
    const inMem = l.contacts.some((m) => m.fromId === speaker.id);
    x.sign = { l, key: d, cue, perceived: null };
    const r = pv(l.id, speaker.id);
    bump(`S0 seeSign（手話）:${d}`);
    bump(`S0 seeSign（手話）:${d}:${topic}/${channel}`);
    if (!cue) {
      bump(`S1 手がかりにしない:${d}:緊急の話題`);
      bump(`S1 手がかりにしない:${d}:緊急の話題:${topic}/${channel}:見る側の器に話し手が${inMem ? 'いた' : 'いない'}（外から読んだ）`);
      r['S1 手話:緊急で手がかりにしない'] = (r['S1 手話:緊急で手がかりにしない'] ?? 0) + 1;
    } else {
      bump(`S1 手がかりが出た:${d}`);
      bump(`S1 手がかりが出た:${d}:${topic}/${channel}`);
      r['S1 手話:手がかりが出た'] = (r['S1 手話:手がかりが出た'] ?? 0) + 1;
    }
  },
  signPerceived(p: boolean) {
    const x = stack[stack.length - 1];
    if (x.sign) x.sign.perceived = p;
  },
  signDone() {
    const x = stack[stack.length - 1];
    const v = x.sign;
    if (!v || !v.cue) {
      x.sign = null;
      return;
    }
    const r = pv(v.l.id, x.speaker.id);
    if (v.perceived === false) {
      bump(`S2 知覚していない（動かない）:${v.key}`);
      r['S2 手話:知覚していない'] = (r['S2 手話:知覚していない'] ?? 0) + 1;
    } else if (!v.l.contacts.some((m) => m.fromId === x.speaker.id)) {
      bump(`S3 器に話し手がいない（動かない）:${v.key}`);
      bump(`S3 器に話し手がいない（動かない）:${v.key}:${x.topic}/${x.channel}`);
      r['S3 手話:器にいない'] = (r['S3 手話:器にいない'] ?? 0) + 1;
    }
    x.sign = null;
  },
  move(observer: WorldAgent, cm: ContactMemory, how0: string, before: number[] | null, perceived: boolean) {
    if (!perceived) return;
    const x = stack[stack.length - 1];
    const how = how0 === '見た行い' && x?.sign ? '見た行い(手話)' : how0;
    const ctxs = x ? `${x.topic}/${x.channel}` : '発話の外';
    const other = byIdNow.get(cm.fromId);
    const d = `${other ? tag(other) : '亡くなった人'}→${tag(observer)}`;
    const g = cm.guessW!;
    const moved = before ? Math.abs(g[0] - before[0]) + Math.abs(g[1] - before[1]) + Math.abs(g[2] - before[2]) + Math.abs(g[3] - before[3]) : -1;
    bump(`C4 推量が動いた:${how}:${d}`);
    bump(`C4 推量が動いた:${how}:${d}:${ctxs}:${before ? (moved === 0 ? '既にあった・動き0' : '既にあった・動いた') : '新しく持ち始めた'}`);
    if (how === '声') {
      const r = pv(observer.id, cm.fromId);
      r[before ? 'C4 声で動いた（既にあった）' : 'C4 声で持ち始めた'] = (r[before ? 'C4 声で動いた（既にあった）' : 'C4 声で持ち始めた'] ?? 0) + 1;
    }
    if (how === '見た行い(手話)') {
      const r = pv(observer.id, cm.fromId);
      const k = before ? 'S4 手話で動いた（既にあった）' : 'S4 手話で持ち始めた';
      r[k] = (r[k] ?? 0) + 1;
    }
    let p = prov.get(cm);
    if (!p || !before) {
      // 推量を新しく持ち始めた（または記録より前からある器。測定の始めからなので前者だけのはず）
      p = { firstHow: how, firstCtx: ctxs, moves: {} };
      prov.set(cm, p);
      if (before) bump('出どころ:記録のない器の推量（測定の外で持ち始めた）');
    }
    p.moves[how] = (p.moves[how] ?? 0) + 1;
  },
};

const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();
let byIdNow = new Map<number, WorldAgent>(state.agents.map((a) => [a.id, a]));

const pairs = new Map<string, { guessed: boolean }>();
let recall = 0;
const t0 = Date.now();
for (let t = 0; t < ticks; t++) {
  byIdNow = new Map(state.agents.map((a) => [a.id, a]));
  stepBeat(engine);
  const byId = new Map(state.agents.map((a) => [a.id, a]));
  byIdNow = byId;
  for (const a of state.agents) {
    if (a.species === 'highlander' && a.genesis === 'conscious') {
      bump('個体:山の民(意識直後):Tick×個体');
      if (a.w[1] <= -0.3) bump('個体:山の民(意識直後):w2 ≤ −0.3（ふだんの番に話さない）:Tick×個体');
      if (a.isMute) bump('個体:山の民(意識直後):失語:Tick×個体');
    }
    if (a.species === 'abyssal') {
      bump('個体:海の民:Tick×個体');
      if (a.w[1] <= -0.3) bump('個体:海の民:w2 ≤ −0.3（ふだんの番に話さない）:Tick×個体');
    }
    // 蓄積の呼び出し（relayPlaceMateTrack と同じ見分け方：bondWith の t がこの Tick、意識直後の山の民と海の民の組。a＝推量の持ち主）
    for (const e of a.bondWith) {
      if (e.t !== state.tick) continue;
      const o = byId.get(e.id);
      if (!o || o.species === a.species) continue;
      const hl = a.species === 'highlander' ? a : o.species === 'highlander' ? o : null;
      const ab = a.species === 'abyssal' ? a : o.species === 'abyssal' ? o : null;
      if (!hl || !ab || hl.genesis !== 'conscious') continue;
      recall++;
      const dir = `${tag(a)}→${tag(o)}`;
      const k = `${Math.min(a.id, o.id)}-${Math.max(a.id, o.id)}`;
      let p = pairs.get(k);
      if (!p) pairs.set(k, (p = { guessed: false }));
      const mem = a.contacts.find((x) => x.fromId === o.id);
      const r = pairVoice.get(`${a.id}>${o.id}`) ?? {};
      const hist = Object.keys(r).length ? Object.keys(r).sort().join('＋') : '持ち主が相手の声・手話を一度も受けていない（hearVoice・seeSign とも）';
      bump(`R 蓄積の呼び出し:${dir}`);
      if (!mem) {
        bump(`R 蓄積の呼び出し:${dir}:器に載っていなかった`);
        continue;
      }
      if (!mem.guessW) {
        bump(`R 蓄積の呼び出し:${dir}:推量なし`);
        bump(`R 蓄積の呼び出し:${dir}:推量なし:持ち主が相手の声で通った段（この組の延べに出た段）:${hist}`);
        continue;
      }
      p.guessed = true;
      bump(`R 蓄積の呼び出し:${dir}:推量あり`);
      const pr = prov.get(mem);
      if (!pr) bump(`R 蓄積の呼び出し:${dir}:推量あり:出どころの記録なし`);
      else {
        bump(`R 蓄積の呼び出し:${dir}:推量あり:持ち始めた手がかり ${pr.firstHow}（${pr.firstCtx}）`);
        bump(`R 蓄積の呼び出し:${dir}:推量あり:それまでに当たった手がかり ${Object.keys(pr.moves).sort().join('＋')}`);
      }
      bump(`R 蓄積の呼び出し:${dir}:推量あり:持ち主が相手の声で通った段（この組の延べに出た段）:${hist}`);
    }
  }
}
const pop = (s: string): number => state.agents.filter((a) => a.species === s).length;
console.log(
  JSON.stringify(
    {
      seed,
      ticks,
      secs: Math.round((Date.now() - t0) / 1000),
      population: { human: pop('human'), highlander: pop('highlander'), abyssal: pop('abyssal') },
      recall,
      pairsDistinct: pairs.size,
      pairsWithGuessEver: [...pairs.values()].filter((p) => p.guessed).length,
      mateOffers: (mateConsentSummary(state) as any)?.offers ?? null,
      counts: Object.fromEntries(Object.entries(c).sort()),
      wiVoice: Object.fromEntries(Object.entries(state.familyMeter.counts).filter(([k]) => k.startsWith('W推量:声:') || k.startsWith('W推量:見た行い:') || k.startsWith('W推量:推量が更新された:見た行い') || k.startsWith('W推量:推量を持ち始めた（本人のWから）:見た行い') || k.startsWith('W推量:推量が更新された:声') || k.startsWith('W推量:推量を持ち始めた（本人のWから）:声')).sort()),
    },
    null,
    1
  )
);
