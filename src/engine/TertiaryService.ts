/**
 * 三次産業（酒場・語り・傭兵）の本人の一巡りの仕上げと、受け手の判定（2026-12-20 その8：棚卸し 025bb89 の A-経済 5 の受け手の側）
 *
 * 基準（10333c7）の IndustrySupplyChainEngine.runTertiaryIndustry では、受け手を配り手の側の世界の状態から決めていた：
 *  - 受け手の候補：配り手から見える距離（deedSee）の内の働く人間全員。受け手が配り手を知覚しているか（霧・遮蔽・音の届く範囲）を問わない
 *  - 酒場：候補を体力の低い順に並べ、体力が満ちている人にも振る舞った（受け手の本人の兆しを問わない）
 *  - 語り：候補の全員の濁りを減らした（聞こえているかを問わない）
 *  - 傭兵：候補のうち反逆が20を超える人を、配り手が反逆の値を読んで3人まで鎮めた
 *
 * ここでは、受けるかどうかを受け手本人が決める：
 *  - 受け手が配り手をいま知覚している（InterpreterSense.perceivesPerson(state, 受け手, 配り手)。既存の視界の定義：見えるか音で分かる距離の内）
 *  - 受け手本人の体・心の兆し（本人の状態）：
 *      酒場＝一皿を欲しがる（RestMeal.wantsRestMeal：体力35未満で、貯めていて控える理由がない。HumanBehavior の一皿の判定と同じ）
 *      語り＝本人に晴らす濁りがある（濁り > 0）
 *      傭兵＝本人の反逆が20を超えている（基準の値のまま。見張りの姿を知覚して鎮まる）
 *  - 候補の範囲は基準と同じ deedSee（空間の区切りの近くの者だけ。世界の全個体は走査しない）。受け手の資格（働く人間 isWorkingHuman）も基準のまま
 *  - 酒場の振る舞う順は、受けに来た人のうち体力の低い順（受け手が自分の疲れを示して申し出る。基準と同じ並べ方）
 * 効果の量（体力+12・濁り−6・保存食0.25、語りの濁りの減り、傭兵の反逆の減り・3人まで）は基準のまま。新しい閾値・確率・全体共有の値は置いていない。
 *
 * 測定（「三次受け手:」の欄。FamilyMeter.bumpFamily）は数えるだけで、判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { ECOLOGY_MACRO_TICK, FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { infoDistance } from '../data/informationChannels';
import { preservedFoodTotal, takeFood } from '../models/EcosystemGrid';
import { nearbyAgents } from './InformationPropagation';
import { perceivesPerson } from './InterpreterSense';
import { isWorkingHuman } from './JobAssignment';
import { wantsRestMeal } from './RestMeal';
import { noteCausal } from './EmergenceMeter';
import { bumpFamily } from './FamilyMeter';

/** 1生活日あたりの量を MacroTick 1回分へ換算（IndustrySupplyChainEngine.perMacro と同じ式） */
const perMacro = (perDay: number): number => perDay / (FOOD_DAY_TICKS / ECOLOGY_MACRO_TICK);

/** 傭兵が一巡りで鎮められる人数（基準の値） */
const MERCENARY_PATROLS = 3;
/** 傭兵が鎮める反逆（基準の値） */
const REBEL_SEEN = 20;

type ServiceJob = 'innkeeper' | 'storyteller' | 'mercenary';

const note = (state: SimulationWorldState, item: string, n = 1): void => bumpFamily(state, `三次受け手:${item}`, n);

/** 受け手本人の兆し（本人の状態だけ） */
function wants(job: ServiceJob, o: WorldAgent): boolean {
  if (job === 'innkeeper') return wantsRestMeal(o);
  if (job === 'storyteller') return o.noise > 0;
  return o.rebellion > REBEL_SEEN;
}

const NO_WANT: Record<ServiceJob, string> = {
  innkeeper: '本人に兆しなし（一皿を欲しがらない：体力35以上か貯めていて控える）',
  storyteller: '本人に兆しなし（晴らす濁りがない）',
  mercenary: '本人に兆しなし（反逆20以下）',
};

/**
 * 配り手 a のまわり（deedSee の内）の働く人間のうち、a を知覚していて、本人の兆しがある人。
 * 受け手が自分で決める（配り手は受け手の状態を読まない）。候補を拾う順は nearbyAgents の順（基準と同じ）
 */
export function receiversOf(state: SimulationWorldState, a: WorldAgent, job: ServiceJob): WorldAgent[] {
  const reach = infoDistance(state.scale, 'deedSee');
  const out: WorldAgent[] = [];
  for (const o of nearbyAgents(state, a.x, a.y, reach) as WorldAgent[]) {
    if (o === a || !isWorkingHuman(o) || Math.hypot(o.x - a.x, o.y - a.y) > reach) continue;
    note(state, `候補（deedSee 内の働く人間＝基準の受け手の範囲）:${job}`);
    if (!perceivesPerson(state, o, a)) {
      note(state, `受けなかった:配り手を知覚していない:${job}`);
      continue;
    }
    if (!wants(job, o)) {
      note(state, `受けなかった:${NO_WANT[job]}:${job}`);
      continue;
    }
    out.push(o);
  }
  return out;
}

