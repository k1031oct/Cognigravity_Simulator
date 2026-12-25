/**
 * 統治の成立条件を、src の見直し（reviewTerritories・reviewOrganizations）を直接呼んで1つずつ確かめる場面（測定だけ。走行はしない）
 *  1. 住人の数・年齢の比・貴族の家を替えて、統治が立つかを出す
 *  2. 生成時の寿命の下限から、年齢の条件に届く拍を種族ごとに計算する
 * 使い方: npx tsx scripts/emergence/governmentConditionScene.ts
 */
import { createInitialWorldState } from '../../src/models/WorldState';
import { WorldAgent, lifespanOf } from '../../src/models/WorldAgent';
import { SeededRandom } from '../../src/utils/prng';
import { WORLD_SCALE, metersToNorm } from '../../src/data/worldScale';
import { reviewTerritories } from '../../src/engine/TerritorySystem';
import { reviewOrganizations } from '../../src/engine/OrganizationSystem';
import type { Community } from '../../src/engine/CommunityPatterns';

const BEATS = 5000;
const base = createInitialWorldState(4242, WORLD_SCALE);

function trial(n: number, ageRatio: number, nobles: number): string {
  const state = Object.assign(base, createInitialWorldState(4242, WORLD_SCALE));
  state.agents = [];
  const rng = new SeededRandom(11);
  const spread = metersToNorm(state.scale, 120);
  for (let i = 0; i < n; i++) {
    const a = new WorldAgent(state.nextId++, 'human', 0.5, 0.48, state, rng);
    a.homeX = a.x = 0.5 + Math.cos(i * 2.399) * spread * Math.sqrt((i + 1) / n);
    a.homeY = a.y = 0.48 + Math.sin(i * 2.399) * spread * Math.sqrt((i + 1) / n);
    a.age = Math.ceil(a.maxAge * ageRatio);
    a.wealth = 20;
    state.agents.push(a);
  }
  const ids = state.agents.map((a) => a.id);
  const com = (type: Community['type'], memberIds: number[]): Community => ({ id: 1, purpose: 'future_home', type, memberIds, foundedTick: 0, invited: 0 });
  state.communities = [com('hybrid_nomads', ids.slice(0, 3))];
  state.tick += 25;
  reviewTerritories(state);
  state.communities = nobles > 0 ? [com('noble_bloodline', ids.slice(0, nobles))] : [];
  state.tick += 75;
  reviewOrganizations(state);
  const t = state.territories[0];
  return `領域の住人 ${t?.memberIds.length ?? 0}、組織 ${state.organizations.map((o) => `${o.kind}(${o.memberIds.length}人・長${o.leaderId !== null ? 'あり' : 'なし'})`).join(',') || 'なし'} → 統治 ${state.orgStats.governments}${t?.government ? `（${t.government.form}）` : ''}`;
}

console.log('# 1. 条件を1つずつ替えた場面（人間を置いた。判定は種族を見ない）');
for (const [n, age, nobles] of [
  [20, 0.4, 0], [19, 0.4, 0], [20, 0.2, 0], [20, 0.19, 0], [40, 0, 0], [20, 0, 4], [20, 0, 3], [19, 0, 4],
] as const) console.log(`住人 ${n}・年齢/寿命 ${age}・貴族の家 ${nobles}人：${trial(n, age, nobles)}`);

console.log('# 2. 年齢/寿命 0.2 に届く最も早い拍（年齢0で現れ、1拍に1つ増える。寿命は WorldAgent の範囲の下限）');
for (const [sp, lo, mean] of [['highlander', 420, 490], ['abyssal', 450, 525], ['human', 280, 340]] as const) {
  const life = lifespanOf(sp, lo, mean);
  const need = Math.ceil(life * 0.2);
  console.log(`${sp}：寿命の下限 ${life} 拍、要る年齢 ${need} 拍（${(need / 240 / 365).toFixed(2)}年）、${BEATS}拍の年齢の比は最大 ${(BEATS / life).toFixed(4)}、窓の ${(need / BEATS).toFixed(1)}倍`);
}
