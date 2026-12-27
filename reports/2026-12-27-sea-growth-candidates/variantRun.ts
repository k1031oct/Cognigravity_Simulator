/** 確認走行：候補を1つ選んで shareTrace.ts を動かす。使い方: npx tsx variantRun.ts '<候補のJSON>' <シード> <拍数> <出力CSV>
 *  shareTrace の影の世界（S0/S1/S2・s0_maxdiff）は元の増え方の式のままなので、候補を入れた走行では読まない */
declare const process: { argv: string[] };
(globalThis as any).__seaVar = JSON.parse(process.argv[2]);
process.argv.splice(2, 1);
await import('../2026-12-27-band56-food-share/shareTrace');
export {};
