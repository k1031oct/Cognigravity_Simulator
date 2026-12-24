/**
 * 鈴守りの救助（2026-12-20 その12：個体モデルの塊 A-個体 10）。
 *
 * これまで、鈴守りが白霧の迷子のそば（0.05 の内）に着くと、迷子の y を 0.36 に書き換え（瞬間移動）、失語（isMute）を解き、
 * W を [0,0,0,0.2] に置き直していた。
 * ここでは：
 *  - 迷子は、霧の線（地形の段 0.26 より上）の向こうにいる、鈴守りの目に入る人（失語かどうかでは探さない。失語は霧の線の下へ戻った後も続く）
 *  - 鈴守りがそばに着き、迷子が鈴守りをいま知覚していれば（InterpreterSense.perceivesPerson：鈴の音・姿）、迷子は導かれた先
 *    （霧の線の下、以前の書き換え先と同じ高さ 0.36。本人の今いる所から四方で最も近い所）を覚え、自分の足で歩いて戻る（既存の移動。霧の中では迷いうる）
 *  - 失語は解かない：世界のロア（無言の風鈴を越えて白霧に入りすぎると音声言語を失い、鈴守りに保護された者は指折り語で新しい人生を始める）に沿う。
 *    失語の人の語りは既存の指折り語（finger_sign）の経路を通る。W は置き直さず、その後の接触・語りで動く
 * 新しい閾値・確率は置いていない。測定（「個体:」の欄）は数えるだけ。
 */
import type { Point2D } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { perceivesPerson } from './InterpreterSense';
import { bumpIndividual } from './IndividualMeter';
import { levelOf, nearestAtLevel } from '../models/Geography';

/** 霧の線（失語・霧の毒の境と同じ地形の段。以前の y と同じ値） */
export const MIST_LINE_LEVEL = 0.26;
/** 導かれる先の地形の段（以前の救助の書き換え先と同じ値） */
const GUIDE_LEVEL = 0.36;
/** 段の読みの丸めの誤差（導かれた先ちょうどに立っていても、ならして読んだ段が 1e-14 ほど下回ることがある） */
const LEVEL_EPS = 1e-6;

/** 鈴守り w が迷子 lost のそばに着いた：迷子が鈴守りを知覚していれば、導かれた先を迷子が覚える */
export function guideLost(state: SimulationWorldState, w: WorldAgent, lost: WorldAgent): void {
  if (lost.guidedTo) {
    bumpIndividual(state, '10 鈴守り:既に導いた迷子に付き添った（Tick）');
    return;
  }
  if (!perceivesPerson(state, lost, w)) {
    bumpIndividual(state, '10 鈴守り:そばに着いたが迷子が鈴守りを知覚していない（導けない。Tick）');
    return;
  }
  lost.guidedTo = { ...nearestAtLevel(lost.x, lost.y, GUIDE_LEVEL), by: w.id };
  bumpIndividual(state, '10 鈴守り:迷子が鈴守りを知覚し、導かれた先を覚えた');
  if (lost.isMute) bumpIndividual(state, '10 鈴守り:導かれた迷子は失語のまま（指折り語）');
}

/** 導かれた人の行き先：霧の線の下の導かれた先まで自分で歩く。着けば覚えを手放す（着いていなければ行き先、着けば null） */
export function guidedStep(state: SimulationWorldState, a: WorldAgent): Point2D | null {
  const g = a.guidedTo;
  if (!g) return null;
  if (levelOf(a) >= GUIDE_LEVEL - LEVEL_EPS) {
    a.guidedTo = null;
    bumpIndividual(state, '10 鈴守り:導かれた人が自分で歩いて霧の線の下の導かれた先に着いた');
    return null;
  }
  bumpIndividual(state, '10 鈴守り:導かれた人が自分で歩いている（Tick）');
  a.intent = '鈴の音に導かれ、白霧から霧の線の下へ自分で歩いて戻る';
  return { x: g.x, y: g.y };
}
