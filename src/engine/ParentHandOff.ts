/**
 * 親が自分の子へ、自分の持っている物を手渡す（2026-12-20。残りの設計判断項目7。社会は人物から）。
 *
 * 出生時の自動の分与（両親の塩貨の15%・手袋の複製）は 0fb17e9 で外した。子は塩貨0・素手で生まれる。
 * ここで置くのは、生きている親の行為としての手渡しだけ（出生時には何も移らない）。品目は塩貨と手袋。
 * 食料は既存の家族の食事・扶養の経路（PopulationCarryingCapacity：在場する家族の蓄えから食べる・在場する親が買って食べさせる）
 * があるので含めない（二重の経路にしない）。
 *
 * 1生活日に1度（衣の世話 Exposure.processClothingCare と同じ間隔・同じ位相 CARE_INTERVAL）、社会の担い手の親 p は、
 * 自分の子（既存の親子の持ち方：子の motherId・fatherId が p.id）を既存の順（state.agents の順）に見る：
 *  1. 子を知覚しているか（既存の InterpreterSense.perceivesPerson）。知覚していない子の今の状態は読まない（衣の世話と同じ）
 *  2. 知覚した子に手袋の不足があるか（親族の知覚の既存の持ち方：知覚している家族の身なり・手元は読む。Family.readyToLeave・Exposure の子の衣）
 *     - 手袋：子が手袋を着けておらず、手元にも細工物がない（Trade.accepts の「持っていない手袋」と同じ条件）。身に着けた手袋は見える
 *  3. 子が親から AT_VENUE_M 以内にいるか（既存の Venues.isAt。passOnClothing・家族の食事と同じ）。いなければ渡らない
 *  4. 親の余りがあるか：親が身に着けている手袋（hasGloves）は渡さない。手元の細工物（larder.wares。売る時に手袋として出す欄。
 *     Trade.sellable('gloves')）が1つ以上ある時だけ、1つを渡す。理由：身に着けた手袋は親自身の必要（MissionSystem は手袋のない大人に
 *     手袋の課題を立てる）で、手放せばその場で親に手袋の不足が生じる。「親が自分の必要な分まで手放さない」に当たるので、余りの手袋だけを渡す
 * 塩貨（2026-12-21 判断8・候補B、判断10）：この見直しでは渡さない。親は子の内部の課題（買い課題・不足量）を読まない。
 * 子が助けを求める声を上げ、それを聞き取って子を知覚した親が、その場で余り（手持ち−coinKeepOf）を渡す（ChildVoiceHandOff）。
 * 年齢の線は置かない。
 * 移転であって複製ではない：親の持ち分が減った分だけ子の持ち分が増える。塩貨は贈る側の支出・受ける側の稼ぎに数えない
 * （FoodMarket.settleSavingsDay の「仕送りは稼ぎにも支出にも数えない」。親は dayExemptLoss を足し、子は引く）。
 * 手袋は親の手元の一巡りの品から「渡した」として出す（WorkRounds.dispose 'given'。家族の食事で家族の手元の食料を分けた時と同じ）。
 * 記録：渡した親と受けた子の両方の handOffs に1件（いつ・誰から誰へ・何を・どれだけ。取引台帳の記録 TradeLedger.recordTrade の
 * tick・相手・goods・amount の持ち方に揃える）。本人の一生で閉じる（1生活日に1度×子の数×品目2）ので件数の上限は置かない。
 * 新しい値・半径・確率はない。世界の集計・他人の持ち分からは渡さない。座標は動かさない。
 * 測定（接頭辞「手渡し:」。FamilyMeter.bumpFamily）は数えるだけで判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { isSocialBeing } from '../models/SpeciesSociety';
import { perceivesPerson } from './InterpreterSense';
import { isAt } from './Venues';
import { CARE_INTERVAL } from './Exposure';
import { FOOD_RESERVE_DAYS } from './MissionSystem';
import { purchasedFoodShare } from './FoodMarket';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { dispose } from './WorkRounds';
import { bumpFamily } from './FamilyMeter';
import { noteOriginKin } from './NativeOrigin';

/** food は介入者の手渡しだけ（民の家族の食事は PopulationCarryingCapacity の道を通る） */
export type HandOffGoods = 'coin' | 'gloves' | 'food';

/** 手渡しの記録（渡した親・受けた子の両方の handOffs に入る） */
export interface HandOffRecord {
  tick: number;
  fromId: number;
  toId: number;
  goods: HandOffGoods;
  amount: number;
}

const P = '手渡し:';
const LABEL: Record<HandOffGoods, string> = { coin: '塩貨', gloves: '手袋', food: '食べ物' };
const bump = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, P + k, n);

/** 親の塩貨の確保分：本人と扶養分の食費の蓄え（food_security の目標と同じ式）＋本人の「買う」課題の目標額（食費の課題以外） */
export function coinKeepOf(state: SimulationWorldState, p: WorldAgent): number {
  const food = FOOD_RESERVE_DAYS * (personalDailyFoodNeed(p) * purchasedFoodShare(state, p) + p.familyNeed) * p.priceSeen.food;
  const m = p.mission;
  const own = m && m.route === 'buy' && m.kind !== 'food_security' ? m.target : 0;
  return food + own;
}

