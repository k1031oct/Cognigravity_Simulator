/**
 * 列挙（reports/2026-12-25-render-coverage.md の A・B・C の番号）ごとに、その区別を1つずつ実際の世界の状態へ入れる場面。
 * エンジンが作った使い捨ての世界の欄を、シミュレーションが使う型のまま書き換える（自然には短時間で現れない物が多いため）。
 * coverageCheck（描き出しの経路の確認）と showcaseShot（画面で見る確認）が使う。シミュレーションは進めない。
 */
import { newEngine } from '../timescale/lib';
import type { SimulationWorldState } from '../../src/models/WorldState';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { activeGeography, homeland } from '../../src/models/Geography';
import { createInitialWarehouse } from '../../src/models/EcosystemGrid';
import { placeMapsOf } from '../../src/models/geo/PlaceMaps';
import { digAt } from '../../src/engine/space/PlacePackets';
import { heightAt, seaAt } from '../../src/engine/space/Terrain';
import { coarseIndex, groundIndex } from '../../src/models/SpaceTypes';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
export interface Case {
  id: string;
  name: string;
  /** 状態へ入れる（1つの区別だけ） */
  put: () => void;
}
export interface Showcase {
  state: SimulationWorldState;
  cases: Case[];
  /** 並べた所の中心（世界の座標）と水の所 */
  land: { x: number; y: number };
  water: { x: number; y: number };
}

/** 平らで乾いた所と、浅い海の所を窓の中から探す */
function sites(s: SimulationWorldState): { land: { x: number; y: number }; water: { x: number; y: number } } {
  const o = homeland();
  let land = { x: o.x + 0.5, y: o.y + 0.5 };
  let water = land;
  let bl = Infinity;
  let bw = Infinity;
  const d = 0.008;
  for (let r = 6; r < 94; r++)
    for (let c = 6; c < 94; c++) {
      const p = { x: o.x + c / 100, y: o.y + r / 100 };
      const h = [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d], [d, -d], [-d, d]].map(([a, b]) => heightAt(s, p.x + a, p.y + b));
      const rough = Math.max(...h) - Math.min(...h);
      const sea = seaAt(s, p.x, p.y);
      if (Math.min(...h) > sea + 4 && rough < bl) [bl, land] = [rough, p];
      const deep = Math.abs(sea - h[0] - 5) + rough;
      if (Math.max(...h) < sea - 1 && deep < bw) [bw, water] = [deep, p];
    }
  return { land, water };
}

/** 窓の中の海草床の地面の升（なければ −1） */
function seagrass(s: SimulationWorldState): number {
  const kind = placeMapsOf(activeGeography()).soil.kind;
  const o = homeland();
  for (let r = 0; r < 72; r++) for (let c = 0; c < 48; c++) { const i = groundIndex(o.x + (c + 0.5) / 48, o.y + (r + 0.5) / 72); if (kind[i] === 2 && s.space.vegetation.cover[i] > 0.5) return i; }
  return -1;
}

