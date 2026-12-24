/**
 * 亡くなった人の衣の受け渡し（Exposure.passOnClothing）で、衣を受け取れるのは、受け手が亡くなった人から AT_VENUE_M（60m）以内にいる時だけにしたことの構造確認。
 * 実走ではなく、状態を強制して passOnClothing を直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/clothInheritStructureCheck.ts
 * **実走の人間ではない**：シード1000の実走は人間0人なので、Tick5 の状態の山の民4人を借り、種族を一時的に 'human' にして、
 * 亡くなった人 dead（衣1.0・clothingSpecies='human'）・相続人 h1・h2・伴侶 pt の位置・衣・伴侶の関係を強制する。世界を進めず、終わりに全て戻す。
 * heirs の列は [h1, h2] を直接渡す（heirsOf は通らない）。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { passOnClothing } from '../../src/engine/Exposure';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const causal = (k: string): number => Number((meterOf(state).causal as Record<string, number>)[k] ?? 0);
const pool = state.agents.filter((x) => x.species === 'highlander');
if (pool.length < 4) throw new Error(`山の民が4人未満（${pool.length}人。未検証）`);
const [dead, h1, h2, pt] = pool;
const all = [dead, h1, h2, pt];
const allAgents = state.agents;
const save = all.map((x) => ({ x, sp: x.species, px: x.x, py: x.y, cl: x.clothing, cs: x.clothingSpecies, pid: x.partnerId }));
const inh0all = state.necessities.clothingInherited;
const K = 'clothInh:';
const names = [
  'passOnClothing に届いた延べ', 'bare な相続人の判定に届いた延べ', '相続人が在場していた延べ', '相続人が在場していなかった延べ', '不在の相続人を見送った延べ', '不在の人の見送りの後、在場する相続人へ渡せた件数',
  '伴侶の後段に入った延べ', '伴侶の後段に届いた延べ', '伴侶が在場していた延べ', '伴侶が在場していなかった延べ', '相続人へ渡せた件数', '伴侶へ渡せた件数', '不在の人の見送りの後、在場する伴侶へ渡せた件数',
  '受け手がおらず false だった延べ', '不在なのに亡くなった人や受け手の衣・clothingSpecies・clothingInherited が動いた件数',
].map((n) => K + n);
type O = { h1: number; h2: number; pt: number | null; h1Cloth?: number };
const out: string[] = [];
const scenario = (label: string, o: O) => {
  for (const x of all) { x.species = 'human'; x.clothing = 0; x.clothingSpecies = 'human' as any; x.partnerId = null; }
  dead.clothing = 1; dead.clothingSpecies = 'human' as any;
  if (o.h1Cloth) h1.clothing = o.h1Cloth;
  if (o.pt !== null) dead.partnerId = pt.id;
  h1.x = dead.x + o.h1 / sizeM; h1.y = dead.y;
  h2.x = dead.x + o.h2 / sizeM; h2.y = dead.y;
  pt.x = dead.x + (o.pt ?? 0) / sizeM; pt.y = dead.y;
  state.agents = all as any;
  const inh0 = state.necessities.clothingInherited;
  const m0 = names.map(causal);
  const ret = passOnClothing(state, dead, [h1, h2]);
  const m1 = names.map(causal);
  state.agents = allAgents;
  const f = (v: number) => +v.toFixed(2);
  out.push(
    `${label}（亡くなった人から h1=${o.h1}m・h2=${o.h2}m・伴侶=${o.pt === null ? 'なし' : o.pt + 'm'}）:\n` +
    `  戻り値 ${ret} ／ 亡くなった人の衣 1→${f(dead.clothing)} h1の衣 ${f(h1.clothing)} h2の衣 ${f(h2.clothing)} 伴侶の衣 ${f(pt.clothing)} clothingInherited+${state.necessities.clothingInherited - inh0}\n` +
    `  計測 ${names.map((n, i) => (m1[i] - m0[i] ? `${n.slice(K.length)}+${m1[i] - m0[i]}` : '')).filter(Boolean).join('、')}`
  );
};
scenario('相続人 h1 が59m（在場）：既存どおり h1 へ渡る', { h1: 59, h2: 0, pt: null });
scenario('相続人 h1 が61m・h2 が300m・伴侶なし：何も動かず false', { h1: 61, h2: 300, pt: null });
scenario('相続人 h1 が300m（不在）・h2 が在場：次の bare な相続人 h2 へ渡る', { h1: 300, h2: 10, pt: null });
scenario('相続人 h1 が300m・h2 が61m（どちらも不在）・伴侶が在場：伴侶へ渡る', { h1: 300, h2: 61, pt: 10 });
scenario('相続人 h1 が300m・h2 が61m・伴侶も不在300m：何も動かず false', { h1: 300, h2: 61, pt: 300 });
scenario('相続人 h1 が在場だが衣を持っている（bare でない）・h2 が不在・伴侶が在場：従来どおり bare でない人は数えず、伴侶へ', { h1: 0, h2: 300, pt: 0, h1Cloth: 1 });
scenario('相続人 h1・h2 が在場 0m・伴侶も在場：既存の順どおり最初の h1 へ（伴侶には届かない）', { h1: 0, h2: 0, pt: 0 });
save.forEach((v) => { v.x.species = v.sp; v.x.x = v.px; v.x.y = v.py; v.x.clothing = v.cl; v.x.clothingSpecies = v.cs; v.x.partnerId = v.pid; });
state.necessities.clothingInherited = inh0all;
state.agents = allAgents;
console.log(out.join('\n'));
