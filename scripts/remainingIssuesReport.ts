/**
 * 必需品と商売の残課題の実測（飢えと衣・住まいの循環、運ぶことの経路、協定の効き、施設の営み、医療の物資）
 *
 * 使い方: tsx scripts/remainingIssuesReport.ts [シード数] [Tick数]（既定 1×3000）
 * 外から数えるだけ。1生活日ごとに標本を取る。
 */
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { sellable } from '../src/engine/Trade';
import { personalDailyFoodNeed } from '../src/engine/PopulationCarryingCapacity';
import { FOOD_JOBS } from '../src/engine/JobAssignment';
import { purchasedFoodShare } from '../src/engine/FoodMarket';
import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';
import { VENUE_KINDS, type VenueKind } from '../src/models/VenueTypes';
import type { SimulationWorldState } from '../src/models/WorldState';
import { stepBeat } from './timescale/clock';

declare const process: { argv: string[] };
const ALL = [1000, 1148, 1296, 1333, 1703, 2026, 4242, 7, 4446];
const n = Math.max(1, Math.min(ALL.length, Number(process.argv[2] ?? 1)));
const ticks = Math.max(100, Number(process.argv[3] ?? 3000));

const acc: Record<string, number> = {};
const add = (k: string, v: number): void => {
  acc[k] = (acc[k] ?? 0) + v;
};
const g = (k: string): number => acc[k] ?? 0;
let bestRun = 0;
let bestRoute = 0;
const pct = (a: number, b: number): string => `${Math.round((100 * a) / Math.max(1e-9, b))}%`;
const cellMax: Record<VenueKind, { n: number; users: number }> = Object.fromEntries(VENUE_KINDS.map((k) => [k, { n: 0, users: 0 }])) as Record<VenueKind, { n: number; users: number }>;

function sample(st: SimulationWorldState): void {
  const byId = new Map(st.agents.map((x) => [x.id, x]));
  for (const a of st.agents) {
    if (a.species !== 'human') continue;
    const child = purchasedFoodShare(st, a) === 0;
    add('h', 1);
    if (child) add('child', 1);
    const clothed = a.clothing > 0.1 && a.clothingSpecies === 'human';
    if (clothed) add('clothed', 1);
    if (clothed && child) add('childClothed', 1);
    if (a.dwelling) add('housed', 1);
    if (a.exposureLevel > 0.25) add('exposed', 1);
    if (a.satiety < 15) {
      add('starve', 1);
      if (child) {
        add('starveChild', 1);
        const ps = [a.motherId, a.fatherId].map((id) => byId.get(id)).filter((p) => p && p.species === 'human');
        if (ps.length === 0) add('starveOrphan', 1);
        else if (ps.every((p) => p!.satiety < 15)) add('starveWithParentsStarving', 1);
        else add('starveParentsFed', 1);
      }
      else if (a.job) add(FOOD_JOBS.has(a.job) ? 'starveFoodJob' : 'starveOtherJob', 1);
      else add('starveNoJob', 1);
    }
    if (!child && a.job) add(FOOD_JOBS.has(a.job) ? 'foodJob' : 'otherJob', 1);
  }
  // 場所ごとの偏り：余りを抱えた領域と、腹を空かせた人の多い領域が同時にあるか
  const surplus = new Map<number, number>();
  const hungry = new Map<number, number>();
  for (const a of st.agents) {
    if (a.species !== 'human') continue;
    const k = a.territoryId ?? -1;
    const sp = sellable(a, 'food') / personalDailyFoodNeed(a);
    if (sp >= 0.4) add('seller04', 1);
    if (sp >= 0.75) add('seller075', 1);
    surplus.set(k, (surplus.get(k) ?? 0) + sp);
    if (a.satiety < 40) hungry.set(k, (hungry.get(k) ?? 0) + 1);
  }
  const rich = [...surplus].filter(([, v]) => v >= 2).map(([k]) => k);
  const poor = [...hungry].filter(([, v]) => v >= 3).map(([k]) => k);
  add('days', 1);
  if (rich.some((r) => poor.some((p) => p !== r))) add('imbalanceDays', 1);
  for (const c of st.venues.cells) {
    const m = cellMax[c.kind];
    m.n = Math.max(m.n, c.n);
    m.users = Math.max(m.users, c.users.length);
  }
}

