/**
 * 記録するだけの走行：門の番・蓄積の書き込み（本体の bondWith の前後）・申し出/同意・成立を、起きた順に1行ずつ書く。
 * 口は世界を読むだけで、書かず、乱数も引かない。
 * 使い方: TREE=口のある写し tsx log.ts シード 拍 本体の候補(K0|K4) 出力名（拡張子なし）
 *   HEAD の写しは候補の切り替えを持たないので、候補は K4（現行の門）を書く
 * 出力: 出力名.jsonl.gz（行）と 出力名.json（指紋・記憶ハッシュ・押し出しの総数）
 * 行の形（すべて配列。先頭が種類、次が Tick＝拍）
 *   g 門の番      t,a,o,向き(0 海→山／1 山→海),接触の記憶にある,本体が開いた,gain,本人の推量あり,閾値,相手が本人を見える(op)
 *   a 蓄積の書き込み t,a,o,種類(0 異種／1 人間),gain,前の件数,前に o の記録,後に o の記録,追い出した id,その今の値,その offer,その offerSeen,追い出した相手が生存,相手が a の記録を持つ,op
 *   i 申し出/同意  t,a,o,種類,結果(none|offered|consented)
 *   m 成立         t,a,b
 *   s 100拍ごとの状態 t,[[id,種族,伴侶id,[[相手,v,t,offer,offerSeen]]]]
 */
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

declare const process: { argv: string[]; env: Record<string, string | undefined> };
const TREE = process.env.TREE!;
const [seed, beats, plan, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4], process.argv[5]];
const BOND_FADE = 1000;
const CROSS = '意識直後の異種';

async function main(): Promise<void> {
  const [lib, clock, sense, channels, meter, ext] = await Promise.all(
    [`${TREE}/scripts/timescale/lib.ts`, `${TREE}/scripts/timescale/clock.ts`, `${TREE}/src/engine/InterpreterSense.ts`, `${TREE}/src/data/informationChannels.ts`, `${TREE}/src/engine/EmergenceMeter.ts`, '../../2026-12-26-gate-by-bond/harness/ext.ts'].map((p) => import(p))
  );
  const G = globalThis as any;
  G.__contactPlan = plan;
  const lines: string[] = [];
  const put = (x: unknown[]): void => void lines.push(JSON.stringify(x));
  /** other が self の表れを知覚できるか（MateConsent.expressOffer と同じ条件） */
  const op = (s: any, self: any, other: any): number => (Math.hypot(self.x - other.x, self.y - other.y) <= channels.infoDistance(s.scale, 'deedSee') && sense.perceivesPerson(s, other, self) ? 1 : 0);
  const liveV = (tick: number, e: any): number => e.v * Math.exp(-(tick - e.t) / BOND_FADE);
  const dirOf = (a: any): number => (a.species === 'highlander' ? 1 : 0);
  let pre: { n: number; had: boolean; list: any[]; gain: number; op: number } | null = null;
  G.__cm = {
    gate: (s: any, a: any, o: any, known: boolean, pr: { gain: number; threshold: number; myGuess: boolean }) =>
      put(['g', s.tick, a.id, o.id, dirOf(a), a.contacts.some((c: any) => c.fromId === o.id) ? 1 : 0, known ? 1 : 0, pr.gain, pr.myGuess ? 1 : 0, pr.threshold, op(s, a, o)]),
    addPre: (s: any, a: any, o: any, gain: number) => {
      pre = { n: a.bondWith.length, had: a.bondWith.some((b: any) => b.id === o.id), list: a.bondWith.slice(), gain, op: op(s, a, o) };
    },
    addPost: (s: any, a: any, o: any) => {
      const p = pre!;
      pre = null;
      const has = a.bondWith.some((b: any) => b.id === o.id);
      // 追い出した記録：前にあって後にない記録。なければ、件数が増えていないのに o がない（入れたばかりの o 自身）
      let ev: any = p.list.find((x) => !a.bondWith.includes(x)) ?? null;
      let evId: number | null = ev ? ev.id : null;
      let evV: number | null = ev ? liveV(s.tick, ev) : null;
      if (!ev && !p.had && !has) {
        evId = o.id;
        evV = Math.max(0, p.gain);
      }
      let alive = 0;
      let holds = 0;
      if (evId !== null) {
        const v = s.agents.find((x: any) => x.id === evId);
        alive = v ? 1 : 0;
        holds = v && v.bondWith.some((b: any) => b.id === a.id) ? 1 : 0;
      }
      put(['a', s.tick, a.id, o.id, a.species === 'human' && o.species === 'human' ? 1 : 0, p.gain, p.n, p.had ? 1 : 0, has ? 1 : 0, evId, evV, ev?.offer ?? null, ev?.offerSeen ?? null, alive, holds, p.op]);
    },
    intent: (s: any, a: any, o: any, r: string, kind: string) => put(['i', s.tick, a.id, o.id, kind === CROSS ? 0 : 1, r]),
    mated: (s: any, a: any, b: any) => put(['m', s.tick, a.id, b.id]),
  };

  const e = lib.newEngine(seed);
  const fp: Record<number, string> = {};
  const extH: Record<number, string> = {};
  const t0 = performance.now();
  for (let i = 1; i <= beats; i++) {
    clock.stepBeat(e);
    if (i % 100 === 0 || i === beats) {
      const s = e.getState();
      fp[i] = lib.fingerprint(s);
      extH[i] = ext.extHash(s);
      put(['s', s.tick, s.agents.map((a: any) => [a.id, a.species, a.partnerId, a.bondWith.map((b: any) => [b.id, b.v, b.t, b.offer ?? null, b.offerSeen ?? null])])]);
      const sec = +((performance.now() - t0) / 1000).toFixed(1);
      const pushed = (meter.meterOf(s).causal as Record<string, number>)['mate:蓄積の押し出し'] ?? 0;
      writeFileSync(out + '.jsonl.gz', gzipSync(lines.join('\n') + '\n'));
      writeFileSync(out + '.json', JSON.stringify({ seed, beats: i, plan, seconds: sec, pushed, fingerprint: fp, ext: extH }));
      console.log(JSON.stringify({ 拍: i, tick: s.tick, 指紋: fp[i], 人数: s.agents.length, 行: lines.length, 押し出し: pushed, 秒: sec }));
    }
  }
}
main();
