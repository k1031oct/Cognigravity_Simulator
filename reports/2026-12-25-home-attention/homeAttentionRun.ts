/**
 * 通常の世界（シード1000・全人口）の短い実走で、故郷の周期の海の民の行き先と体の状態を数える（測定のみ。src は変えない）。
 * 段の名と段が返した行き先は、JUDGMENT_STAGES の run を包んで読むだけ（返り値は変えない）。homeCensus.ts を手本にした。
 * 経過秒は標準エラーへ出す（標準出力は同じコードなら同じになる）。
 * 使い方: npx tsx reports/2026-12-25-home-attention/homeAttentionRun.ts [拍数=240]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { WorldAgent } from '../../src/models/WorldAgent';
import { JUDGMENT_STAGES } from '../../src/models/OneJudgment';
import { atFeedBand, bodyTermsOf } from '../../src/models/BodyTerms';
import { belowNativeLines } from '../../src/models/SeaHomeward';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { TARGET_PUSH_STOP } from '../../src/models/AgentInteraction';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[] };
const BEATS = Number(process.argv[2] ?? 240);
const NEW_STAGE = '接触した相手への注意（故郷の周期の海の身体）';

const decided = new WeakMap<WorldAgent, { stage: string; x: number; y: number; tick: number; intent: string }>();
for (const s of JUDGMENT_STAGES) {
  const orig = s.run;
  (s as { run: typeof orig }).run = (c) => {
    const p = orig(c);
    if (p) decided.set(c.agent, { stage: s.name, x: p.x, y: p.y, tick: c.state.tick, intent: c.agent.intent });
    return p;
  };
}

const t0 = Date.now();
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);

/** 本人ごとの追跡（毎拍） */
interface Track {
  /** 最後に見た場所へ着いたまま（相手は見えず、91m 以内）の続いた拍 */
  stale: number;
  below: boolean;
  lastFlip: number;
  flips: number;
  wasNew: boolean;
  switches: number;
  newBeats: number;
}
const tracks = new Map<number, Track>();
let visibleBeats = 0, lastSeenBeats = 0, staleBeats = 0, staleMax = 0, belowOn = 0, belowOff = 0, quickReflip = 0, deaths = 0;
const staleStreaks: number[] = [];
/** 注意対象の候補（接触の蓄積 bondWith）を持つ海の民の延べ拍（周期別）。新しい段が0件の時、候補がそもそもいたかを読む */
const bondBeats = { home: 0, away: 0 };
const bondIds = new Set<number>();
let prevIds = new Set<number>(engine.getState().agents.filter((a) => a.species === 'abyssal').map((a) => a.id));
const deathLog: string[] = [];
const last = new Map<number, string>();

function track(beat: number): void {
  const state = engine.getState();
  const abs = state.agents.filter((a) => a.species === 'abyssal');
  const ids = new Set(abs.map((a) => a.id));
  for (const id of prevIds) {
    if (ids.has(id)) continue;
    deaths++;
    deathLog.push(`beat ${beat} ab#${id} gone; previous beat: ${last.get(id) ?? '-'}`);
  }
  prevIds = ids;
  for (const a of abs) {
    const tr = tracks.get(a.id) ?? { stale: 0, below: false, lastFlip: -99, flips: 0, wasNew: false, switches: 0, newBeats: 0 };
    tracks.set(a.id, tr);
    const d = decided.get(a);
    const cur = d && d.tick === state.tick ? d : null;
    const home = a.cycleState === 'home';
    if (a.bondWith.length > 0) {
      bondBeats[home ? 'home' : 'away']++;
      bondIds.add(a.id);
    }
    const isNew = home && cur?.stage === NEW_STAGE;
    let stale = false;
    if (isNew) {
      tr.newBeats++;
      if (cur!.intent.includes('最後に見た場所')) {
        lastSeenBeats++;
        stale = Math.hypot(cur!.x - a.x, cur!.y - a.y) <= TARGET_PUSH_STOP;
      } else visibleBeats++;
    }
    if (stale) {
      tr.stale++;
      staleBeats++;
      staleMax = Math.max(staleMax, tr.stale);
    } else if (tr.stale > 0) {
      staleStreaks.push(tr.stale);
      tr.stale = 0;
    }
    if (home) {
      if (isNew !== tr.wasNew) tr.switches++;
      tr.wasNew = isNew;
      const below = belowNativeLines(a);
      if (below !== tr.below) {
        if (below) belowOn++;
        else belowOff++;
        if (beat - tr.lastFlip <= 3) quickReflip++;
        tr.lastFlip = beat;
        tr.flips++;
        tr.below = below;
      }
    }
    last.set(a.id, `cycle=${a.cycleState} satiety=${a.satiety.toFixed(1)} energy=${a.energy.toFixed(1)} age=${a.age.toFixed(0)}/${a.maxAge.toFixed(0)} stage=${cur?.stage ?? '-'}`);
  }
}