const people: string[] = [];
const t0 = Date.now();
let pactsAlive = 0;
let pre = 0;
let post = 0;
let evaluated = 0;
for (const seed of ALL.slice(0, n)) {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  let peak = 0;
  for (let t = 0; t < ticks; t++) {
    stepBeat(engine);
    const st = engine.getState();
    let h = 0;
    for (const a of st.agents) if (a.species === 'human') h++;
    peak = Math.max(peak, h);
    if (st.tick % FOOD_DAY_TICKS === 0) sample(st);
  }
  const st = engine.getState();
  people.push(`${seed}: ピーク${peak}・終了${st.agents.filter((a) => a.species === 'human').length}`);
  const ns = st.necessities;
  add('exposureFail', ns.exposureFailures.human);
  add('clothMade', ns.clothingMade.human);
  add('dwellBuilt', ns.dwellingsBuilt.human);
  add('dwellCollapsed', ns.dwellingsCollapsed.human);
  add('materialShort', ns.materialShort);
  add('fromStore', ns.clothingFromStore);
  add('wornOut', ns.clothingWornOut);
  add('lostDeath', ns.clothingLostAtDeath);
  add('repaired', ns.clothingRepaired);
  add('inherited', ns.clothingInherited);
  add('forChild', ns.clothingForChild);
  add('dwShared', ns.dwellingsShared);
  add('dwLearned', ns.dwellingsLearned);
  const cs = st.commerce;
  const c = cs.carry;
  for (const [k, v] of Object.entries(c)) add(`carry.${k}`, v as number);
  bestRun = Math.max(bestRun, c.bestCarrySuccess);
  bestRoute = Math.max(bestRoute, c.bestRouteOk);
  add('roads', st.roads.filter((r) => r.aId < 0).length);
  add('caravansLive', st.caravans?.length ?? 0);
  const L = cs.ledger;
  for (const [k, v] of Object.entries(L.stats.byObstruction)) add(`obs.${k}`, v);
  for (const [k, v] of Object.entries(L.stats.underPact)) add(`pact.${k}`, v);
  add('pactsFormed', L.stats.pactsFormed);
  add('violations', L.stats.violations);
  add('broken', L.stats.pactsBroken);
  add('learned', L.stats.learned);
  add('settled', L.stats.settledUnderPact);
  pactsAlive += L.pacts.filter((p) => p.broken === null).length;
  for (const p of L.pacts) {
    if (p.postRate === null) continue;
    pre += p.preRate;
    post += p.postRate;
    evaluated++;
  }
  const vs = st.venues.stats;
  for (const k of VENUE_KINDS) {
    add(`v.cry.${k}`, vs.crystallized[k]);
    add(`v.fade.${k}`, vs.faded[k]);
    add(`v.org.${k}`, vs.organicActs[k]);
    add(`v.use.${k}`, vs.venueActs[k]);
  }
  add('prayers', vs.prayers ?? 0);
  add('watches', vs.watches ?? 0);
  const ms = st.medicalStats;
  add('treated', ms.treated);
  add('cured', ms.cured);
  add('failedNoSupply', ms.failedNoSupply);
  add('failedOnlySupply', ms.failedOnlySupply);
  add('untreated', ms.untreated);
  for (const [k, v] of Object.entries(ms.supplyFrom)) add(`sup.${k}`, v);
}

