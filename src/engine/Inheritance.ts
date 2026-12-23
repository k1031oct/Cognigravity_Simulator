/**
 * 亡くなった人の物（docs/necessities-commerce-spec-2026-12-11.md 7章、
 * docs/self-provisioning-work-round-fix-spec-2026-12-14.md 4章）
 *
 * 亡くなった人の塩貨・手元の蓄え（食料・原料・道具・品）・掘って運んでいた潮珀は、世界から消さない。
 *  1. 相続：生きている子（motherId・fatherId）へ均等に。子がいなければ伴侶へ、伴侶もいなければ同居者（住まいがすぐそばの人）へ。
 *     塩貨・蓄え・潮珀を受け取れるのは、その段の中で亡くなった人から AT_VENUE_M 以内にいる人だけ（在場者だけで均等に分ける）。
 *     その段の全員が不在なら、次の段へは進まず、相続人のいない時と同じく住まいの遺物になる
 *  2. 住まいへの残留（遺物）：受け継ぐ人がいなければ、物は亡くなった人の住まいの場所に残る（Estate）。
 *     誰も知らない物は市場へ出ない。そばを通りかかった人が見つけた時に、見つけた人の物になる（発見）
 *  3. 劣化：残った食料は傷み、原料（潮珀と塩貨以外）は少しずつ朽ちる
 * 再分化は死ではないので相続しない。相続で富が塩像化のしきい値を超えた子には、既存の規則がそのまま働く。
 * 測定は EmergenceMeter の causal（estate:…）へ量を数えるだけ。
 */

