/**
 * マテリアルの疲労の測定（docs/material-fatigue-spec-2026-12-13.md 測定と報告）
 *
 * シードごとの人口（最大・終了時）、住まいと施設の数と推移、壊れた件数と種類、直した件数。評価はせず、数字をそのまま出す。
 * 推移の表と終了時点の画像は writeReport.mjs が書く（inspection/）。外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { FATIGUE_THINGS, SIGN_LABEL, type FatigueStats, type FatigueThing } from '../src/models/FatigueTypes';
import { CAVE_MATTER, DWELLING_MATTER, FACILITY_MATTER, ITEM_MATTER, fatigueOf } from '../src/data/materials';
import { isSocialBeing } from '../src/models/SpeciesSociety';

const THING_NAME: Record<FatigueThing, string> = { dwelling: '住まい', facility: '施設', cave: '洞窟・穴', tool: '道具' };
const BREAK_NAME: Record<FatigueThing, string> = { dwelling: '住めなくなった', facility: '崩れた', cave: '崩れた', tool: '使えなくなった' };

interface SeedFatigue {
  seed: number;
  peopleMax: number;
  peopleEnd: number;
  homesSeries: number[];
  facilitiesSeries: number[];
  homesEnd: number;
  facilitiesEnd: number;
  stats: FatigueStats;
  hypotheses: { mend: number; spare: number };
}

export interface FatigueAgg {
  seeds: SeedFatigue[];
  cur: { peopleMax: number; homes: number[]; facilities: number[] };
}

export const createFatigueAgg = (): FatigueAgg => ({ seeds: [], cur: { peopleMax: 0, homes: [], facilities: [] } });

const people = (st: SimulationWorldState): number => st.agents.filter((a) => isSocialBeing(a)).length;
const homes = (st: SimulationWorldState): number => new Set(st.agents.map((a) => a.dwelling).filter((d) => d !== null)).size;

/** 毎ティック：人口の最大を追う。500tickごとに住まいと施設の数を残す */
export function sampleFatigue(agg: FatigueAgg, st: SimulationWorldState, t: number): void {
  agg.cur.peopleMax = Math.max(agg.cur.peopleMax, people(st));
  if (t % 500 !== 0) return;
  agg.cur.homes.push(homes(st));
  agg.cur.facilities.push(st.buildings.length);
}

export function collectFatigue(agg: FatigueAgg, st: SimulationWorldState, seed: number): void {
  let mend = 0;
  let spare = 0;
  for (const a of st.agents) {
    for (const h of a.learning?.hypotheses ?? []) {
      if (h.counter === 'mend') mend++;
      else if (h.counter === 'spare_use') spare++;
    }
  }
  agg.seeds.push({
    seed,
    peopleMax: agg.cur.peopleMax,
    peopleEnd: people(st),
    homesSeries: agg.cur.homes,
    facilitiesSeries: agg.cur.facilities,
    homesEnd: homes(st),
    facilitiesEnd: st.buildings.length,
    stats: structuredClone(st.space.fatigue),
    hypotheses: { mend, spare },
  });
  agg.cur = { peopleMax: 0, homes: [], facilities: [] };
}

const lim = (m: Parameters<typeof fatigueOf>[0]): string => fatigueOf(m).limit.toFixed(1);

export function printFatigue(agg: FatigueAgg): void {
  console.log('   [マテリアルの疲労]');
  console.log(
    `     限界（素材の体積で重み付け）：住まい 人間 ${lim(DWELLING_MATTER.human)}・海の民 ${lim(DWELLING_MATTER.abyssal)}・山の民 ${lim(DWELLING_MATTER.highlander)}、施設 ${lim(FACILITY_MATTER)}、洞窟の岩 ${lim(CAVE_MATTER)}、道具 ${lim(ITEM_MATTER.tool)}`
  );
  for (const s of agg.seeds) {
    const t = s.stats;
    console.log(`     シード ${s.seed}：`);
    console.log(`       人口（3種族の社会的な個体）：最大 ${s.peopleMax}・終了時 ${s.peopleEnd}`);
    console.log(`       住まい（軒）：終了時 ${s.homesEnd}、推移（500tickごと）${s.homesSeries.join(' → ')}`);
    console.log(`       施設（建っている数）：終了時 ${s.facilitiesEnd}、推移（500tickごと）${s.facilitiesSeries.join(' → ')}`);
    for (const k of FATIGUE_THINGS) {
      console.log(
        `       ${THING_NAME[k]}：兆し ${[1, 2, 3].map((i) => `${SIGN_LABEL[i]} ${t.signs[k][i - 1]}（気づいた ${t.noticed[k][i - 1]}${k === 'cave' ? '人のべ' : ''}）`).join('・')}、${BREAK_NAME[k]} ${t.broken[k]}（前に兆しに気づいていた ${t.brokenNoticed[k]}）、直した ${t.mended[k]}${k === 'cave' ? '（補強）' : ''}`
      );
    }
    console.log(`       直そうとして材がなかった ${t.mendNoMaterial}・「大事に使う」と決めた ${t.spared}、終了時に持たれている仮説 直す ${s.hypotheses.mend}・大事に使う ${s.hypotheses.spare}`);
    const total = Object.values(t.bySource).reduce((a, b) => a + b, 0);
    console.log(
      `       溜まった疲労の内訳（限界に対する割合の合計 ${total.toFixed(1)}）：${Object.entries(t.bySource).map(([k, v]) => `${({ time: '経年', mist: '霧', tide: '潮', murk: '濁り', relief: '高低差', use: '使う' } as Record<string, string>)[k]} ${total > 0 ? Math.round((v / total) * 100) : 0}%`).join('・')}`
    );
  }
}