const C = (k: string): number => g(`carry.${k}`);
console.log(`[必需品と商売の残課題] ${n}シード×${ticks}Tick（${((Date.now() - t0) / 1000).toFixed(0)}秒）`);
console.log(`  人間: ${people.join('、')}`);
console.log(`1 飢え ${pct(g('starve'), g('h'))}（子ども ${pct(g('starveChild'), g('child'))}：親がいない ${g('starveOrphan')}・親も飢えている ${g('starveWithParentsStarving')}・親は食べている ${g('starveParentsFed')}）。飢えた大人の職：食料の職 ${g('starveFoodJob')}・ほかの職 ${g('starveOtherJob')}・職なし ${g('starveNoJob')}、大人の食料の職の割合 ${pct(g('foodJob'), g('foodJob') + g('otherJob'))}`);
console.log(`  衣 ${pct(g('clothed'), g('h'))}（子ども ${pct(g('childClothed'), g('child'))}）・住まい ${pct(g('housed'), g('h'))}・曝露を受けている ${pct(g('exposed'), g('h'))}。曝露の失敗 ${g('exposureFail')}`);
console.log(`  衣の循環：作った ${g('clothMade')}（溜め場 ${g('fromStore')}・親が子に ${g('forChild')}）・繕った ${g('repaired')}・受け継いだ ${g('inherited')}／擦り切れ ${g('wornOut')}・死で失われた ${g('lostDeath')}、材が採れず ${g('materialShort')}。住まい 建てた ${g('dwellBuilt')}（親を見て ${g('dwLearned')}）・伴侶と共に ${g('dwShared')}・崩れた ${g('dwellCollapsed')}`);
console.log(`2 買い出し ${C('fetchTrips')}回（買えた ${C('fetchOk')}・売り手なし ${C('fetchEmpty')}）・集まり場へ 売り手 ${C('marketSellerTrips')}／買い手 ${C('marketBuyerTrips')}（売れた量 ${C('marketSold').toFixed(0)}）・運び売り ${C('carryTrips')}回（売れた ${C('carryOk')}・売れず ${C('carryFail')}・締め出し ${C('carryExcluded')}）`);
console.log(`  買い出しの失敗の内訳：着いた先に誰もいない ${C('fetchNoOne')}・人はいるが余りがない ${C('fetchNoSurplus')}・言葉 ${C('fetchLanguage')}・締め出し ${C('fetchBlocked')}・払えない ${C('fetchMoney')}・その他 ${C('fetchOther')}・着けなかった ${C('fetchUnreached')}、作り手に飢えが伝わった ${C('demandTold')}・売り置き ${C('setAsideFood').toFixed(0)}・売れた道を覚えた ${C('routeKept')}・ひとりの成功の最多 ${bestRun}・一本の道の成功の最多 ${bestRoute}・道から担い手 ${C('carriersFromRoute')}、担い手が隊商を出せない：両端が領域でない ${C('caravanNoEnds')}・買い集める余りがない ${C('caravanNoCargo')}`);
console.log(`  余りのある人（1日分の0.4倍以上）${pct(g('seller04'), g('h'))}・（0.75倍以上）${pct(g('seller075'), g('h'))}、余り2日分以上の領域と空腹3人以上の別の領域が同時にある日 ${pct(g('imbalanceDays'), g('days'))}`);
console.log(`  担い手 ${C('carriersBorn')}・隊商 担い手から ${C('patternCaravans')}／協定から ${C('pactCaravans')}・足の街道 ${C('footRoads')}（通った ${C('roadTrips')}）・市の発火 買い手不足 ${C('bazaarFewBuyers')}／開く人なし ${C('bazaarNoOpener')}／開いた ${C('bazaarOpened')}`);
const kinds = ['exclude', 'refuse', 'harass', 'loot', 'default'];
console.log(`3 協定 成立 ${g('pactsFormed')}・存続 ${pactsAlive}・違反 ${g('violations')}・破棄 ${g('broken')}・学び ${g('learned')}、妨害率 協定前 ${evaluated ? ((100 * pre) / evaluated).toFixed(1) : '—'}% → 後 ${evaluated ? ((100 * post) / evaluated).toFixed(1) : '—'}%（${evaluated}件）、協定に従って収めた揉め事 ${g('settled')}`);
console.log(`  妨害の種類（全体／協定のある間柄）: ${kinds.map((k) => `${k} ${g(`obs.${k}`)}/${g(`pact.${k}`)}`).join('・')}`);
console.log(`4 施設（結晶化/消えた・施設なしの営み/施設での営み・区画の最大の溜まり/最大の営む人）: ${VENUE_KINDS.map((k) => `${k} ${g(`v.cry.${k}`)}/${g(`v.fade.${k}`)}・${g(`v.org.${k}`)}/${g(`v.use.${k}`)}・${cellMax[k].n.toFixed(1)}/${cellMax[k].users}`).join('、')}`);
console.log(`  祈り ${g('prayers')}回・見守り ${g('watches')}回`);
console.log(`5 医療 治療 ${g('treated')}・治った ${g('cured')}（${pct(g('cured'), g('treated'))}）・物資なしの失敗 ${g('failedNoSupply')}（うち習熟は届いていた ${g('failedOnlySupply')}）・治せる人なし ${g('untreated')}`);
console.log(`  物資の出どころ: 世界の薬草 ${g('sup.herbs')}・自分の薬草 ${g('sup.reserve')}・薬草の蓄え場 ${g('sup.concept')}・治療者の食料 ${g('sup.healerFood')}・患者の食料 ${g('sup.patientFood')}・買った食料 ${g('sup.bought')}・なし ${g('sup.none')}`);