/** 知覚した子に手袋の不足があるか（身に着けておらず、手元に細工物もない） */
export const glovesShortOf = (c: WorldAgent): boolean => !c.hasGloves && c.larder.wares < 1;

/** 本人の子（子の motherId・fatherId が本人）。既存の順 */
export function childrenOf(state: SimulationWorldState, p: WorldAgent): WorldAgent[] {
  return state.agents.filter((c) => c !== p && (c.motherId === p.id || c.fatherId === p.id));
}

/**
 * 手渡しの記録（両当事者の handOffs）。viaVoice：子の助けを求める声から渡った（ChildVoiceHandOff）。
 * 塩貨が声なしで渡った記録は測定で数える（構造上0。判断へは戻さない）
 */
export function recordHandOff(state: SimulationWorldState, p: WorldAgent, c: WorldAgent, goods: HandOffGoods, amount: number, viaVoice = false): void {
  if (goods === 'coin' && !viaVoice && !p.player) bump(state, '声なしで渡った塩貨（件）');
  const r: HandOffRecord = { tick: state.tick, fromId: p.id, toId: c.id, goods, amount };
  p.handOffs.push(r);
  c.handOffs.push({ ...r });
}

/** 親 p が、自分の子へ手渡すかを見る（1回の見直し）。渡した品目の件数を返す */
export function parentHandOff(state: SimulationWorldState, p: WorldAgent, kids: readonly WorldAgent[] = childrenOf(state, p)): number {
  if (!isSocialBeing(p)) return 0;
  let given = 0;
  for (const c of kids) {
    // 本人の子だけ（呼び出し側の一覧が何であっても、親子関係を確かめる）
    if (c === p || (c.motherId !== p.id && c.fatherId !== p.id)) {
      bump(state, '親子でない相手（渡さない）');
      continue;
    }
    if (!isSocialBeing(c)) {
      noteOriginKin(state, c, '手渡し（見直し）:子が社会の担い手でない（入らない）');
      continue;
    }
    bump(state, '見直し:子を見た（延べ）');
    noteOriginKin(state, c, '手渡し（見直し）:親の見直しに入った（延べ）');
    if (!perceivesPerson(state, p, c)) {
      noteOriginKin(state, c, '手渡し（見直し）:親が子を知覚せず渡らなかった');
      bump(state, '知覚外:親が子を知覚していない（不足は読まない。渡らない）');
      continue;
    }
    if (!glovesShortOf(c)) {
      noteOriginKin(state, c, '手渡し（見直し）:知覚したが手袋の不足なし');
      bump(state, '不足なし:知覚した子に手袋の不足がない');
      continue;
    }
    const L = LABEL.gloves;
    bump(state, `試み:${L}`);
    if (!isAt(state, c, p)) {
      noteOriginKin(state, c, '手渡し（見直し）:知覚したが不在で渡らなかった');
      bump(state, `不在:${L}（子が AT_VENUE_M の外。渡らない）`);
      continue;
    }
    if (p.larder.wares < 1) {
      noteOriginKin(state, c, '手渡し（見直し）:親に余りがなく渡らなかった');
      bump(state, `確保分不足:${L}（手元に余りの細工物がない。身に着けた手袋は手放さない。渡らない）`);
      continue;
    }
    const held = (x: WorldAgent): number => x.larder.wares + (x.hasGloves ? 1 : 0);
    const p0 = held(p);
    const c0 = held(c);
    p.larder.wares -= 1;
    dispose(state, p, 'wares', 1, 'given');
    c.hasGloves = true;
    const dp = p0 - held(p);
    const dc = held(c) - c0;
    bump(state, `成立:${L}（件）`);
    noteOriginKin(state, c, '手渡し（見直し）:手袋が渡った');
    bump(state, `保存:${L}:親の減少（計）`, dp);
    bump(state, `保存:${L}:子の増加（計）`, dc);
    if (Math.abs(dp - dc) > 1e-9) bump(state, `保存:${L}:親の減少と子の増加が合わない（件）`);
    recordHandOff(state, p, c, 'gloves', 1);
    given++;
  }
  return given;
}

/** 毎ティック：この位相の親が手渡すかを見る（衣の世話と同じ1生活日に1度の位相） */
export function processParentHandOff(state: SimulationWorldState): void {
  const phase = state.tick % CARE_INTERVAL;
  let kids: Map<number, WorldAgent[]> | null = null;
  for (const p of state.agents) {
    if (p.id % CARE_INTERVAL !== phase || !isSocialBeing(p)) continue;
    if (!kids) {
      kids = new Map();
      for (const c of state.agents) {
        for (const pid of [c.motherId, c.fatherId]) {
          if (pid < 0) continue;
          const list = kids.get(pid) ?? [];
          if (!list.includes(c)) list.push(c);
          kids.set(pid, list);
        }
      }
    }
    const mine = kids.get(p.id);
    if (!mine || mine.length === 0) continue;
    bump(state, '見直し:子のいる親（延べ）');
    parentHandOff(state, p, mine);
  }
}
