/**
 * 測定のみ：居合わせ（同じ場所に同じ時にいて、実際に知覚できた相手）の関係記憶と、同行・護送の経路が、何を根拠にしたかを数える。
 * 判断・移動へは戻さない。値は state.familyMeter.counts の「居合わせ:」「同行:」から始まる欄（FamilyMeter.bumpFamily）。
 *
 * カウンタの定義（増やす場所）：
 *  - 「居合わせ:蓄積:<経路>:知覚できた相手と積んだ」「…:距離内だが知覚できず積まなかった」：
 *      AgentInteraction.applyAgentInteractionsAndMovement の個体対のループ（空間索引の候補）で、既存の距離条件を満たした組ごとに1回。
 *      経路＝伴侶形成の蓄積（人間同士）／伴侶形成の蓄積（意識直後の異種）／伴侶の摩擦（そばにいる1Tick）
 *  - 「居合わせ:接触:<経路>」：Relations.noteContact を呼ぶ箇所ごとに1回（会話で聞き取れた話し手／会話を取り持った人／記録の書き手）
 *  - 「居合わせ:知覚した居合わせ:…」：Relations.notePerceivedPresence（本人が知覚した居合わせの相手を本人の接触の記憶に書く経路）の一回ごと。
 *      新しく入れた／載っていた相手を書き直した、器から押し出した記憶の受け取り方・推量の有無・相手の種、入れたばかりの記憶自身が押し出された件
 *  - 「居合わせ:蓄積のゲート:意識直後の異種:…」：AgentInteraction の意識直後の異種の蓄積で、知覚できた相手が本人の接触の記憶に載っていたか、蓄積の記録があったか
 *  - 「居合わせ:最後に見た場所の更新:…」：MateBonds.addBondProgress で、相手を見た場所を更新した／しなかった
 *  - 「居合わせ:見えているか（seenById）:…」：Attention.seenById の呼び出しごと。見える距離の内に相手がいたが知覚できなかった件は、
 *      これまでの距離だけの判定なら現在位置を使っていた件（「旧（距離だけ）なら現在位置を使っていた」）
 *  - 「居合わせ:接近:…」：AgentInteraction の W の引力による接近・注意対象への接近の候補選びで、知覚を確かめた候補ごと
 *  - 「同行:伴侶の接近維持:…」：AgentInteraction で伴侶が調べる箱の内にいた Tick ごと
 *  - 「同行:隊商:<役>:…」：CaravanCompany.followCaravan の分岐ごと（隊の者が隊商について歩く先を決める Tick）
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { bumpFamily } from './FamilyMeter';

const SP: Record<string, string> = { human: '人間', highlander: '山の民', abyssal: '海の民' };
export const spOf = (a: WorldAgent): string => SP[a.species] ?? a.species;

export type BondPath = '伴侶形成の蓄積（人間同士）' | '伴侶形成の蓄積（意識直後の異種）' | '伴侶の摩擦（そばにいる1Tick）';

/** 居合わせの蓄積：既存の距離条件を満たした組で、知覚できたか */
export function noteCopresentBond(state: SimulationWorldState, path: BondPath, perceived: boolean): void {
  bumpFamily(state, `居合わせ:蓄積:${path}:${perceived ? '知覚できた相手と積んだ' : '距離内だが知覚できず積まなかった'}`);
}

export type ContactPath = '会話で聞き取れた話し手（声の届く範囲）' | '会話を取り持った人（そばの仲介者）' | '記録の書き手（記録を読んだ）';

export function noteContactSource(state: SimulationWorldState, path: ContactPath): void {
  bumpFamily(state, `居合わせ:接触:${path}`);
}

export function noteSeenUpdate(state: SimulationWorldState, updated: boolean, inDistance: boolean): void {
  bumpFamily(state, `居合わせ:最後に見た場所の更新:${updated ? '知覚できて更新した' : inDistance ? '見える距離の内だが知覚できず更新しなかった' : '見える距離の外で更新しなかった'}`);
}

/** Attention.seenById の判定。inR＝見える距離の内に相手がいた、perceived＝知覚できた */
export function noteSeenById(state: SimulationWorldState, a: WorldAgent, inR: boolean, perceived: boolean): void {
  const P = `居合わせ:見えているか（seenById）:${spOf(a)}:`;
  if (!inR) return void bumpFamily(state, `${P}見える距離の内にいない（最後に見た場所を使う）`);
  if (perceived) return void bumpFamily(state, `${P}知覚できた（今の位置を使う）`);
  bumpFamily(state, `${P}見える距離の内だが知覚できず（最後に見た場所を使う）`);
  bumpFamily(state, `${P}旧（距離だけ）なら現在位置を使っていた`);
}