import { perLifeBeat } from '../data/timeScale';
import { dropBaseLoadOnDeath } from './BaseBuilding';
import { isSocialBeing } from '../models/SpeciesSociety';
import { inheritLedger } from './TradeLedger';
import { passOnClothing } from './Exposure';
import { closeRoundsOnDeath } from './WorkRounds';
import { noteCausal } from './EmergenceMeter';
import { nearbyAgents } from './InformationPropagation';
import { isAt } from './Venues';
import { noteOriginKin } from './NativeOrigin';
import { infoDistance } from '../data/informationChannels';
import { metersToNorm } from '../data/worldScale';
import { createInitialWarehouse, decayFoodPerTick, preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { WarehouseInventory } from '../models/EcosystemGrid';

/** 受け継ぐ人のいない物：亡くなった人の住まいの場所に残る */
export interface Estate {
  ownerId: number;
  x: number;
  y: number;
  since: number;
  coin: number;
  larder: WarehouseInventory;
}

/** 同居者とみなす住まいの近さ（m） */
const COHABIT_M = 60;
/** 原料（潮珀以外）が1生活日に朽ちる割合 */
const RAW_DECAY_PER_TICK = perLifeBeat(0.002 / 40);
/** 残った物を見回す間隔（ティック） */
const ESTATE_SCAN_TICKS = 5;

const c = (state: SimulationWorldState, key: string, n = 1): void => {
  if (n > 1e-9) noteCausal(state, `estate:${key}`, n);
};

/** 蓄えの欄ごとの量（食料は一つにまとめる） */
function amounts(l: WarehouseInventory): Record<string, number> {
  const out: Record<string, number> = { food: rawFoodTotal(l) + preservedFoodTotal(l) };
  for (const [k, v] of Object.entries(l)) if (typeof v === 'number' && v > 1e-9) out[k] = v;
  return out;
}

function moveLarder(from: WarehouseInventory, to: WarehouseInventory, share: number): void {
  for (const [k, v] of Object.entries(from) as [keyof WarehouseInventory, unknown][]) {
    if (typeof v === 'number') {
      if (v > 0) (to[k] as number) += v * share;
    } else if (v && typeof v === 'object') {
      const rec = v as Record<string, number>;
      for (const id of Object.keys(rec)) if (rec[id] > 0) (to[k] as unknown as Record<string, number>)[id] += rec[id] * share;
    }
  }
}

function clearLarder(l: WarehouseInventory): void {
  for (const [k, v] of Object.entries(l) as [keyof WarehouseInventory, unknown][]) {
    if (typeof v === 'number') (l[k] as number) = 0;
    else if (v && typeof v === 'object') {
      const rec = v as Record<string, number>;
      for (const id of Object.keys(rec)) rec[id] = 0;
    }
  }
}

/** 受け継ぐ人：生きている子、いなければ伴侶、いなければ同居者 */
function heirsOf(state: SimulationWorldState, a: WorldAgent): { heirs: WorldAgent[]; how: string } {
  const alive = (x: WorldAgent): boolean => x !== a && isSocialBeing(x) && x.energy > 0;
  const kids = state.agents.filter((x) => alive(x) && (x.motherId === a.id || x.fatherId === a.id));
  if (kids.length > 0) return { heirs: kids, how: '子' };
  const partner = a.partnerId !== null ? state.agents.find((x) => x.id === a.partnerId && alive(x)) : undefined;
  if (partner) return { heirs: [partner], how: '伴侶' };
  const r = metersToNorm(state.scale, COHABIT_M);
  const mates = state.agents.filter((x) => alive(x) && x.species === a.species && Math.hypot(x.homeX - a.homeX, x.homeY - a.homeY) <= r);
  if (mates.length > 0) return { heirs: mates, how: '同居者' };
  return { heirs: [], how: '' };
}

/** 死の直前に呼ぶ（a はまだ state.agents にいてよい）。人間も、海・山の民も */
export function inheritOnDeath(state: SimulationWorldState, a: WorldAgent): void {
  const cs = state.commerce;
  // 仕事の一巡りは持ち主の死で閉じる（品そのものはここで相続・遺物として追う。WorkRounds）
  closeRoundsOnDeath(state, a);
  // 異種の組の拠点づくりで背負っていた材は、その場に落ちた分として建築地の記録に残す（BaseBuilding）
  dropBaseLoadOnDeath(state, a);
  // 掘って運んでいた潮珀も手元の物に数える
  if (a.spatial.amber > 0) {
    a.larder.rawShiohaku += a.spatial.amber;
    a.spatial.amber = 0;
  }
  const { heirs, how } = heirsOf(state, a);
  const coin = Math.max(0, a.wealth);
  a.wealth = 0;
  if (a.species === 'human') {
    // 取引の覚え（台帳）は、書いた言葉の理解に応じて子へ受け継がれる（TradeLedger）
    inheritLedger(state, a, heirs);
    if (a.clothing > 0.1 && !passOnClothing(state, a, heirs)) state.necessities.clothingLostAtDeath++;
  }
  const goods = amounts(a.larder);
  // 塩貨・蓄え・潮珀の受け手は、heirsOf が選んだ段（子→伴侶→同居者。段と順は従来のまま）の中で、亡くなった人 a の実際の位置から
  // AT_VENUE_M（Venues.isAt）以内にいる人だけ。亡くなった人の身にあった物は、運ぶ人も時間もなく遠くの相続人の手元へ移ることはない。
  // 在場者がいれば、従来の均等分けを在場者だけの人数で行い、不在者の取り分は取り置かない。その段の全員が不在なら、相続人のいない時と同じく
  // 住まいの場所の遺物（Estate）として残る。不在だから次の段へ進む読み替え、新しい半径・閾値・優先順位・同意や交渉・移動・配達・記憶・保管者・権利・取り置き・所要時間は置かない。
  // 取引台帳（inheritLedger）と衣（passOnClothing）へ渡す相続人の一覧は従来のまま（今回は広げない）
  const present = heirs.filter((h) => isAt(state, h, a));
  const absent = heirs.filter((h) => !present.includes(h));
  // 測定のみ：元の記録で親を得た個体が、子の段の相続人になった（在場／不在）
  if (how === '子') for (const h of heirs) noteOriginKin(state, h, present.includes(h) ? '相続:子の段の相続人・在場（受け取りへ）' : '相続:子の段の相続人・不在（受け取らない）');
  const goodsTotal = Object.values(goods).reduce((s, v) => s + v, 0);
  // 以下の noteCausal・snapshot は測定のためだけで、判断には戻さない
  const K = 'inhAt:';
  const hasThings = coin > 1e-9 || Object.values(goods).some((v) => v > 1e-9);
  noteCausal(state, `${K}死の延べ（inheritOnDeath に届いた）`);
  noteCausal(state, `${K}${hasThings ? '物のある' : '物が何もない'}死の延べ`);
  const tier = heirs.length === 0 ? '相続人なし' : how;
  noteCausal(state, `${K}段別:${hasThings ? '物のある' : '物が何もない'}死:${tier}`);
  if (hasThings && heirs.length > 0) {
    noteCausal(state, `${K}選ばれた相続人の延べ`, heirs.length);
    noteCausal(state, `${K}在場者の延べ`, present.length);
    noteCausal(state, `${K}不在者の延べ`, absent.length);
    noteCausal(state, `${K}段別:${how}:選ばれた相続人の延べ`, heirs.length);
    noteCausal(state, `${K}段別:${how}:在場者の延べ`, present.length);
    noteCausal(state, `${K}段別:${how}:不在者の延べ`, absent.length);
    const pattern = absent.length === 0 ? '全員在場' : present.length === 0 ? '全員不在' : '一部在場';
    noteCausal(state, `${K}${pattern}の件数`);
    noteCausal(state, `${K}段別:${how}:${pattern}の件数`);
  }
  if (present.length === 0) {
    // 受け継ぐ人がいない、またはその段の全員が不在：住まいの場所に残る（誰かが見つけるまで市場へ出ない）
    const total = coin + goodsTotal;
    if (total > 1e-6) {
      const larder = createInitialWarehouse();
      clearLarder(larder);
      moveLarder(a.larder, larder, 1);
      clearLarder(a.larder);
      state.estates.push({ ownerId: a.id, x: a.homeX, y: a.homeY, since: state.tick, coin, larder });
      c(state, '住まいに残った:件');
      c(state, '住まいに残った:coin', coin);
      for (const [k, v] of Object.entries(goods)) c(state, `住まいに残った:${k}`, v);
      const why = heirs.length === 0 ? 'もともと相続人がいなくて遺物になった' : '全員不在で住まいの遺物になった';
      noteCausal(state, `${K}${why}:件数`);
      noteCausal(state, `${K}${why}:塩貨`, coin);
      noteCausal(state, `${K}${why}:蓄え`, goodsTotal);
      for (const [k, v] of Object.entries(goods)) noteCausal(state, `${K}${why}:蓄え:${k}`, v);
    } else if (hasThings) {
      noteCausal(state, `${K}物はあったが量が小さく遺物にならなかった死の延べ`);
    }
    return;
  }
  c(state, `相続:件:${how}`);
  c(state, '相続:coin', coin);
  for (const [k, v] of Object.entries(goods)) c(state, `相続:${k}`, v);
  const absentW0 = absent.map((h) => h.wealth);
  const absentG0 = absent.map((h) => Object.values(amounts(h.larder)).reduce((s, v) => s + v, 0));
  if (coin > 0) {
    cs.inheritances++;
    cs.inheritedCoin += coin;
    for (const h of present) h.wealth += coin / present.length;
  }
  if (Object.values(goods).some((v) => v > 1e-9)) {
    for (const h of present) moveLarder(a.larder, h.larder, 1 / present.length);
    clearLarder(a.larder);
    cs.larderPassed++;
  }
  if (hasThings) {
    noteCausal(state, `${K}在場者へ移った塩貨`, coin);
    noteCausal(state, `${K}在場者へ移った蓄え`, goodsTotal);
    for (const [k, v] of Object.entries(goods)) noteCausal(state, `${K}在場者へ移った蓄え:${k}`, v);
    // 不在者の手元は動かない（構造上0。経路を通らなければ未検証）
    absent.forEach((h, i) => {
      const dw = h.wealth - absentW0[i];
      const dg = Object.values(amounts(h.larder)).reduce((s, v) => s + v, 0) - absentG0[i];
      if (Math.abs(dw) > 1e-12 || Math.abs(dg) > 1e-12) {
        noteCausal(state, `${K}不在者へ移った件数`);
        noteCausal(state, `${K}不在者へ移った塩貨`, Math.max(0, dw));
        noteCausal(state, `${K}不在者へ移った蓄え`, Math.max(0, dg));
      }
    });
  }
}

/**
 * 毎ティック：残った物の劣化と発見。食料は傷み、原料（潮珀以外）は少しずつ朽ちる。
 * ESTATE_SCAN_TICKS ごとに、見える範囲にいる社会の一員が、そばにある残った物を見つけて持ち帰る
 */
export function processEstates(state: SimulationWorldState): void {
  if (state.estates.length === 0) return;
  for (const e of state.estates) {
    const l = e.larder;
    const before = rawFoodTotal(l) + preservedFoodTotal(l);
    if (before > 0) {
      decayFoodPerTick(l, 1);
      c(state, '劣化:food', before - (rawFoodTotal(l) + preservedFoodTotal(l)));
    }
    for (const k of ['materials', 'mistMoss', 'herbs', 'reeds'] as const) {
      if (l[k] <= 0) continue;
      const d = l[k] * RAW_DECAY_PER_TICK;
      l[k] -= d;
      c(state, `劣化:${k}`, d);
    }
  }
  if (state.tick % ESTATE_SCAN_TICKS === 0) {
    const r = infoDistance(state.scale, 'deedSee');
    const found: Estate[] = [];
    const K = 'estateAt:';
    for (const e of state.estates) {
      // 遺物を持ち帰れるのは、本人が遺物の場所 e から AT_VENUE_M（Venues.isAt）以内に実際にいる時だけ。
      // deedSee の範囲から見えただけでは、塩貨・蓄え・遺物の存続・発見の測定のどれも動かさない。
      // 在場する人が複数いる時の選び方（最も近い人、同距離なら id の小さい人）・isSocialBeing と energy > 0 の条件は従来のまま。新しい半径・閾値・接近・配達・持ち帰りの上限・所要時間は置かない
      let finder: WorldAgent | null = null;
      let fd = Infinity;
      // 以下の seen・snapshot・noteCausal は測定のためだけで、判断には戻さない
      let seen = 0;
      const total0 = e.coin + Object.values(amounts(e.larder)).reduce((t, v) => t + v, 0);
      noteCausal(state, `${K}見回しに届いた遺物の延べ`);
      for (const o of nearbyAgents(state, e.x, e.y, r)) {
        if (!isSocialBeing(o) || o.energy <= 0) continue;
        const d = Math.hypot(o.x - e.x, o.y - e.y);
        if (d <= r) seen++;
        if (!isAt(state, o, e)) continue;
        if (d <= r && (d < fd || (d === fd && finder !== null && o.id < finder.id))) {
          finder = o;
          fd = d;
        }
      }
      if (seen > 0) noteCausal(state, `${K}deedSee 以内に社会の一員がいた延べ`);
      if (!finder) {
        if (seen > 0) {
          noteCausal(state, `${K}deedSee 以内にいたが AT_VENUE_M 以内に誰もいなかった延べ（見えただけ）`);
          // 見えただけでは何も動かさない。動いていれば数える（構造上0。経路を通らなければ未検証）
          if (Math.abs(e.coin + Object.values(amounts(e.larder)).reduce((t, v) => t + v, 0) - total0) > 1e-12 || found.includes(e)) {
            noteCausal(state, `${K}見えただけで塩貨・蓄え・遺物が動いた件数`);
          }
        } else noteCausal(state, `${K}deedSee 以内に誰もいなかった延べ`);
        continue;
      }
      const goods = amounts(e.larder);
      noteCausal(state, `${K}AT_VENUE_M 以内に在場する人がいた延べ`);
      noteCausal(state, `${K}持ち帰れた件数`);
      noteCausal(state, `${K}持ち帰れた塩貨`, e.coin);
      noteCausal(state, `${K}持ち帰れた蓄え`, Object.values(goods).reduce((t, v) => t + v, 0));
      c(state, '発見:件');
      c(state, '発見:coin', e.coin);
      for (const [k, v] of Object.entries(goods)) c(state, `発見:${k}`, v);
      c(state, '発見までのティック', state.tick - e.since);
      finder.wealth += e.coin;
      moveLarder(e.larder, finder.larder, 1);
      found.push(e);
    }
    if (found.length > 0) state.estates = state.estates.filter((e) => !found.includes(e));
  }
  // 中身の尽きた物（傷み切った食料だけだった）は場所から消える
  const n0 = state.estates.length;
  state.estates = state.estates.filter((e) => e.coin > 1e-6 || Object.values(amounts(e.larder)).some((v) => v > 1e-6));
  if (state.estates.length < n0) noteCausal(state, 'estateAt:中身が尽きて消えた件数', n0 - state.estates.length);
}

/** 残った物の今の量（測定用） */
export function estateTotals(state: SimulationWorldState): Record<string, number> {
  const out: Record<string, number> = { count: state.estates.length, coin: 0 };
  for (const e of state.estates) {
    out.coin += e.coin;
    for (const [k, v] of Object.entries(amounts(e.larder))) out[k] = (out[k] ?? 0) + v;
  }
  return out;
}
