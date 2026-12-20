/**
 * 子が助けを求める声を、親が聞き取り・知覚して、塩貨を手渡す（2026-12-21 判断8・候補B、判断10）。
 *
 * 起点は子自身の行為（助けを求める声。MissionSystem.callForHelp→InformationSituations.broadcastSos の骨笛）だけ。
 * 親は子の内部の課題（Mission・目標額・不足量）を読まない。声を聞き取った（broadcastSos が返した聞き手）親が、
 * その場で子を知覚している（InterpreterSense.perceivesPerson）時にだけ、受け渡しを考える。
 *  - 年齢の線は置かない（大人でない子が声を上げれば同じ経路で渡る）
 *  - 声を上げない子には渡らない（この関数は声の時点でしか呼ばれない）。声が届かない親・知覚していない親は渡さない
 *  - 子が親から AT_VENUE_M 以内にいること（Venues.isAt）は従来の手渡しのまま（手から手へ渡す）
 *  - 量：声の強さ・回数など、量に使える知覚できる手がかりは既存の仕組みにない（声は1つの課題に1度・内容は課題の種類の符号だけ）。
 *    そこで量は親の余り（手持ち−本人と扶養分の確保分 ParentHandOff.coinKeepOf）の全部とする。子の不足ぴったりは狙わない
 * 移転であって複製ではない（親の減少＝子の増加）。贈る側の支出・受ける側の稼ぎに数えない（dayExemptLoss）。
 * 記録は両当事者の handOffs（ParentHandOff.record。取引台帳には混ぜない）。
 * 新しい値・半径・確率・倍率はない。座標は動かさない。測定（接頭辞「手渡し:声:」）は数えるだけで判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { isSocialBeing } from '../models/SpeciesSociety';
import { FERTILE_START_RATIO } from '../data/worldConstants';
import { perceivesPerson } from './InterpreterSense';
import { isAt } from './Venues';
import { bumpFamily } from './FamilyMeter';
import { coinKeepOf, recordHandOff } from './ParentHandOff';
import { noteOriginKin } from './NativeOrigin';

const P = '手渡し:声:';
const bump = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, P + k, n);

/** 測定の区分だけに使う（判断には使わない）：成人した子／未成年の子 */
const ageLabel = (c: WorldAgent): string => (c.age / Math.max(1, c.maxAge) >= FERTILE_START_RATIO ? '成人した子' : '未成年の子');

const isParentOf = (p: WorldAgent, c: WorldAgent): boolean => p !== c && (c.motherId === p.id || c.fatherId === p.id);

/**
 * 子 c が助けを求める声を上げた。heard＝その声の意味を聞き取れた者（broadcastSos の戻り）。
 * 聞き取った親のうち、子を知覚し、子がそばにいて、余りのある親が塩貨を渡す。渡した親の数を返す
 */
export function answerChildVoice(state: SimulationWorldState, c: WorldAgent, heard: readonly WorldAgent[]): number {
  if (!isSocialBeing(c)) return 0;
  const who = ageLabel(c);
  bump(state, `声を上げた（件）:${who}`);
  // 測定のみ：声を上げた人に生きている親（社会の担い手）がいるか、その親が声を聞き取れなかったか（判断は聞き手の一覧だけで決まる）
  let living = 0;
  for (const p of state.agents) {
    if (!isParentOf(p, c) || !isSocialBeing(p)) continue;
    living++;
    if (!heard.includes(p)) {
      bump(state, '親に届かなかった（親ごと。渡らない）');
      noteOriginKin(state, c, '声の手渡し:声が親に届かなかった（親ごと）');
    }
  }
  if (living > 0) bump(state, `子が助けを求めた（生きている親あり。件）:${who}`);
  let given = 0;
  for (const p of heard) {
    if (!isParentOf(p, c) || !isSocialBeing(p)) continue;
    bump(state, '親が聞き取った（親ごと）');
    noteOriginKin(state, c, '声の手渡し:親が聞き取った（親ごと）');
    if (!perceivesPerson(state, p, c)) {
      noteOriginKin(state, c, '声の手渡し:聞き取ったが親が子を知覚せず渡らなかった');
      bump(state, '聞き取ったが親が子を知覚していない（渡らない）');
      continue;
    }
    if (!isAt(state, c, p)) {
      noteOriginKin(state, c, '声の手渡し:知覚したが不在で渡らなかった');
      bump(state, '不在（子が AT_VENUE_M の外。渡らない）');
      continue;
    }
    const spare = p.wealth - coinKeepOf(state, p);
    if (spare <= 1e-9) {
      noteOriginKin(state, c, '声の手渡し:親に余りがなく渡らなかった');
      bump(state, '確保分不足（親の手持ちが本人と扶養分の確保に届かない。渡らない）');
      continue;
    }
    const p0 = p.wealth;
    const c0 = c.wealth;
    p.wealth -= spare;
    p.dayExemptLoss += spare;
    c.wealth += spare;
    c.dayExemptLoss -= spare;
    const dp = p0 - p.wealth;
    const dc = c.wealth - c0;
    bump(state, `成立（件）:${who}`);
    noteOriginKin(state, c, '声の手渡し:塩貨が渡った');
    bump(state, '成立（量）', spare);
    bump(state, '保存:親の減少（計）', dp);
    bump(state, '保存:子の増加（計）', dc);
    if (Math.abs(dp - dc) > 1e-9) bump(state, '保存:親の減少と子の増加が合わない（件）');
    recordHandOff(state, p, c, 'coin', spare, true);
    given++;
  }
  return given;
}