export function noteApproachPerception(state: SimulationWorldState, a: WorldAgent, attention: boolean, perceived: boolean): void {
  bumpFamily(state, `居合わせ:接近:${spOf(a)}:${attention ? '注意対象' : '一般の引力'}:${perceived ? '知覚できた候補' : '見える距離の内だが知覚できず候補にしなかった'}`);
}

export function notePartnerHold(state: SimulationWorldState, a: WorldAgent, perceived: boolean, pulled: boolean, errand = false): void {
  const P = `同行:伴侶の接近維持:${spOf(a)}:`;
  if (!perceived) return void bumpFamily(state, `${P}箱の内だが知覚できず引かなかった（旧なら現在位置へ引いていた）`);
  if (errand) return void bumpFamily(state, `${P}知覚中・採食の往復か伝い歩きが先で引かなかった`);
  bumpFamily(state, pulled ? `${P}知覚中で引いた` : `${P}知覚中・止まる距離の内（引かない）`);
}

export type CaravanRole = '率いる者' | '護衛（守りの契約）' | '護衛（依頼）';
export type CaravanSource = '知覚中（見えている隊商の位置へ）' | '保持している場所へ（最後に見た場所・知らされた出発地）' | '到着時不在（保持している場所に着いたが隊商が見えない。追尾しない）';

/** 隊商について歩く先。offM＝保持している場所と隊商の今の実際の位置の差（測定のためだけに読む。知覚中は 0） */
export function noteCaravanFollow(state: SimulationWorldState, role: CaravanRole, source: CaravanSource, offM: number): void {
  const P = `同行:隊商:${role}:`;
  bumpFamily(state, `${P}${source}`);
  if (source !== '知覚中（見えている隊商の位置へ）' && offM > 0) {
    bumpFamily(state, `${P}保持している場所と隊商の今の位置の差の計（m・測定のみ）`, offM);
    const c = state.familyMeter.counts;
    const k = `${P}保持している場所と隊商の今の位置の差の最大（m・測定のみ）`;
    c[k] = Math.max(c[k] ?? 0, offM);
  }
}

/** 隊商と率いる者の距離（隊商は自分の速さで進む。率いる者は通常移動で追う）。測定のみ */
export function noteCaravanGap(state: SimulationWorldState, gapM: number): void {
  const P = '同行:隊商:率いる者と隊商の距離:';
  bumpFamily(state, `${P}Tick`);
  bumpFamily(state, `${P}計（m）`, gapM);
  const c = state.familyMeter.counts;
  c[`${P}最大（m）`] = Math.max(c[`${P}最大（m）`] ?? 0, gapM);
  bumpFamily(state, `${P}分布:${gapM <= 60 ? '60m以下' : gapM <= 200 ? '200m以下' : gapM <= 1000 ? '1000m以下' : '1000m超'}`);
}

/** 制度予期の居合わせ：担い手（通訳・裁き手）をいま知覚できた人だけに積む。role＝制度、who＝利用者・当人・目撃者 */
export function noteExpectationCopresence(state: SimulationWorldState, role: 'interpret' | 'trial', who: '利用者' | '当人' | '目撃者', perceived: boolean): void {
  bumpFamily(state, `居合わせ:期待:${role === 'interpret' ? '通訳' : '裁き'}:${who}:${perceived ? '担い手を知覚できて積んだ' : '担い手を知覚できず積まなかった'}`);
}

/** 話し手への信頼：噂の脅威の場所で確かめた時、脅威を知覚できたか（見えた＝裏付け）。旧（threatSee の距離だけ）との違いも数える */
export function noteTrustThreatCheck(state: SimulationWorldState, perceived: boolean, oldWouldConfirm: boolean): void {
  bumpFamily(state, `居合わせ:信頼:噂の脅威の確かめ:${perceived ? '脅威を知覚できた（裏付け）' : '脅威を知覚できなかった（外れ）'}`);
  if (oldWouldConfirm && !perceived) bumpFamily(state, '居合わせ:信頼:噂の脅威の確かめ:旧（距離だけ）なら裏付けていたが知覚できず外れ');
}

/**
 * 記録の読み手が、書き手の W として何を読んだか（RecordedMedia.readRecords で noteContact を呼ぶたびに1回）。測定のみ。
 * 「書き手の今のW（id で引いた）」の経路はコードにない（0。構造確認で強制して確かめる）
 */
