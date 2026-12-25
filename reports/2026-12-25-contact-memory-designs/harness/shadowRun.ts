/**
 * 影の比較と検算。本体を plan（既定 K0）で走らせ、全候補の影の器を並べる。本体と同じ候補の影は、門の番ごと・拍の終わりごとに本体と突き合わせる
 * 使い方: tsx shadowRun.ts シード 拍 本体の候補 出力先.json
 */
import { writeFileSync } from 'node:fs';
import { loadTree } from './common';
import { Shadow } from './shadow';

declare const process: { argv: string[] };
const [seed, beats, plan, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4] ?? 'K0', process.argv[5]];
const PLANS = ['K0', 'K1', 'K2', 'K3', 'K4', 'K4p', 'K5', 'K6', 'C12', 'C16', 'C24'];

async function main(): Promise<void> {
  const T = await loadTree();
  const G = globalThis as any;
  G.__contactPlan = plan;
  const shadows = PLANS.map((p) => new Shadow(p));
  const twin = shadows.find((s) => s.plan === plan)!;
  const check = { gateTurns: 0, gateMismatch: 0, gateOpenMain: 0, agentBeats: 0, entries: 0, containerMismatch: 0, pendEntries: 0, pendMismatch: 0, bondEntries: 0, bondMismatch: 0, firstMismatch: null as unknown };
  const mismatch = (x: unknown): void => void (check.firstMismatch ??= x);
  G.__cm = {
    seen: (s: any, a: any, o: any) => shadows.forEach((x) => x.seen(s.tick, a, o)),
    write: (s: any, l: any, id: number, add: number) => shadows.forEach((x) => x.write(s, l, id, add)),
    prune: (s: any) => shadows.forEach((x) => x.prune(s)),
    bondAdd: (s: any, a: any, o: any, gain: number) => shadows.forEach((x) => x.bondAdd(s.tick, a, o, gain)),
    mated: (_s: any, a: any, b: any) => shadows.forEach((x) => x.mated(a, b)),
    gate: (s: any, a: any, o: any, known: boolean, p: { gain: number; near: number; threshold: number }) => {
      let crowd = 0;
      for (const x of s.agents) if (x !== a && Math.hypot(x.x - a.x, x.y - a.y) < p.near && T.perceivesPerson(s, a, x)) crowd++;
      check.gateTurns++;
      if (known) check.gateOpenMain++;
      for (const x of shadows) {
        const k = x.gate(s.tick, a, o, crowd, p.gain, p.threshold);
        if (x === twin && k !== known) {
          check.gateMismatch++;
          mismatch({ kind: 'gate', tick: s.tick, a: a.id, o: o.id, main: known, shadow: k });
        }
      }
    },
  };
  const e = T.newEngine(seed);
  const fp: Record<number, string> = {};
  const t0 = performance.now();
  const same = (x: unknown[], y: unknown[]): boolean => JSON.stringify(x) === JSON.stringify(y);
  for (let i = 1; i <= beats; i++) {
    T.stepBeat(e);
    const s = e.getState();
    for (const x of shadows) x.endBeat(s);
    for (const a of s.agents) {
      const h = twin.of(a);
      check.agentBeats++;
      check.entries += a.contacts.length;
      check.pendEntries += a.seenPending.length;
      check.bondEntries += a.bondWith.length;
      if (!same(a.contacts.map((c: any) => [c.fromId, c.strength, c.refreshed]), h.list.map((c) => [c.id, c.strength, c.refreshed]))) {
        check.containerMismatch++;
        mismatch({ kind: 'container', tick: s.tick, a: a.id });
      }
      if (!same(a.seenPending.map((c: any) => [c.fromId, c.strength, c.refreshed]), h.pend.map((c) => [c.id, c.strength, c.refreshed]))) {
        check.pendMismatch++;
        mismatch({ kind: 'pending', tick: s.tick, a: a.id });
      }
      if (!same(a.bondWith.map((c: any) => [c.id, c.v, c.t]), h.bond.map((c) => [c.id, c.v, c.t]))) {
        check.bondMismatch++;
        mismatch({ kind: 'bond', tick: s.tick, a: a.id });
      }
    }
    if (i % 100 === 0 || i === beats) {
      fp[i] = T.fingerprint(s);
      const sec = +((performance.now() - t0) / 1000).toFixed(1);
      console.log(JSON.stringify({ 拍: i, 指紋: fp[i], 人数: s.agents.length, 門の番: check.gateTurns, 不一致: [check.gateMismatch, check.containerMismatch, check.pendMismatch, check.bondMismatch], 秒: sec }));
      writeFileSync(out, JSON.stringify({ seed, beats: i, mainPlan: plan, seconds: sec, fingerprint: fp, check, shadows: Object.fromEntries(shadows.map((x) => [x.plan, x.summary()])) }));
    }
  }
}
main();