export function makeShowcase(seed: number, beats = 3): Showcase {
  const e = newEngine(seed);
  for (let i = 0; i < beats * 360; i++) e.step(1);
  const s = e.getState();
  const { land, water } = sites(s);
  const M = 1 / s.scale.sizeM;
  const of = { highlander: s.agents.filter((a) => a.species === 'highlander'), abyssal: s.agents.filter((a) => a.species === 'abyssal') };
  let used = 0;
  /** 民を1人、並びの次の場所へ立たせる（人間が要る時は種族だけ書き換える） */
  const person = (sp: 'human' | 'highlander' | 'abyssal' = 'human', at?: { x: number; y: number }): WorldAgent => {
    const a = (sp === 'abyssal' ? of.abyssal : of.highlander).pop()!;
    a.species = sp;
    a.x = at?.x ?? land.x + ((used % 8) - 3.5) * 5 * M;
    a.y = at?.y ?? land.y + (Math.floor(used / 8) - 2) * 6 * M;
    if (!at) used++;
    Object.assign(a, { vx: 0, vy: 0, homeX: a.x, homeY: a.y, age: a.maxAge * 0.4, energy: 85, saltLevel: 0, etherealness: 0, intent: '環境適応中', partnerId: null, clothing: 0.8, clothingSpecies: sp });
    return a;
  };
  let slot = 0;
  /** 物を置く次の場所 */
  const spot = (): { x: number; y: number } => ({ x: land.x + ((slot % 6) - 2.5) * 12 * M, y: land.y + (20 + Math.floor(slot++ / 6) * 12) * M });
  const cases: Case[] = [];
  const add = (id: string, name: string, put: () => void): void => void cases.push({ id, name, put });

  /* ───────── A 民 ───────── */
  add('A0', '何もしていない人（基準）', () => void person());
  add('A1', '歩く', () => void Object.assign(person(), { vx: 2e-4 }));
  const swim = { x: water.x, y: water.y };
  add('A2', '泳ぐ', () => void person('human', swim));
  const acts: [string, string, (a: Any) => void][] = [
    ['休む', '独自人間周期[夜]：高床の自宅で休息', () => {}],
    ['食べる', '集まり場で塩魚と山菜を摂取', () => {}],
    ['集う', '独自人間周期[夕]：集まり場で社交', () => {}],
    ['掘る', '独自人間周期[昼]：干潟で潮珀採掘', (a) => Object.assign(a, { atWorkTick: s.tick, job: 'miner' })],
    ['採る', '自給：知っている場所へ食べ物を採りに行く', (a) => (a.provision = { start: s.tick - 2, x: a.x, y: a.y, src: 'own', target: 2, got: 0.5, worked: 2, arrived: s.tick - 1 })],
    ['建てる', '酒場を建てる', (a) => (a.task = { kind: 'build', refId: 1, x: a.x, y: a.y, until: s.tick + 99, intent: '酒場を建てる' })],
    ['作る', '独自人間周期[昼]：住まいで量産品クラフト', (a) => Object.assign(a, { atWorkTick: s.tick, job: 'artisan' })],
    ['商う', '独自人間周期[昼]：集まり場で塩貨取引', (a) => Object.assign(a, { atWorkTick: s.tick })],
    ['治す', '塩化した#1のもとへ治療に行く', (a) => Object.assign(a, { atWorkTick: s.tick, job: 'salt_scraper' })],
    ['治療を待つ', '塩剥ぎ師(#1)のもとで結晶除去を待つ', () => {}],
    ['見張る', '霧の中、集まり場の外れで見張る', () => {}],
    ['共鳴', '無言の稜線で言語外共鳴', () => {}],
    ['寄り添う', '伴侶と境界の営みを共にする', () => {}],
    ['弔い', '霧散葬（山頂の白霧へ還る）', () => {}],
  ];
  for (const [n, intent, f] of acts)
    add('A3', n, () => {
      const a = person(n === '共鳴' || n === '弔い' ? 'highlander' : 'human');
      a.intent = intent;
      f(a);
    });
  for (const mode of ['flee', 'approach'] as const)
    add('A4', mode === 'flee' ? '脅威から逃げる' : '脅威へ向かう', () => {
      const a = person();
      s.reactionGoals.set(a.id, [{ x: a.x + 30 * M, y: a.y, mode, stop: 0, kind: '見えている脅威', action: mode, tick: s.tick }]);
    });
  add('A5', '閉じ込め・土砂のかぶさり', () => {
    const a = person();
    a.spatial.trapped = { placeId: 0, x: a.x, y: a.y, since: s.tick, pinned: 0.7, mode: 'call', modeUntil: s.tick + 9, helped: false };
  });
  add('A5', '助けに掘る', () => void (person().spatial.rescue = { placeId: 0, until: s.tick + 20 }));
  add('A6', '荷：潮珀', () => void Object.assign(person().spatial, { amber: 20 }));
  add('A6', '荷：食料', () => {
    const a = person('abyssal');
    a.larder.food.fish = 8;
    a.storeHaul = { units: 8, start: s.tick, worked: 1, full: true } as Any;
  });
  add('A6', '荷：材', () => {
    const a = person('highlander');
    a.basePlan = { siteId: 1, partnerId: 2, x: a.x, y: a.y, decidedTick: s.tick, trip: null, carry: 1, advanced: s.tick, kin: false };
  });
  for (const [n, r] of [['幼子', 0.03], ['見習い', 0.14], ['老い', 0.9]] as const) add('A7', n, () => { const a = person(); a.age = a.maxAge * r; a.independent = r > 0.2; });
  add('A8', '塩化 30', () => void Object.assign(person(), { saltLevel: 30 }));
  add('A8', '塩化 90', () => void Object.assign(person(), { saltLevel: 90 }));
  add('A9', '霧化 40', () => void Object.assign(person('highlander'), { etherealness: 40 }));
  add('A9', '霧化 90', () => void Object.assign(person('highlander'), { etherealness: 90 }));
  add('A10', '弱り', () => void Object.assign(person(), { energy: 12 }));
  add('A10', '傷', () => void Object.assign(person(), { lastWoundTick: s.tick }));
  add('A11', '懐胎', () => void Object.assign(person(), { gestationTimer: 100, sex: 'female' }));
  for (const g of ['prototype', 'humanoid', 'conscious'] as const) add('A12', g, () => void Object.assign(person('highlander'), { genesis: g }));
  for (const [n, f] of [['道具', { hasTool: true }], ['武具', { hasWeapon: true }], ['防具', { hasArmor: true }], ['防寒具', { hasColdwear: true }], ['防護具', { hasGear: true }], ['衣なし', { clothing: 0, clothingSpecies: null }], ['手袋', { hasGloves: true }], ['靴', { hasShoes: true }], ['装飾', { ornaments: 2 }]] as [string, Any][])
    add('A13', n, () => void Object.assign(person(), f));
  add('A14', '持っている物', () => void (person().heldObjectId = 777));
  add('A15', '反抗', () => void Object.assign(person('highlander'), { isRebel: true }));
  add('A15', '残留', () => void Object.assign(person('abyssal'), { cycleState: 'stranded' }));
  add('A15', '失語', () => void Object.assign(person(), { isMute: true }));
  add('A16', '伴侶', () => { const a = person(); const b = person('abyssal'); a.partnerId = b.id; b.partnerId = a.id; });
  add('A17', '語られる人', () => { const a = person(); s.chronicleEntries.push({ entryId: 'x', subjectKind: 'person', subjectId: a.id, status: 'told', color: '#facc15', rawName: 'X' } as Any); });
  add('A17', 'プレイヤー', () => void Object.assign(person(), { player: 'merchant' }));
  add('A17', '選んだ人', () => void (s.selectedId = person().id));

  /* ───────── B 物 ───────── */
  const threat = (kind: string, more: Any = {}, wet = false): void => {
    const p = wet ? { x: water.x + (s.threats.length % 5) * 8 * M, y: water.y + 10 * M } : { x: land.x + (s.threats.length % 6 - 3) * 9 * M, y: land.y - 25 * M };
    s.threats.push({ id: s.nextThreatId++, kind, x: p.x, y: p.y, hp: 50, leaderId: null, fed: 0, retreating: false, bornTick: s.tick, homeY: p.y, size: 1, ...more } as Any);
  };
  for (const [k, wet] of [['salt_eel', 1], ['memory_jelly', 1], ['twobreath_crab', 0], ['mist_wolf', 0], ['scissor_shark', 1], ['rock_devourer', 0], ['abyss_wyrm', 1]] as const) add('B2', k, () => threat(k, {}, !!wet));
  // 向き・状態の違いは、同じ脅威の欄だけを変える
  const last = (): Any => s.threats[s.threats.length - 1];
  add('B3', '（比べる元の霧狼）', () => threat('mist_wolf'));
  add('B3', '傷ついて退く', () => void Object.assign(last(), { wounded: true }));
  add('B3', '退く', () => void Object.assign(last(), { retreating: true }));
  add('B3', '巣へ帰された', () => void Object.assign(last(), { guided: true, wounded: false, retreating: true }));
  add('B3', '（比べる元の二息ガニ）', () => threat('twobreath_crab'));
  add('B3', '食料を抱える', () => void Object.assign(last(), { fed: 3 }));
  let pit: Any;
  add('B4', '掘った穴', () => { const p = spot(); pit = digAt(s, p.x, p.y, 1, null, '確認'); });
  add('B6', '穴が深まる', () => void (pit.depth += 6));
  for (const o of [1, 2, 3]) add('B5', `予兆の段 ${o}`, () => void (pit.omen = o));
  add('B5', '補強', () => void (pit.shoredUntil = s.tick + 50));
  let project: Any;
  add('B7', '現場（始め）', () => { const p = spot(); s.buildProjects.push((project = { id: 1, kind: 'tavern', ownerId: 1, purpose: '', ...p, materialsNeeded: 10, materials: 0, laborNeeded: 10, labor: 0, startedTick: s.tick, fee: 0, builderIds: [] } as Any)); });
  add('B7', '材が集まる', () => void (project.materials = 9));
  add('B7', '手間が進む', () => void (project.labor = 8));
  let store: Any;
  add('B8', '蓄え（少し）', () => { const goods = createInitialWarehouse(); goods.food.fish = 1; s.space.stores.list.push((store = { id: 1, ...spot(), goods, since: s.tick, puts: 1, takes: 0 })); });
  add('B8', '蓄えが増える', () => void (store.goods.food.fish = 60));
  let drop: Any;
  add('B8', '落ちた荷（少し）', () => void s.space.drops.push((drop = { ...spot(), food: { fish: 1 }, amount: 1, ownerId: 1, tick: s.tick })));
  add('B8', '落ちた荷が多い', () => void Object.assign(drop, { amount: 40, food: { fish: 40 } }));
  let node: Any;
  add('B9', '潮珀の結節', () => void s.shiohakuNodes.push((node = { ...spot(), value: 5, origin: 'crystal' } as Any)));
  add('B9', '結節の量', () => void (node.value = 30));
  add('B9', '結節の由来', () => void (node.origin = 'shed'));
  let reef: Any;
  add('B10', '珊瑚の結節', () => void s.reefNodes.push((reef = { x: water.x + 25 * M, y: water.y, size: 6 })));
  add('B10', '珊瑚の大きさ', () => void (reef.size = 12));
  let art: Any;
  add('B11', '砂絵', () => void s.sandArts.push((art = { ...spot(), life: 100 })));
  add('B11', '砂絵が薄れる', () => void (art.life = 25));
  const record = (kind: string): Any => { const r = { id: s.infoRecords.length + 1, kind, material: '', ...spot(), fidelity: 1, legibility: 1, packet: {}, authorId: 1, createdTick: s.tick, cycle: 1, lang: 2, script: 'speech' }; s.infoRecords.push(r as Any); return r; };
  let paper: Any;
  add('B12', '紙・木札', () => void (paper = record('REED_PAPER_OR_WOOD')));
  add('B12', '紙・木札が滲む', () => void (paper.legibility = 0.2));
  add('B12', '潮珀結晶・石碑', () => void record('SHIOHAKU_CRYSTAL_OR_SALT_STATUE'));
  let mark: Any;
  add('B13', '道しるべ', () => void s.space.waymarks.push((mark = { ...spot(), authorId: 1, tick: s.tick, wear: 0 })));
  add('B13', '道しるべが傷む', () => void (mark.wear = 0.8));
  let van: Any;
  add('B14', '隊商', () => void s.caravans.push((van = { id: 1, fromId: 1, toId: 2, fromName: '', toName: '', ...spot(), cargo: { fish: 2 }, leaderId: null, escortIds: [], departedTick: s.tick, attacks: 0, lost: 0 })));
  add('B14', '積荷が多い', () => void (van.cargo.fish = 80));
  add('B14', '襲われた', () => void (van.attacks = 2));
  let board: Any;
  add('B15', '掲示板', () => void s.noticeBoards.push((board = { id: 1, brokerId: 1, ...spot(), feeRate: 0.1, posted: 0, openedTick: s.tick })));
  add('B15', '掲示が増える', () => void (board.posted = 12));
  add('B16', '拠点の材', () => void s.baseBuild.sites.push({ id: 1, a: 1, b: 2, speciesA: 'highlander', speciesB: 'abyssal', ...spot(), band: 4, decidedTick: 0, moved: false, units: 3, placed: 3, consumed: 0, stray: 0, trips: 1, delivered: 1, lastCarrier: 1, handovers: 0, builtTick: -1, endTick: -1, endReason: '' }));
  add('B17', '残された物', () => void s.estates.push({ ownerId: 1, ...spot(), since: s.tick, coin: 10, larder: createInitialWarehouse() }));
  let inst: Any;
  add('B18', '概念の実体（試し）', () => void s.learning.instances.push((inst = { id: 1, conceptId: 1, keeperId: 1, ...spot(), foundedTick: s.tick, status: 'trial', stock: 0, box: [], uses: 0 } as Any)));
  add('B18', '根づいた', () => void (inst.status = 'established'));
  add('B18', '廃れた', () => void (inst.status = 'abandoned'));
  add('B19', '集まり場', () => void s.venues.venues.push({ id: 1, kind: 'tavern', ...spot(), generic: '', name: '', foundedTick: 0, uses: 3, lastUsedTick: s.tick, built: false }));
  let town: Any;
  add('B22', '領域（集落）', () => void s.territories.push((town = { id: 1, baseName: 'X', tier: 'settlement', x: land.x, y: land.y, radius: 0.03, memberIds: [], foundedTick: 0, peakPop: 9, nationId: null, ruinTick: null, emptyReviews: 0, economy: null, government: null } as Any)));
  add('B22', '街になる', () => void (town.tier = 'town'));
  add('B22', '国の都', () => void s.nations.push({ id: 1, name: 'X', capitalId: 1, territoryIds: [1], foundedTick: 0 }));
  for (const k of ['bazaar', 'festival'] as const) add('B20', k, () => void s.gatherings.push({ kind: k, territoryId: 1, name: '', startTick: s.tick, endTick: s.tick + 50, attendeeIds: [], volume: 0, organizerId: 1, host: '' }));
  add('B24', '信念の特異点', () => void s.singularities.push({ id: 1, archetype: 'purist', axis: 0, leaderId: 1, leaderName: '', title: '', orgId: 1, orgName: '', seatId: 1, seatName: '', endedTick: null } as Any));
  add('B22', '廃墟', () => void (town.ruinTick = s.tick));
  let quest: Any;
  add('B21', '依頼', () => void s.quests.push((quest = { id: 1, kind: 'hunt', poster: '', payer: { kind: 'person', agentId: 1, escrow: 0 }, boardId: null, territoryId: 1, targetId: null, ...spot(), reward: 1, slots: 1, takerIds: [], postedTick: 0, expiresTick: 999, status: 'open', text: '' } as Any)));
  add('B21', '引き受けられた', () => void (quest.status = 'taken'));
  let road: Any;
  add('B23', '街道', () => void s.roads.push((road = { aId: 1, bId: 2, aName: '', bName: '', ax: land.x - 0.05, ay: land.y, bx: land.x + 0.05, by: land.y + 0.02, trips: 1, cycle: 1 })));
  add('B23', '足の道', () => void Object.assign(road, { aId: -1, trips: 999 }));
  let relic: Any;
  add('B25', '置かれた物', () => void s.worldObjects.push((relic = { id: 5, name: '', material: '', lore: '', ...spot(), holderId: null, wear: 0, originCycle: 1, origin: 'craft', sourceName: '', storyW: [0, 0, 0, 0], chronicleId: null } as Any)));
  add('B25', '語られる物', () => void (relic.chronicleId = 'x'));
  add('B26', '大結晶に刻まれた知識', () => { for (let i = 0; i < 12; i++) s.greatCrystal.records.push({ hypothesis: {} as Any, deposits: 1, lastDepositTick: s.tick }); });
  add('B27', '波紋', () => void s.ripples.push({ ...spot(), r: 0.004, maxR: 0.02, alpha: 0.5, color: '#fbbf24' }));

  /* ───────── C 場 ───────── */
  const cell = coarseIndex(land.x, land.y);
  const f = s.space.field;
  add('C1', '霧', () => void (f.mist[cell] = Math.min(1, f.mist[cell] + 0.4)));
  add('C2', '風の強さと向き', () => void ((f.windX[cell] = 0.35), (f.windY[cell] = -0.2)));
  add('C3', '嵐', () => { f.windX[cell] = 0.9; f.heat[cell] = -1; s.calendarSec = 15 * 86400; });
  add('C4', '気温', () => void (f.heat[cell] = 1));
  add('C5', '潮（外洋）', () => void (s.space.terrain.seaLevel += 0.5));
  add('C6', '潮の場所差', () => void (s.space.terrain.seaQuad += 1));
  add('C7', '植生の被覆', () => { const i = groundIndex(land.x, land.y); s.space.vegetation.cover[i] = 0; s.space.vegetation.touched[i] = s.tick; });
  add('C8', '海草床の被覆', () => { const i = seagrass(s); if (i >= 0) { s.space.vegetation.cover[i] = 0; s.space.vegetation.touched[i] = s.tick; } });
  add('C9', '踏み固め', () => void (f.trodden[groundIndex(land.x, land.y)] = 0.9));
  return { state: s, cases, land, water };
}
