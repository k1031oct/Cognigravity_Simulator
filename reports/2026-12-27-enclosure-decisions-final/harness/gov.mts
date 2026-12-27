/** 統治の区間を1シードだけ走らせる（シードごとに分けて同時に流すため。判定と対照は元のまま）。引数：木の根 シード */
const g = await import(`${process.argv[2]}/scripts/governmentChainVerification.ts`);
if (!g.SEEDS.includes(+process.argv[3])) throw new Error('元のシードにない');
g.SEEDS.splice(0, g.SEEDS.length, +process.argv[3]);
console.log('失敗の一覧', JSON.stringify(g.runGovernmentChainVerification()));