export function noteRecordAuthorW(state: SimulationWorldState, what: '記録に残る書いた時点のW' | '記録に残る語り口（tone。authorW のない記録）'): void {
  bumpFamily(state, `記録:書き手のW:${what}`);
}

/**
 * 今回は変えていない経路の事実（測定のみ）：人型の山の民は、全個体の走査で最寄りの海の民の今の位置を目標にし、意識が満ちた時にその相手を主として覚える。
 * その相手を本人が知覚できていたか（既存の視界の定義）・触れる距離にいたかを数える。atAware＝意識が満ちて主として覚えた時
 */
export function noteHumanoidGlobalTarget(state: SimulationWorldState, perceived: boolean, touching: boolean, atAware: boolean): void {
  const P = atAware ? '居合わせ:未変更:人型の全体走査:主として覚えた時:' : '居合わせ:未変更:人型の全体走査:最寄りの海の民を目標にしたTick:';
  bumpFamily(state, `${P}${perceived ? '知覚できていた' : '知覚できていなかった（知覚外の現在位置を使用）'}`);
  bumpFamily(state, `${P}${touching ? '触れる距離の内' : '触れる距離の外'}`);
}

/** 今回は変えていない経路の事実（測定のみ）：免許の予期は、組織の領域の職人であることから積まれる（担い手の居合わせの判定なし） */
export function noteLicenseMembership(state: SimulationWorldState): void {
  bumpFamily(state, '居合わせ:未変更:免許の予期:組織の領域の職人であることから積んだ（居合わせの判定なし）');
}

/** 知覚した居合わせの書き込み一回（Relations.notePerceivedPresence）。evicted＝押し出された記憶の内訳（無ければ null） */
export function notePerceivedWrite(
  state: SimulationWorldState,
  a: WorldAgent,
  o: WorldAgent,
  fresh: boolean,
  evicted: { via: string; guess: boolean; species: string; self: boolean } | null,
  pending: { strength: number; entered: boolean } | null = null
): void {
  const P = `居合わせ:知覚した居合わせ:${spOf(a)}→${spOf(o)}:`;
  bumpFamily(state, `${P}${fresh ? '新しく器に入れた' : '載っていた相手を書き直した'}`);
  if (pending) {
    // 器の外の積み（2026-12-21 ユーザー判断）：器へ入れようとした時の強さ（0.3 × 続いた Tick 数、上限3）と、器に入ったか
    const s = pending.strength;
    const sb = s <= 0.31 ? '0.3（1 Tick目）' : s < 1 ? '0.3〜1' : s < 2 ? '1〜2' : s < 2.95 ? '2〜2.95' : '2.95以上（上限近く）';
    const res = pending.entered ? '器の外の積みが器への入りに至った' : 'その場で押し出され積みは器の外に残った';
    bumpFamily(state, `${P}器の外の積み:${res}`);
    bumpFamily(state, `${P}器の外の積み:${res}:強さ ${sb}`);
  }
  if (!evicted) return;
  if (evicted.self) {
    bumpFamily(state, `${P}入れたばかりの記憶がいちばん薄く、その場で押し出された`);
    return;
  }
  bumpFamily(state, `${P}押し出した:受け取り方 ${evicted.via}`);
  bumpFamily(state, `${P}押し出した:${evicted.guess ? '推量あり' : '推量なし'}`);
  bumpFamily(state, `${P}押し出した:相手の種 ${evicted.species}`);
}

/** 意識直後の異種の蓄積のゲート：知覚できた相手が、本人の接触の記憶に載っていたか、載っていなくても本人に蓄積の記録があったか */
export function noteBondMemoryGate(state: SimulationWorldState, a: WorldAgent, by: 'contact' | 'bond' | null): void {
  const how =
    by === 'contact' ? '接触の記憶に載っていた（積んだ）' : by === 'bond' ? '接触の記憶に載っていないが蓄積の記録があった（積んだ）' : '接触の記憶に載っておらず積まなかった';
  bumpFamily(state, `居合わせ:蓄積のゲート:意識直後の異種:${spOf(a)}:${how}`);
}

/** 器の外の積みが、会話・記録（取り持ちを含む）で相手が器に入ったことで解消した（2026-12-21 ユーザー判断。二重に効かせない） */
export function notePendingCleared(state: SimulationWorldState, a: WorldAgent, via: string): void {
  bumpFamily(state, `居合わせ:器の外の積み:${spOf(a)}:${via} で器に入り解消`);
}
