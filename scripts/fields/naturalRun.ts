/**
 * 自然走行（刻み1）の日ごとの生の数字。使い方：tsx scripts/fields/naturalRun.ts [シード=1000] [日数=5]
 * 足した場のない版（変更前）でも動く：ない数字は - になる。合否は出さない
 */
import { countOf, fingerprint, newEngine } from '../timescale/lib';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const days = Number(process.argv[3] ?? 5);
const engine = newEngine(seed);
const s = engine.getState();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sp = s.space as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const nec = s.necessities as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const enc = s.threatEncounters as any;
let ids = new Map(s.agents.map((a) => [a.id, a.species as string]));
const pairs = new Set<string>();
const formed: Record<string, number> = {};
let errors = 0;
const f = (v: number | undefined, d = 1): string => (v === undefined ? '-' : v.toFixed(d));
const three = (r: Record<string, number> | undefined, d = 0): string => (r ? `${f(r.highlander, d)}/${f(r.abyssal, d)}/${f(r.human, d)}` : '-');
console.log(`シード ${seed} ${days}日（刻み1）  3つ並ぶ数は 山／海／人間、累計は始めから`);
for (let day = 1; day <= days; day++) {
  const deaths: Record<string, number> = { highlander: 0, abyssal: 0, human: 0 };
  let born = 0;
  let mist = 0;
  let mistN = 0;
  let level = 0;
  const t0 = performance.now();
  for (let t = 0; t < 86400; t++) {
    const beat = s.tick;
    try {
      engine.step(1);
    } catch (e) {
      errors++;
      if (errors <= 3) console.log(e instanceof Error ? e.stack : String(e));
      if (errors > 20) break;
    }
    if (s.tick === beat) continue;
    const now = new Map(s.agents.map((a) => [a.id, a.species as string]));
    for (const [id, k] of ids) if (!now.has(id)) deaths[k]++;
    for (const id of now.keys()) if (!ids.has(id)) born++;
    ids = now;
    for (const a of s.agents) {
      if (a.species === 'highlander') {
        mist += a.spatial.mist;
        mistN++;
      }
      if (a.partnerId === null || a.partnerId < a.id) continue;
      const o = s.agents.find((x) => x.id === a.partnerId);
      const k = `${a.id}-${a.partnerId}`;
      if (!o || pairs.has(k)) continue;
      pairs.add(k);
      const kind = [a.species, o.species].sort().join('×');
      formed[kind] = (formed[kind] ?? 0) + 1;
    }
    level++;
  }
  const sec = (performance.now() - t0) / 1000;
  const mean = (k: 'energy' | 'satiety', q: string): number => {
    const l = s.agents.filter((a) => a.species === q);
    return l.reduce((p, a) => p + a[k], 0) / Math.max(1, l.length);
  };
  const c = countOf(s);
  const g = sp.vegetation;
  const st = sp.stores?.stats;
  console.log(`${day}日目 人口 ${three(c)} 現れた ${born} 死亡 ${three(deaths)} 体力 ${f(mean('energy', 'highlander'))}/${f(mean('energy', 'abyssal'))} 食料値 ${f(mean('satiety', 'highlander'))}/${f(mean('satiety', 'abyssal'))} 山の民の足元の霧 ${f(mist / Math.max(1, mistN), 3)} 拍 ${level} ${sec.toFixed(0)}秒 ${fingerprint(s)}`);
  console.log(`  累計 結ばれた組 ${JSON.stringify(formed)} 拠点 ${s.family.basesBuilt} 出生 ${s.family.births} 傷 ${three(enc.hitsOn)} 和らげた傷 ${three(enc.shielded, 1)} 致命打 ${three(enc.fatal)} 死因 ${JSON.stringify(s.medicalStats.deathsByCause)}`);
  console.log(`  累計 脅威 現れた ${s.threatStats.appeared} 種類 ${JSON.stringify(Object.fromEntries(Object.entries(s.threatStats.byKind).map(([k, v]) => [k, v?.appeared])))} いま ${s.threats.length}`);
  console.log(`  累計 曝露の削れ ${three(nec.exposureDamage, 0)} 嵐の拍 ${three(nec.stormBeats)} 嵐の削れ ${three(nec.stormDamage, 0)} 踏んだ升 ${g?.treads ?? '-'} 植生で戻った体力 ${three(g?.restored, 0)} 塞がれたTick ${sp.stats.blockedMoves ?? '-'} 伝い歩き ${sp.stats.detoursBegun ?? '-'}`);
  console.log(`  累計 蓄え できた ${st?.made ?? '-'} 荷 ${three(st?.hauls)} 置いた回数 ${three(st?.puts)} 量 ${three(st?.put, 2)} 取った回数 ${three(st?.takes)} 量 ${three(st?.taken, 2)} 傷んだ ${f(st?.rotted, 2)} いま ${sp.stores?.list.length ?? '-'}か所`);
}
console.log(`エラー ${errors}`);