/** 受けた1人の記録（測定のみ）。監査は構造上0 */
function noteReceived(state: SimulationWorldState, a: WorldAgent, o: WorldAgent, job: ServiceJob): void {
  note(state, `受けた（本人の知覚と本人の兆しから）:${job}`);
  if (!perceivesPerson(state, o, a)) note(state, `監査:配り手を知覚せずに受けた:${job}`);
}

/**
 * 三次産業（本人の一巡りの仕上げ）。効果は、配り手を知覚していて本人の兆しがある受け手にだけ届く。
 * 酒場・語り・傭兵は、仕事場で一巡り分働いた本人が、仕上げたその場で配る（workedTicks。仕上げた分は WorkSettlement.closeRound が本人の分だけ減らす）。
 * 働いていなければ、受け手の体力・濁り・反逆も保存食も動かさない（docs/human-emergence-causal-repair-spec-2026-12-14.md）。
 * 世界の鋳造庫からの払い出しと、貸した記録のない利子は置かない
 */
export function runTertiaryIndustry(state: SimulationWorldState, workers: WorldAgent[]): void {
  for (const a of workers) {
    if (a.workCapacity <= 0) continue;
    if (a.job === 'innkeeper' || a.job === 'storyteller' || a.job === 'mercenary') {
      if (a.workedTicks === 0) {
        // 仕事場で働いたティックがない：効果も消費も置かない（測定のみ）
        noteCausal(state, `tert:workedTicks0で見送った:${a.job}`);
        continue;
      }
      noteCausal(state, `tert:働いたティックあり:${a.job}`);
      note(state, `配る一巡り:${a.job}`);
    }
    switch (a.job) {
      case 'banker':
        // 氷室銀行の番頭：預かり手と借り手の記録がないので利子は払わない（docs/human-emergence-causal-repair-spec-2026-12-14.md）
        noteCausal(state, 'stock:利子なし（貸した記録なし）');
        break;
      case 'innkeeper': {
        // 酒場亭主：自分の蓄えの保存食を、亭主を見て一皿を欲しがって来た人に、疲れている順に振る舞う
        const came = receiversOf(state, a, 'innkeeper').sort((x, y) => x.energy - y.energy || x.id - y.id);
        let meals = Math.min(preservedFoodTotal(a.larder), perMacro(a.workCapacity * 3));
        const preservedBefore = preservedFoodTotal(a.larder);
        let served = 0;
        for (const o of came) {
          if (meals < 0.25) {
            note(state, '受けなかった:亭主の振る舞える保存食が尽きた:innkeeper');
            continue;
          }
          o.energy = Math.min(100, o.energy + 12);
          o.noise = Math.max(0, o.noise - 6);
          meals -= 0.25;
          takeFood(a.larder, 0.25, 'preserved');
          served++;
          noteReceived(state, a, o, 'innkeeper');
        }
        noteCausal(state, served > 0 ? 'work:酒場で振る舞った' : 'work:酒場に客なし');
        noteTertiary(state, a, served, preservedBefore - preservedFoodTotal(a.larder));
        break;
      }
      case 'storyteller': {
        // 語り部・楽師：語りを聞き取れて（知覚して）、晴らしたい濁りのある人の濁りを晴らす
        const listeners = receiversOf(state, a, 'storyteller');
        for (const o of listeners) {
          o.noise = Math.max(0, o.noise - perMacro(a.workCapacity * 1.5));
          noteReceived(state, a, o, 'storyteller');
        }
        noteCausal(state, listeners.length > 0 ? 'work:語りを聞かせた' : 'work:語りに聞き手なし');
        noteTertiary(state, a, listeners.length, 0);
        break;
      }
      case 'mercenary': {
        // 傭兵・衛兵：見張りの姿を知覚した反逆者が鎮まる（一巡りで3人まで）
        let patrols = MERCENARY_PATROLS;
        let calmed = 0;
        for (const o of receiversOf(state, a, 'mercenary')) {
          if (patrols <= 0) {
            note(state, '受けなかった:見張りの一巡りの人数（3人）を超えた:mercenary');
            continue;
          }
          o.rebellion = Math.max(0, o.rebellion - perMacro(8));
          patrols--;
          calmed++;
          noteReceived(state, a, o, 'mercenary');
        }
        noteTertiary(state, a, calmed, 0);
        break;
      }
    }
  }
}

/** 測定のみ：三次産業の効果を配った件数・受け手数・相手なし・保存食の消費（働かずに配った件数は workedTicks を見て数える） */
function noteTertiary(state: SimulationWorldState, a: WorldAgent, receivers: number, preservedUsed: number): void {
  if (receivers > 0) {
    noteCausal(state, `tert:効果を配った:${a.job}`);
    noteCausal(state, `tert:受け手:${a.job}`, receivers);
    if (a.workedTicks === 0) noteCausal(state, `nocontact:三次産業の効果を働かずに配った:${a.job}`);
  } else {
    noteCausal(state, `tert:相手なし:${a.job}`);
  }
  if (preservedUsed > 0) noteCausal(state, `tert:保存食の消費:${a.job}`, preservedUsed);
}