function census(beat: number): void {
  const state = engine.getState();
  const count = (sp: string): WorldAgent[] => state.agents.filter((a) => a.species === sp);
  const abs = count('abyssal');
  const cycles = new Map<string, number>();
  for (const a of abs) cycles.set(a.cycleState, (cycles.get(a.cycleState) ?? 0) + 1);
  const home = abs.filter((a) => a.cycleState === 'home');
  const outside = home.filter((a) => !atFeedBand(bodyTermsOf(a), a)).length;
  const isNew = (a: WorldAgent): boolean => {
    const d = decided.get(a);
    return !!d && d.tick === state.tick && d.stage === NEW_STAGE;
  };
  const stat = (v: number[]): string => (v.length ? `mean=${(v.reduce((s, x) => s + x, 0) / v.length).toFixed(1)} min=${Math.min(...v).toFixed(1)}` : 'n=0');
  console.log(
    `beat ${beat} human=${count('human').length} highlander=${count('highlander').length} abyssal=${abs.length} | cycle ${[...cycles].map(([k, v]) => `${k}=${v}`).join(' ')} | newStage=${abs.filter(isNew).length} homeOutsideFeedBand=${outside}/${home.length} | satiety ${stat(abs.map((a) => a.satiety))} energy ${stat(abs.map((a) => a.energy))} | satiety<30=${abs.filter((a) => a.satiety < 30).length} energy<40=${abs.filter((a) => a.energy < 40).length} either=${abs.filter((a) => a.satiety < 30 || a.energy < 40).length}`
  );
}

console.log(`TARGET_PUSH_STOP=${(TARGET_PUSH_STOP * engine.getState().scale.sizeM).toFixed(0)}m sizeM=${engine.getState().scale.sizeM}`);
for (let beat = 1; beat <= BEATS; beat++) {
  stepBeat(engine);
  track(beat);
  if (beat === 1 || beat % 10 === 0) census(beat);
}
for (const tr of tracks.values()) if (tr.stale > 0) staleStreaks.push(tr.stale);
const all = [...tracks.values()];
console.log('\n# per-beat totals (home-cycle abyssals, abyssal-agent-beats)');
console.log(`new stage beats: visible=${visibleBeats} lastSeen=${lastSeenBeats}; abyssals ever decided by new stage=${all.filter((t) => t.newBeats > 0).length}; max new-stage beats for one abyssal=${Math.max(0, ...all.map((t) => t.newBeats))}`);
console.log(`arrived at last-seen place, partner unseen: beats=${staleBeats} streaks=${staleStreaks.length} streaks>=10=${staleStreaks.filter((s) => s >= 10).length} longest=${staleMax}`);
console.log(`hunger/energy line crossings while home: down=${belowOn} up=${belowOff} reCrossWithin3Beats=${quickReflip} maxCrossingsOneAbyssal=${Math.max(0, ...all.map((t) => t.flips))}`);
console.log(`switches into/out of new stage while home: total=${all.reduce((s, t) => s + t.switches, 0)} maxOneAbyssal=${Math.max(0, ...all.map((t) => t.switches))}`);
console.log(`abyssals gone from world=${deaths}`);
console.log(`abyssal-agent-beats holding any contact memory (bondWith): home=${bondBeats.home} away=${bondBeats.away}; distinct abyssals=${bondIds.size}`);
for (const l of deathLog.slice(0, 40)) console.log(`  ${l}`);
const causal = meterOf(engine.getState()).causal as Record<string, number>;
console.log('\n# causal meter keys (attn:故郷* and any attn: key containing 故郷, plus the current-position violation key)');
const keys = Object.keys(causal).filter((k) => (k.startsWith('attn:') && k.includes('故郷')) || k === 'attn:見えていない相手の現在位置を行動に使った').sort();
for (const k of keys) console.log(`${k} = ${causal[k]}`);
if (!keys.length) console.log('(none)');
console.error(`elapsed ${((Date.now() - t0) / 1000).toFixed(0)}s`);
