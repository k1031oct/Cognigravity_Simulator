/**
 * 商人の交換（2026-12-20 その5：棚卸し 025bb89 の A-経済 7「商人の交換」の置き換え）
 *
 * 基準（83c5b2d）の IndustrySupplyChainEngine.deliverWorkerFood の merchant の分岐では、世界が次を決めていた：
 *  - 世界の全個体の走査（state.agents.some：非人間が世界のどこかにいるか）で、相手を探すかどうか
 *  - 相手：見える距離（deedSee）の内の非人間の最初の一人。霧・遮蔽で見えていなくても相手になった
 *  - 量：相手の蓄えの合計（相手が自分と子のために残す分も含む）の半分まで。相手の同意なし
 *  - 値段：0.5 塩貨/単位の固定値。どちらの言い値の覚えも使わず、売り買いの記録（取引の覚え・売上）も残さなかった
 *
 * ここでは、商人本人の情報と、相手との接触（言い値を聞き、付け値を言う）だけで決める：
 *  - 相手：商人がいま知覚している非人間（InterpreterSense.perceivesPerson。既存の視界の定義）。候補は空間の区切りの近くの者だけで、
 *    範囲は基準と同じ deedSee。知覚していない相手は相手にしない（今の位置も蓄えも読まない）
 *  - 相手が売りに出す量と言い値：相手本人が自分の蓄えと養う分から決める（Trade.sellable / askPrice。他の売り買いと同じ）。
 *    知覚した相手のうち言い値のいちばん安い相手（Trade の相手の選び方と同じ。同じなら id の小さい方）
 *  - 付け値：商人本人の言い値の覚えと差し迫り（Trade.bidPrice。差し迫りは食料を買う他の経路と同じ空腹の式）。
 *    折り合い（Trade.settlePrice：届けば言い値、近ければ間を取る、届かなければ成らず、双方の覚えが寄る）
 *  - 量：商人が一巡りで持ち帰れる量（MERCHANT_FOOD_PER_DAY × 人日。基準と同じ）・相手が売りに出した量・商人の手持ちの塩貨で払える量の小さい方
 *  - 記録：他の売り買いと同じ noteDeal（言い値の覚え・取引の覚え・売上・相手の一巡りの品の行き先）
 * 新しい閾値・確率・全体共有の値は置いていない（最小量 0.05 は Trade.buyToLarder の食料の最小量と同じ値）。
 * 言葉の門・領域の締め出し（Trade.negotiable：tradeUnderstood の自動の仲介、crossDealBlocked の領域の関係値）は、
 * それ自体が世界側の項目（棚卸しの A-情報 6、A-経済 21）を含み、基準の商人の交換にもなかったので繋いでいない。
 *
 * 測定（「商人:」の欄。FamilyMeter.bumpFamily）は数えるだけで、判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { infoDistance } from '../data/informationChannels';
import { nearbyAgents } from './InformationPropagation';
import { perceivesPerson } from './InterpreterSense';
import { askPrice, bidPrice, moveFood, noteSeenFoodDeal, sellable, settlePrice } from './Trade';
import { APPETITE_SATIETY } from './PopulationCarryingCapacity';
import { noteCausal } from './EmergenceMeter';
import { bumpFamily } from './FamilyMeter';

/** 売りに出す食料の最小量（Trade.buyToLarder の reachableSeller(…, 0.05) と同じ値） */
const MIN_FOOD_OFFER = 0.05;

const note = (state: SimulationWorldState, item: string, n = 1): void => bumpFamily(state, `商人:${item}`, n);

/**
 * 商人 a が仕事の一巡りで、知覚した相手と食料を交換する（塩貨を払って持ち帰る）。carry＝この一巡りで持ち帰れる量
 */
export function merchantExchange(state: SimulationWorldState, a: WorldAgent, carry: number): void {
  note(state, '交換を試みた（一巡り）');
  // 崩れた穴に閉じ込められた人は、誰とも売り買いできない（Trade.reachableSeller と同じ）
  if (a.spatial.trapped) {
    noteCausal(state, 'work:商人の交換相手なし');
    note(state, '閉じ込められていて相手に会えなかった');
    return;
  }
  const r = infoDistance(state.scale, 'deedSee');
  let best: { o: WorldAgent; stock: number; ask: number } | null = null;
  let perceived = 0;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || o.species === 'human' || o.spatial.trapped) continue;
    if (Math.hypot(o.x - a.x, o.y - a.y) > r) continue;
    // 見える距離の内でも、霧・遮蔽で知覚していない相手は相手にしない（今の位置・蓄え・言い値を読まない）
    if (!perceivesPerson(state, a, o)) {
      note(state, '見える距離（deedSee）の内だが知覚していない非人間を相手にしなかった（延べ）');
      continue;
    }
    perceived++;
    // 相手が売りに出す量と言い値は、相手本人が自分の蓄え・養う分・言い値の覚えから決める（会って聞く）
    const stock = sellable(o, 'food');
    if (stock < MIN_FOOD_OFFER) continue;
    const ask = askPrice(o, 'food', stock);
    if (!best || ask < best.ask || (ask === best.ask && o.id < best.o.id)) best = { o, stock, ask };
  }
  if (perceived === 0) {
    noteCausal(state, 'work:商人の交換相手なし');
    note(state, '知覚している相手がいなかった');
    return;
  }
  if (!best) {
    noteCausal(state, 'work:商人の相手が食料を持たない');
    note(state, '知覚した相手が売りに出す食料を持たなかった');
    return;
  }
  const { o, stock, ask } = best;
  // 付け値：商人本人の言い値の覚えと差し迫り（食料を買う他の経路と同じ空腹の式）。折り合わなければ成らない
  const price = settlePrice(state, a, o, 'food', bidPrice(a, 'food', 1 - a.satiety / APPETITE_SATIETY), ask);
  if (price === null) {
    noteCausal(state, 'work:商人の値が折り合わなかった');
    note(state, '値が折り合わなかった（双方の言い値の覚えが寄った）');
    return;
  }
  const qty = Math.min(carry, stock, a.wealth / Math.max(1e-6, price));
  if (qty <= 1e-6) {
    noteCausal(state, 'work:商人が払えない');
    note(state, '手持ちの塩貨で払えなかった');
    return;
  }
  const moved = moveFood(o.larder, a.larder, qty);
  const coin = a.spend(moved * price);
  o.wealth += coin;
  noteSeenFoodDeal(state, a, o, moved, price, coin);
  noteCausal(state, 'work:商人が交換した');
  note(state, '交換が成立した（本人の知覚・相手の申し出・本人の覚えから）');
  note(state, '交換で持ち帰った食料の量', moved);
  note(state, '交換で払った塩貨', coin);
  // 監査（構造上0。測定のためだけで判断には戻さない）
  if (!perceivesPerson(state, a, o)) note(state, '監査:知覚していない相手と成立した');
  if (moved > stock + 1e-9) note(state, '監査:相手が売りに出した量を超えて移した');
}
