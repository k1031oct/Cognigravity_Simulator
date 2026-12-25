/**
 * 自然走行：候補 plan で本体を stepBeat で走らせる。TREE に元のリポジトリを指すと口は呼ばれず、指紋の基準になる
 * 使い方: tsx natural.ts シード 拍 候補 出力先.json
 */
import { writeFileSync } from 'node:fs';
import { loadTree } from './common';

declare const process: { argv: string[] };
const [seed, beats, plan, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4] ?? 'K0', process.argv[5]];

async function main(): Promise<void> {
  const T = await loadTree();
  const G = globalThis as any;
  G.__contactPlan = plan;
  const gate: Record<string, { turns: number; open: number }> = { '海→山': { turns: 0, open: 0 }, '山→海': { turns: 0, open: 0 } };
  const offers: Record<string, number> = {};
  const consents: Record<string, number> = {};
  const lost = { evictions: 0, guess: 0, trustNotDefault: 0 };
  const dirOf = (a: any, o: any): string => `${a.species}→${o.species}`;
  G.__cm = {
    gate: (_s: any, a: any, _o: any, known: boolean) => {
      const d = gate[a.species === 'highlander' ? '山→海' : '海→山'];
      d.turns++;
      if (known) d.open++;
    },
    intent: (s: any, a: any, o: any, r: string, kind: string) => {
      const k = `${kind}:${dirOf(a, o)}`;
      if (r === 'consented') consents[k] = (consents[k] ?? 0) + 1;
      else if (r === 'offered' && a.bondWith.find((x: any) => x.id === o.id)?.offer === s.tick) offers[k] = (offers[k] ?? 0) + 1;
    },
    evict: (_s: any, _h: any, e: any, self: boolean) => {
      lost.evictions++;
      if (self) return;
      if (e.guessW) lost.guess++;
      if (e.trust !== undefined && e.trust !== 0.5) lost.trustNotDefault++;
    },
  };
  const e = T.newEngine(seed);
  const fp: Record<number, string> = {};
  const avg = { contacts: { sum: 0, n: 0, max: 0 }, contactsCross: { sum: 0, n: 0, max: 0 }, bondWith: { sum: 0, n: 0, max: 0 } };
  const add = (m: { sum: number; n: number; max: number }, v: number): void => {
    m.sum += v;
    m.n++;
    if (v > m.max) m.max = v;
  };
  let ms = 0;
  const msAt: Record<number, number> = {};
  for (let i = 1; i <= beats; i++) {
    const t = performance.now();
    T.stepBeat(e);
    ms += performance.now() - t;
    const s = e.getState();
    for (const a of s.agents) {
      add(avg.contacts, a.contacts.length);
      if (a.species !== 'human') add(avg.contactsCross, a.contacts.length);
      add(avg.bondWith, a.bondWith.length);
    }
    if (i % 100 === 0 || i === beats) {
      fp[i] = T.fingerprint(s);
      msAt[i] = Math.round(ms);
      const end = { contacts: { sum: 0, n: 0, max: 0 }, contactsCross: { sum: 0, n: 0, max: 0 }, bondWith: { sum: 0, n: 0, max: 0 }, withGuess: 0, memories: 0 };
      for (const a of s.agents) {
        add(end.contacts, a.contacts.length);
        if (a.species !== 'human') add(end.contactsCross, a.contacts.length);
        add(end.bondWith, a.bondWith.length);
        end.memories += a.contacts.length;
        end.withGuess += a.contacts.filter((c: any) => c.guessW).length;
      }
      const causal = T.meterOf(s).causal as Record<string, number>;
      const pairs = [...T.pairBookOf(s).pairs.values()] as any[];
      const r = {
        seed, beats: i, plan, stepBeatMs: Math.round(ms), stepBeatMsAt: msAt, fingerprint: fp,
        population: T.countOf(s), agents: s.agents.length,
        offers, consents, gate,
        crossPairs: { bonded: pairs.length, conceived: pairs.filter((p) => p.conceived >= 0).length, born: pairs.filter((p) => p.born >= 0).length },
        totalHybridsBorn: s.totalHybridsBorn,
        relationStats: s.relationStats, lost, perBeat: avg, end,
        causal: Object.fromEntries(Object.entries(causal).filter(([k]) => /^(attn:|mate:|ign:|hum:伴侶|hum:懐胎|hum:出生)/.test(k))),
      };
      console.log(JSON.stringify({ 拍: i, 指紋: fp[i], 人数: s.agents.length, 秒: +(ms / 1000).toFixed(1) }));
      writeFileSync(out, JSON.stringify(r));
    }
  }
}
main();
