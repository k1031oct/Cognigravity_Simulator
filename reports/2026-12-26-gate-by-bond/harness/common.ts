/** 木（写し、または元のリポジトリ）の読み込みと、共通の引数。環境変数 TREE で走らせる木を選ぶ */
declare const process: { env: Record<string, string | undefined> };
export const TREE = process.env.TREE ?? '/tmp/contact-memory-tree';
export async function loadTree() {
  const [lib, clock, sense, ign, meter] = await Promise.all(
    ['scripts/timescale/lib', 'scripts/timescale/clock', 'src/engine/InterpreterSense', 'src/engine/IgnitionFunnel', 'src/engine/EmergenceMeter'].map((p) => import(`${TREE}/${p}.ts`))
  );
  return { newEngine: lib.newEngine, fingerprint: lib.fingerprint, countOf: lib.countOf, stepBeat: clock.stepBeat, perceivesPerson: sense.perceivesPerson, pairBookOf: ign.pairBookOf, meterOf: meter.meterOf };
}
