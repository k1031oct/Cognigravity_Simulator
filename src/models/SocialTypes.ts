/**
 * 人が自分の目的で出す依頼・掲示板・建てる施設の型（性質定義 8-1・8-2・9-1）
 *
 * 依頼そのものは SocietyTypes.Quest（出した本人が報酬を預ける）。
 * 掲示板は仲介屋が営む商売で、手数料で成り立ち、維持の費用もかかる（QuestBoard）。
 * 施設は誰かが目的を持って建てるもので、建築家・大工が材を集めて手を動かして初めて建つ。
 */

import type { SignStage } from './FatigueTypes';

import type { FacilityId } from './types';

/** 仲介屋が営む掲示板 */
export interface NoticeBoard {
  id: number;
  brokerId: number;
  x: number;
  y: number;
  /** 依頼の報酬から取る手数料の割合（仲介屋の w3 で決まる） */
  feeRate: number;
  /** 掲示された依頼の数 */
  posted: number;
  openedTick: number;
}

/** 建てられる施設（既存の6施設） */
export type BuildingKind = FacilityId;

export interface BuildProject {
  id: number;
  kind: BuildingKind;
  /** 建てると決めた人 */
  ownerId: number;
  /** 建てる目的（観測のための言葉） */
  purpose: string;
  x: number;
  y: number;
  /** 要る材（黒木材）と集まった材 */
  materialsNeeded: number;
  materials: number;
  /** 要る手間と積んだ手間 */
  laborNeeded: number;
  labor: number;
  startedTick: number;
  /** 建てる人が預けた手間賃（建ち上がったら大工で分ける） */
  fee: number;
  /** 手を動かした大工 */
  builderIds: number[];
}

/** 建った施設（誰が・いつ・何のために） */
export interface Building {
  id: number;
  kind: BuildingKind;
  ownerId: number;
  builderIds: number[];
  x: number;
  y: number;
  builtTick: number;
  /** 傷み（0〜1。1 で崩れる）。疲労÷限界（space/Fatigue） */
  wear: number;
  /** マテリアルの疲労（限界を超えると崩れる）と、出ている兆しの段・気づかれた段 */
  fatigue: number;
  sign: SignStage;
  noticedSign: SignStage;
  purpose: string;
}

export interface SocialStats {
  requestsTaken: number;
  requestsDone: number;
  boardsOpened: number;
  boardsClosed: number;
  projectsStarted: number;
  buildingsBuilt: number;
  buildingsCollapsed: number;
  lastLogTick: number;
}

export function createSocialStats(): SocialStats {
  return {
    requestsTaken: 0,
    requestsDone: 0,
    boardsOpened: 0,
    boardsClosed: 0,
    projectsStarted: 0,
    buildingsBuilt: 0,
    buildingsCollapsed: 0,
    lastLogTick: -9999,
  };
}
