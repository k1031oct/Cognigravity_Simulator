/**
 * 手動操作の上下（しゃがむ・跳ぶ・潜る・浮く）の確認：src/views/ManualHeight.ts だけを場面ごとに動かす。
 *
 * 使い方: npx tsx scripts/inspection/manualHeightCheck.ts（失敗があれば終了コード 1）
 */
import {
  CROUCH_S,
  EYE_CROUCH_M,
  EYE_STAND_M,
  JUMP_APEX_M,
  ManualHeight,
  SWIM_FAST_MPS,
  SWIM_MPS,
  type HeightEnv,
  type VerticalInput,
} from '../../src/views/ManualHeight';

declare const process: { exit(code: number): never };

let failed = 0;
let passed = 0;
const check = (name: string, ok: boolean, detail = ''): void => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? `（${detail}）` : ''}`);
};
const near = (a: number, b: number, tol = 1e-9): boolean => Math.abs(a - b) <= tol;
const inp = (p: Partial<VerticalInput> = {}): VerticalInput => ({ up: false, down: false, jump: false, fast: false, ...p });
const f4 = (v: number): string => v.toFixed(4);

/** 秒数ぶん進める */
const run = (h: ManualHeight, sec: number, input: VerticalInput, env: HeightEnv, dt = 1 / 60, each?: () => void): void => {
  for (let i = 0; i < Math.round(sec / dt); i++) {
    h.step(dt, input, env);
    each?.();
  }
};
const eyeY = (h: ManualHeight): number => h.pose().z + h.pose().eyeM;
const standing = (env: HeightEnv): ManualHeight => {
  const h = new ManualHeight();
  h.follow(env);
  return h;
};

const LAND: HeightEnv = { ground: 12, base: 12 };
const SEA = 3;
/** 深い海（水深 10 m。人は海面の 0.6 m 下に浮く） */
const DEEP: HeightEnv = { ground: SEA - 10, base: SEA - 0.6 };

check('立った目の高さは 1.6 m', near(standing(LAND).pose().eyeM, 1.6) && EYE_STAND_M === 1.6 && near(standing(LAND).pose().z, 12));
check('深い海では水面に浮き、目は海面の上', near(standing(DEEP).pose().z, DEEP.base) && eyeY(standing(DEEP)) > SEA);

for (const [label, dt] of [['1/144', 1 / 144], ['1/60', 1 / 60], ['1/30', 1 / 30], ['0.1', 0.1]] as const) {
  const h = standing(LAND);
  h.step(dt, inp({ jump: true }), LAND);
  let top = h.pose().z - LAND.base;
  let t = dt;
  let low = top;
  while (h.airborne && t < 3) {
    h.step(dt, inp(), LAND);
    t += dt;
    top = Math.max(top, h.pose().z - LAND.base);
    low = Math.min(low, h.pose().z - LAND.base);
  }
  // 刻みの分だけ頂点を取りこぼす量は g·(dt/2)²/2 まで
  const miss = (9.81 * (dt / 2) ** 2) / 2;
  check(`跳ぶ dt=${label}：頂点 ≈ ${JUMP_APEX_M} m`, top <= JUMP_APEX_M + 1e-9 && top >= JUMP_APEX_M - miss - 1e-9, `頂点 ${f4(top)} m・滞空 ${f4(t)} 秒`);
  check(`跳ぶ dt=${label}：地面へ戻り、下へ抜けない`, !h.airborne && near(h.pose().z, LAND.base) && low >= -1e-9 && !h.busy);
}

{
  const h = standing(LAND);
  h.step(1 / 60, inp({ up: true, jump: true }), LAND);
  run(h, 0.3, inp(), LAND);
  const solo = standing(LAND);
  solo.step(1 / 60, inp({ jump: true }), LAND);
  run(solo, 0.3, inp(), LAND);
  h.step(1 / 60, inp({ up: true, jump: true }), LAND);
  solo.step(1 / 60, inp(), LAND);
  check('空中でもう一度押しても跳び直さない', near(h.pose().z, solo.pose().z), `${f4(h.pose().z)} と ${f4(solo.pose().z)}`);
}

{
  const h = standing(LAND);
  h.step(1 / 60, inp({ jump: true }), LAND);
  check('1 コマより短い押下（跳ぶの覚えだけ）で跳ぶ', h.airborne && h.pose().z > LAND.base && h.busy);
}

{
  const h = standing(LAND);
  run(h, CROUCH_S / 2, inp({ down: true }), LAND, CROUCH_S / 20);
  check('しゃがみの途中（0.1 秒で半分）', near(h.crouch, 0.5, 1e-6), `crouch ${f4(h.crouch)}`);
  run(h, CROUCH_S, inp({ down: true }), LAND);
  check('しゃがむと目は 1.0 m', near(h.pose().eyeM, EYE_CROUCH_M) && near(h.pose().z, LAND.base), `eye ${f4(h.pose().eyeM)}`);
  h.step(1 / 60, inp(), LAND);
  check('離した直後は立つ途中（busy）', h.busy && h.pose().eyeM > EYE_CROUCH_M && h.pose().eyeM < EYE_STAND_M);
  run(h, CROUCH_S, inp(), LAND);
  check('立つと目は 1.6 m', near(h.pose().eyeM, EYE_STAND_M) && !h.busy);
}

{
  const h = standing(LAND);
  h.step(1 / 60, inp({ jump: true }), LAND);
  run(h, 0.3, inp({ down: true }), LAND);
  check('空中のしゃがみは目だけ下がる', h.airborne && near(h.pose().eyeM, EYE_CROUCH_M) && h.pose().z > LAND.base);
}

{
  const h = standing(DEEP);
  run(h, 1, inp({ down: true }), DEEP);
  check('潜る：1 秒で 1.2 m', near(DEEP.base - h.pose().z, SWIM_MPS, 1e-6), `${f4(DEEP.base - h.pose().z)} m`);
  check('潜る：目が海面より下', eyeY(h) < SEA && h.submerged, `目 ${f4(eyeY(h))}・海面 ${SEA}`);
  const z = h.pose().z;
  run(h, 2, inp(), DEEP);
  check('入力がなければ深さを保つ', near(h.pose().z, z) && h.submerged && !h.busy);
  run(h, 1, inp({ down: true, up: true, jump: true }), DEEP);
  check('水中で上と下を同時に押すと動かない', near(h.pose().z, z) && !h.airborne && near(h.crouch, 0));
  run(h, 1, inp({ jump: true }), DEEP);
  check('水中の跳ぶの覚えは無視する', near(h.pose().z, z) && !h.airborne);
  const before = h.pose().z;
  run(h, 0.5, inp({ down: true, fast: true }), DEEP);
  check('高速で潜る：0.5 秒で 2 m', near(before - h.pose().z, SWIM_FAST_MPS * 0.5, 1e-6), `${f4(before - h.pose().z)} m`);
  run(h, 10, inp({ down: true }), DEEP);
  check('底で止まる', near(h.pose().z, DEEP.ground), `z ${f4(h.pose().z)}・底 ${DEEP.ground}`);
  check('底でさらに下を押すとしゃがむ', near(h.pose().eyeM, EYE_CROUCH_M));
  run(h, 1, inp(), DEEP);
  check('水中では離してもしゃがみのまま（視点が動かない）', near(h.pose().eyeM, EYE_CROUCH_M) && near(h.pose().z, DEEP.ground) && !h.busy);
  run(h, CROUCH_S / 2, inp({ up: true }), DEEP, CROUCH_S / 20);
  check('上はまず立つ', near(h.pose().z, DEEP.ground) && h.crouch < 1 && h.crouch > 0);
  let over = -Infinity;
  run(h, 20, inp({ up: true, jump: true }), DEEP, 1 / 60, () => (over = Math.max(over, h.pose().z - DEEP.base)));
  check('浮くと水面へ戻り、水面より上へは出ない', near(h.pose().z, DEEP.base) && over <= 1e-9 && !h.submerged && !h.airborne, `最大の超え ${over.toExponential(1)} m`);
}

{
  // 水から陸へ（潜ったまま）：浅くなる升を通って陸へ
  const h = standing(DEEP);
  run(h, 4, inp({ down: true }), DEEP);
  const shallow: HeightEnv = { ground: SEA - 2, base: SEA - 0.6 };
  h.follow(shallow);
  check('潜ったまま浅い所へ：底より下へは行かない', h.pose().z >= shallow.ground - 1e-9 && h.submerged, `z ${f4(h.pose().z)}`);
  h.follow(LAND);
  check('水から陸へ：地面に立つ', near(h.pose().z, LAND.ground) && !h.submerged && !h.airborne);
}

{
  // 水中でしゃがんだまま陸へ：立ち上がる
  const h = standing(DEEP);
  run(h, 12, inp({ down: true }), DEEP);
  h.follow(LAND);
  check('しゃがんだまま陸へ：立つ必要がある', h.busy);
  run(h, CROUCH_S, inp(), LAND);
  check('陸で入力がなければ立つ', near(h.pose().eyeM, EYE_STAND_M) && !h.busy);
}

{
  const h = standing(LAND);
  h.step(1 / 60, inp(), DEEP);
  check('陸から水へ：水面に浮く', near(h.pose().z, DEEP.base) && !h.submerged && !h.airborne);
  const j = standing(LAND);
  j.step(1 / 60, inp({ jump: true }), LAND);
  let under = Infinity;
  run(j, 3, inp(), DEEP, 1 / 60, () => (under = Math.min(under, j.pose().z - DEEP.base)));
  check('跳んで水へ：水面に降りる', !j.airborne && near(j.pose().z, DEEP.base) && under >= -1e-9);
  const g = standing(DEEP);
  run(g, 1, inp(), DEEP);
  g.step(1 / 60, inp({ jump: true }), DEEP);
  check('水面からは跳び出さない', !g.airborne && near(g.pose().z, DEEP.base));
}

{
  const h = standing(DEEP);
  const high: HeightEnv = { ground: DEEP.ground, base: DEEP.base + 1.5 };
  h.follow(high);
  check('浮いている時は潮が満ちれば上がる', near(h.pose().z, high.base));
  const low: HeightEnv = { ground: DEEP.ground, base: DEEP.base - 1.5 };
  h.follow(low);
  check('浮いている時は潮が引けば下がる', near(h.pose().z, low.base));
  const d = standing(DEEP);
  run(d, 1, inp({ down: true }), DEEP);
  const z = d.pose().z;
  d.follow(high);
  check('潜っている時は潮が満ちても深さ（高さ）を保つ', near(d.pose().z, z) && d.submerged);
  d.follow({ ground: DEEP.ground, base: z - 1 });
  check('潜っている時に海面が下回れば水面に浮く', near(d.pose().z, z - 1) && !d.submerged);
}

{
  const h = standing(DEEP);
  run(h, 12, inp({ down: true }), DEEP);
  h.reset();
  h.follow(DEEP);
  check('reset の後は立った高さで水面', near(h.pose().z, DEEP.base) && near(h.pose().eyeM, EYE_STAND_M) && !h.submerged);
}

console.log(`${passed} PASS / ${failed} FAIL`);
process.exit(failed === 0 ? 0 : 1);
