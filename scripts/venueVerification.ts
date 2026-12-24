/**
 * 固定施設の撤去と施設の結晶化・品物の分類と命名の場面検証（docs/necessities-commerce-spec-2026-12-11.md 13・14章）
 *
 * - 依存監査：施設の種類の定義に座標がなく、施設が生まれる前の世界で、人が施設の名を前提に動くことがない
 * - 施設がない間も、作る・食べて語る・治す・商うが、住まい・集まり場・苦しむ人のもとで起きる
 * - 同じ場所で営みが繰り返され、営む人が重なると施設として名前を持ち、人はそこへ通う。使われなくなれば消える
 * - 品物・実体は形と使い方からジャンルが決まり、名前は「素材・由来＋機能＋形」で、末尾に形が残る
 * - 同じ場面は同じ結果になる（決定性）
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { FACILITIES } from '../src/data/worldConstants';
import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';
import { gatherPlace, noteActivity, processVenues, venueFor } from '../src/engine/Venues';
import { behaveHuman } from '../src/models/HumanBehavior';
import { ITEM_CATALOG, classifyItem, displayName, genericName, type Genre } from '../src/models/ItemNaming';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { metersToNorm } from '../src/data/worldScale';
import { stepBeat } from './timescale/clock';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function person(state: SimulationWorldState, rng: SeededRandom, x: number, y: number, job: WorldAgent['job']): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', x, y, state, rng);
  a.age = a.maxAge * 0.4;
  a.energy = 90;
  a.x = x;
  a.y = y;
  a.homeX = x;
  a.homeY = y;
  a.job = job;
  a.humanAutonomy = 0.9;
  a.partnerId = null;
  a.saltLevel = 0;
  a.noise = 0;
  state.agents.push(a);
  return a;
}

/** 依存監査：施設の生まれる前に、施設の名や固定の場所を前提にした行いが起きない */
function auditRun(seed: number, ticks: number): { fixed: number; organic: number; text: string } {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  const OLD = ['半塩の酒場', '水没市場で', '量産品工房', '塩剥ぎ診療所', '霧水の神殿', '鈴守り詰所', '中層広場'];
  let fixed = 0;
  let checked = 0;
  for (let t = 0; t < ticks; t++) {
    stepBeat(engine);
    const st = engine.getState();
    if (t % 10 !== 0) continue;
    for (const a of st.agents) {
      if (a.species !== 'human') continue;
      checked++;
      if (OLD.some((w) => a.intent.includes(w))) fixed++;
      // 施設の名を冠した行いは、その施設が実際に結晶化している時だけ
      for (const v of FACILITIES) {
        if (!a.intent.includes(`${v.name}で`) || a.intent.includes('集まり場') || a.intent.includes('住まいで') || a.intent.includes('空き地')) continue;
        if (!st.venues.venues.some((x) => x.kind === v.id && a.intent.includes(x.name))) fixed++;
      }
    }
  }
  const s = engine.getState().venues.stats;
  const organic = Object.values(s.organicActs).reduce((p, q) => p + q, 0);
  return { fixed, organic, text: `行いの標本 ${checked}・施設を前提にした行い ${fixed}・施設なしの営み ${organic}（作る${s.organicActs.workshop}・食べて語る${s.organicActs.tavern}・治す${s.organicActs.clinic}・商う${s.organicActs.market}）` };
}

function crystalScenario(seed: number): { text: string; key: string } {
  const state = createInitialWorldState(seed);
  state.agents = [];
  const rng = new SeededRandom(seed);
  // 施設がない：職人は自分の住まいで作り、夕べは近所の住まいの重心で集まる
  const crafters = [0, 1, 2].map((k) => person(state, rng, 0.4 + metersToNorm(state.scale, 60 * k), 0.5, 'artisan'));
  const home = behaveHuman(crafters[0], 0.4, 0.3, 0.1, state, rng);
  assert(Math.hypot(home.x - crafters[0].homeX, home.y - crafters[0].homeY) < 1e-9 && crafters[0].intent.includes('住まいで'), `施設のない職人が住まいで作りません（${crafters[0].intent}）`);
  const evening = behaveHuman(crafters[1], 0.7, 0.3, 0.1, state, rng);
  const g = gatherPlace(state, crafters[1]);
  assert(Math.hypot(evening.x - g.x, evening.y - g.y) < metersToNorm(state.scale, 50) && crafters[1].intent.includes('集まり場'), `施設のない夕べが集まり場で起きません（${crafters[1].intent}）`);
  assert(state.venues.venues.length === 0, '営みの前から施設があります');

  // 同じ場所で3人が毎日作り続けると、そこが工房として名を持つ
  const spot = { x: 0.4, y: 0.5 };
  for (let day = 0; day < 12 && state.venues.venues.length === 0; day++) {
    for (let k = 0; k < 3; k++) for (const c of crafters) noteActivity(state, 'workshop', c, spot.x + 0.0001 * k, spot.y);
    state.tick = (day + 1) * FOOD_DAY_TICKS + 23;
    processVenues(state);
  }
  const v = state.venues.venues[0];
  assert(v && v.kind === 'workshop' && v.name.endsWith('工房'), '繰り返し作られた場所が工房として名を持ちません');
  assert(state.facilityActive.workshop, '工房の結晶化が施設の印に届いていません');
  const founded = v.foundedTick;
  // 結晶化すれば、職人はそこへ通い、そこで作った分は施設の利用に数える
  const to = behaveHuman(crafters[2], 0.4, 0.3, 0.1, state, rng);
  assert(Math.hypot(to.x - v.x, to.y - v.y) < 1e-9 && venueFor(state, crafters[2], 'workshop') === v, '結晶化した工房へ職人が通いません');
  noteActivity(state, 'workshop', crafters[2], v.x, v.y);
  assert(v.uses === 1, '工房での営みが利用に数えられません');
  // 使われなくなれば薄れて消える
  for (let day = 0; day < 12 && state.venues.venues.length > 0; day++) {
    state.tick += FOOD_DAY_TICKS;
    processVenues(state);
  }
  const f = state.venues.stats.fadedLog[0];
  assert(state.venues.venues.length === 0 && f && f.name === v.name, '使われなくなった工房が消えません');
  assert(!state.facilityActive.workshop, '消えた工房の印が残っています');
  return {
    text: `『${v.name}』が tick ${founded} に結晶化し、通う職人の営みを数え（利用${f.uses}）、使われずに tick ${f.faded} に消えた`,
    key: `${v.name}|${founded}|${f.faded}|${v.x.toFixed(6)}`,
  };
}

function namingCheck(): string {
  const expect: Record<string, Genre> = {
    clothing_human: 'equipment',
    gear: 'equipment',
    tool: 'tool',
    bone_flute: 'tool',
    larder: 'furniture',
    shelf: 'furniture',
    carry_shelf: 'tool',
    mistWater: 'consumable',
    food_preserved: 'consumable',
    concept_food_store: 'facility',
    dwelling_human: 'facility',
  };
  for (const [key, d] of Object.entries(ITEM_CATALOG)) {
    const name = genericName(d);
    assert(name.endsWith(d.form), `「${key}」の名前（${name}）の末尾に形（${d.form}）がありません`);
    const g = classifyItem(d);
    if (expect[key]) assert(g.main === expect[key], `「${key}」のジャンルが ${g.main}（${expect[key]} のはず）`);
  }
  // 同じ棚でも、背負えば道具（運搬具）、住まいに置けば家具
  assert(classifyItem(ITEM_CATALOG.shelf).main !== classifyItem(ITEM_CATALOG.carry_shelf).main, '棚の使い方でジャンルが変わりません');
  // 長すぎる名は素材か機能を落とすが、形は残す
  const long = genericName({ form: '外套', material: '遠い潮の果ての海獣皮', purpose: '霧と濁りをまとめて避ける', placements: ['worn'], functions: ['protect'] });
  assert(long.endsWith('外套') && long.length <= 14, `長い名前の縮め方が規則に合いません（${long}）`);
  const proper = displayName({ ...ITEM_CATALOG.clothing_human, proper: 'ミマナの外套' });
  assert(proper.includes('アシの霧よけの外套') && proper.includes('装備'), '固有名の表示に一般名・ジャンルが併記されません');
  return `${Object.keys(ITEM_CATALOG).length}品（例：${genericName(ITEM_CATALOG.clothing_human)}＝装備、${genericName(ITEM_CATALOG.tool)}＝道具、${genericName(ITEM_CATALOG.larder)}＝家具・家財、${genericName(ITEM_CATALOG.concept_food_store)}＝施設・仕組み、${proper}）`;
}

export function runVenueVerification(): void {
  assert(FACILITIES.every((f) => !('rx' in f) && !('ry' in f)), '施設の種類の定義に固定の座標が残っています');
  const audit = auditRun(1148, 2500);
  assert(audit.fixed === 0, `固定の施設を前提にした行いが残っています（${audit.fixed}）`);
  assert(audit.organic > 0, '施設がないと営みが起きません');
  const a = crystalScenario(41);
  const b = crystalScenario(41);
  assert(a.key === b.key, '同じ場面で施設の結晶化が食い違います（決定性）');
  const naming = namingCheck();
  console.log(`[OK] 固定施設の撤去：${audit.text}`);
  console.log(`[OK] 施設の結晶化：${a.text}。決定性 OK`);
  console.log(`[OK] 品物の分類と命名：${naming}`);
}
