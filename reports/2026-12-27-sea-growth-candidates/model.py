# -*- coding: utf-8 -*-
"""帯5・帯6の海の食料の仮想モデル（本物のシミュレータは走らせない）。
使い方: python3 -I model.py   → 同じフォルダに results.csv / results.md を書く。乱数は使わない。

写したもの（src は読むだけ）:
  growEcosystem（15%線・線の下で半分・50%/1%の再定着・栄養塩倍率と吸い上げ・入れ替わりの死骸）
  stepDecomposition（帯5→帯6の沈降10%、分解者の充足率、栄養塩の流亡2%）
  harvestProduct（引き＝B×好み×パッチの行きやすさ×帯の近さ、効率 min(1,密度/0.5)）、eatFrom（15%床、残量に比例）
  湧きの式（海の比0.55以上、f=5.5、foodScale、上限なし。config の maxPopulation=180×5.5=990 はログを出すだけ）
仮定（src と違う所）:
  - 1歩=2拍。食事の呼び出しは歩ごとにまとめる。1回ずつの小さい呼び出しは15%線のすぐ下で止まるので、
    人の採取の床は 0.10K ではなく 0.1495K にする（まとめた呼び出しで10%まで削れる偽の行き過ぎを避ける）
  - 人は 12(順番)×5(食料値のずれ)の群。人口は実数。捕食者は記録の want（13,000拍より後は上限の頭数分）
  - 栄養塩への外からの補給（排泄・死骸などの未モデル分）は帯ごとの定数 extra。記録に合わせて決める
"""
import csv, math, os, time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REC_SHARE = os.path.join(HERE, '..', '2026-12-27-band56-food-share', 'share_0bf_1598.csv')
REC_LONG = os.path.join(HERE, '..', '2026-12-26-food-balance-long', 'run1.csv')

# ───── 定数 ─────
NAMES = ['lantern_kelp', 'salt_coral', 'mirror_sardine', 'glow_minnow', 'shellback_turtle', 'migratory_shoal']  # src の順
RR = np.array([.08, .02, .05, .07, .01, .04])
KK = np.array([56., 40, 88, 48, 40, 80])
BAND = np.array([5, 5, 5, 5, 5, 6])
FOOD = [0, 2, 3, 4, 5]                      # 生食料の5種
FR, FK = RR[FOOD], KK[FOOD]
PREF = np.array([1., 2, 1, 8, 1.5])
NP = 22
ACC = np.ones(NP); ACC[:4] = [.6, 1.4, 1.4, .6]
WEIGHT = PREF[:, None] * ACC[None, :] * np.array([.9, .9, .9, .9, .3])[:, None]
B5 = slice(0, 4); B6 = slice(4, 5)          # 食料配列内の帯
CAP5, CAP6 = FK[:4].sum() * NP, FK[4] * NP
KF = np.broadcast_to(FK[:, None], (5, NP))
EEL = np.array([0, 1, 1, 0, 0], bool)       # sardine, minnow
SHARK = np.array([0, 1, 1, 0, 1], bool)     # minnow, shoal, sardine
F_POP = 5.5
DT = 2                                      # 拍/歩
NGROUP = 12                                 # 24拍の食事の番
OFFS = np.array([-4., -1, 2, 5, 8])
HFLOOR = 0.1495
NEED0 = 1.5 * 240 / 250                     # 1人1日の食べる量（記録の1.5/250拍から）

# ───── 暦と潮（computeEnvClocks） ─────
def tide_level(beat):
    sec = beat * 360.0
    moon = (sec / 86400 / 29.53 + 0.25) % 1
    amp = 0.4 + 0.6 * abs(math.cos(moon * 2 * math.pi))
    rhythm = (sec % 86400) / 86400
    return 0.5 - 0.5 * amp * math.cos(rhythm * 2 * 2 * math.pi)

# ───── 記録 ─────
def load(path):
    with open(path) as f:
        return [{k: (v if k == 'state_hash' else float(v or 0)) for k, v in r.items()} for r in csv.DictReader(f)]
SH = load(REC_SHARE)
LG = load(REC_LONG)
FOODN = [NAMES[i] for i in FOOD]

def ticks_in(a, b):
    return int(b // 60 - a // 60)

# 捕食者の want（MacroTick 1回分）
WANT = {}
for prev, r in zip(SH, SH[1:]):
    n = ticks_in(prev['beat'], r['beat'])
    WANT[int(r['beat'])] = (r['want_salt_eel'] / n, r['want_scissor_shark'] / n)
def want_at(beat):
    if beat > 13000:
        return 6.6, 8.8
    return WANT[int(math.ceil(beat / 250) * 250)]

# 帯6の努力の割合（分け方 i）：取れた量を効率（帯の密度/0.5）で割って努力に直す。6000拍より後は1000〜6000の平均
def s6_profile():
    out = {}
    for prev, r in zip(SH, SH[1:]):
        y5 = min(1, (prev['bio_b5'] + r['bio_b5']) / 2 / CAP5 / .5)
        y6 = min(1, (prev['bio_b6'] + r['bio_b6']) / 2 / CAP6 / .5)
        a5 = r['take_abyssal_b5'] / y5; a6 = r['take_abyssal_b6'] / y6
        out[int(r['beat'])] = a6 / (a5 + a6)
    late = np.mean([v for k, v in out.items() if 1000 < k <= 6000])
    return {k: (v if k <= 6000 else late) for k, v in out.items()}, late
S6, S6_LATE = s6_profile()
def s6_at(beat):
    return S6.get(int(math.ceil(beat / 250) * 250), S6_LATE)

# 飢えでない死（濁り）の率：記録の1人あたり。13,000拍より後は0
NONFAM = {}
for prev, r in zip(LG, LG[1:]):
    if r['beat'] <= 13000:
        NONFAM[int(r['beat'])] = max(0, r['death_dakuri_cum'] - prev['death_dakuri_cum']) / max(1, prev['pop_abyssal']) / 250
def nonfam_at(beat):
    return NONFAM.get(int(math.ceil(beat / 250) * 250), 0.0)

# ───── 飢えの死亡率を run1.csv に当てる：h(1000拍)=a*(1-share)^k、share は tau 拍でならした 摂取/必要 ─────
def fit_famine(need):
    rows = [r for r in LG if r['beat'] >= 9000]
    best = None
    for tau in (250, 500, 750, 1000, 1500, 2000):
        for k in (1, 1.5, 2, 3, 4, 5, 6, 8):
            sm, shares = 1.0, []
            for prev, r in zip(rows, rows[1:]):
                sh = min(1, (r['taken_b5_int'] + r['taken_b6_int']) / (prev['pop_abyssal'] * need * 250 / 240))
                sm += (1 - math.exp(-250 / tau)) * (sh - sm)
                shares.append(sm)
            for a in np.arange(0.02, 1.001, 0.01):
                pop, cum, err = rows[0]['pop_abyssal'], rows[0]['death_ue_cum'] + rows[0]['death_kizu_cum'], 0.0
                for r, s in zip(rows[1:], shares):
                    d = pop * min(1, a * (1 - s) ** k * .25)
                    pop -= d; cum += d
                    err += (cum - r['death_ue_cum'] - r['death_kizu_cum']) ** 2 + (pop - r['pop_abyssal']) ** 2
                err = math.sqrt(err / (2 * len(shares)))
                if best is None or err < best[0]:
                    best = (err, float(a), k, tau)
    return best

# ───── 候補 ─────
BASE = dict(half=0.5, thr=0.5, flow=0.01, exch=-1.0, inflow=0.0, form=0, rscale=1.0, amp=0.0, period=87600, phase=0.0,
            tide=0, R=0.15)
def cand(name, **kw):
    d = dict(BASE); d.update(kw); d['name'] = name
    return d
CANDS = [cand('baseline'),
    cand('A1.0', half=1.0), cand('A0.75', half=0.75),
    cand('B1_thr0.3', thr=.3), cand('B1_thr0.2', thr=.2), cand('B1_thr0.15', thr=.15), cand('B2_flow0.03', flow=.03),
    cand('B3_d0.01', exch=.01), cand('B3_d0.05', exch=.05),
    cand('C0.002', inflow=.002), cand('C0.005', inflow=.005), cand('C0.01', inflow=.01), cand('C0.02', inflow=.02),
    cand('D_gompertz', form=1), cand('D2_gomp_samepeak', form=1, rscale=math.e / 4)]
for a in (.3, .6):
    for i in range(4):
        CANDS.append(cand('E1_a%.1f_ph%d' % (a, i * 90), amp=a, phase=i * math.pi / 2))
CANDS += [cand('E2_moon_ph0', amp=.5, period=29.53 * 240, phase=0.0), cand('E2_moon_ph180', amp=.5, period=29.53 * 240, phase=math.pi),
    cand('E3_tide', tide=1),
    cand('F0.25', R=.25), cand('F0.35', R=.35), cand('F0.5', R=.5),
    cand('G_r1.25', rscale=1.25), cand('G_r1.5', rscale=1.5),
    cand('A+C0.005', half=1.0, inflow=.005), cand('A+F0.35', half=1.0, R=.35), cand('D+F0.35', form=1, R=.35),
    cand('D+A', form=1, half=1.0), cand('C0.005+F0.35', inflow=.005, R=.35)]
SANITY = [cand('sanity_%s' % n) for n in ('A0.5', 'B_0.5_0.01', 'C0', 'F0.15', 'G1', 'E_a0')]
SANITY[4]['rscale'] = 1.0
SANITY[5].update(phase=1.3, period=1000)

# ───── 本体：R 本の走行をまとめて進める ─────
def simulate(runs, start, nbeats, calib, famine, init=None, snap_at=None):
    """runs: 辞書（候補の引数＋split 0=記録の帯6割合/1=引きに比例, fixed 0/1, need 倍率, e5, e6）のリスト"""
    R = len(runs); ix = np.arange(R)
    col = lambda k: np.array([r[k] for r in runs], float)
    half, thr, flow, exch, inflow, form, rscale, amp, period, phase, tide, Rr = [col(k) for k in
        ('half', 'thr', 'flow', 'exch', 'inflow', 'form', 'rscale', 'amp', 'period', 'phase', 'tide', 'R')]
    split, fixed, need = col('split'), col('fixed') > 0, col('need') * NEED0
    extra = np.stack([col('e5'), col('e6')])            # (2,R)
    a_h, k_h, tau_h = famine
    if init is None:
        B = np.tile((KK * .8)[None, :, None], (R, 1, NP))
        n = np.full((2, R, NP), 6.0); det = np.full((2, R, NP), 2.0); dec = np.full((2, R, NP), .3)
        S = np.tile((70 + np.tile(OFFS, NGROUP))[None, :], (R, 1))
        pop = np.full(R, 110.0); share_s = np.ones(R)
    else:
        B = np.tile((KK * .1499)[None, :, None], (R, 1, NP))
        n, det, dec = [np.repeat(init[k][:, None, :], R, 1).copy() for k in ('n', 'det', 'dec')]
        S = np.zeros((R, 5 * NGROUP)); pop = np.full(R, 154.0); share_s = np.full(R, .2)
    KF_ = KF[None]
    lock = np.zeros((R, 5, NP), bool)
    nsamp = nbeats // 250 + 1
    out = {k: np.zeros((nsamp, R)) for k in ('b5', 'b6', 'pop', 'fam', 'sar', 'tur')}
    first = {k: np.full(R, -1) for k in ('b5', 'b6', 'turtle', 'sardine')}
    minratio = np.full(R, 9.0); maxpop = pop.copy(); famine_cum = np.zeros(R)
    nf_sum = np.zeros((2, R)); nf_cnt = 0; nf_early = np.zeros((2, R))
    got_total = np.zeros((2, R)); pred_total = np.zeros((2, R)); grow_total = np.zeros((2, R))
    maxresid = 0.0

    def record(i):
        out['b5'][i] = B[:, FOOD[:4]].sum((1, 2)) / CAP5
        out['b6'][i] = B[:, 5].sum(1) / CAP6
        out['pop'][i] = pop; out['fam'][i] = famine_cum
    record(0)
    for step in range(1, nbeats // DT + 1):
        rel = step * DT; beat = start + rel
        macro = beat % 60 < DT
        if macro:
            # 成長の前（60拍ぶん獲られた後）の状態で「全パッチ枯渇」を見る
            d = B < .15 * KK[None, :, None]
            for key, m in (('b5', d[:, FOOD[:4]].all((1, 2))), ('b6', d[:, 5].all(1)), ('turtle', d[:, 4].all(1)), ('sardine', d[:, 2].all(1))):
                first[key] = np.where((first[key] < 0) & m, rel, first[key])
            # ── 分解 ──
            tl = tide_level(beat - beat % 60)
            motion = 1 - abs(tl - .5) * 2
            sink = det[0] * .1; det[0] -= sink; det[1] += sink
            dec += .15 * (det / (det + 5) - dec)
            amount = np.minimum(det, dec * 9 * (1 + .5 * motion))
            det -= amount
            n = n * .98 + amount * .7 + extra[:, :, None]
            np.maximum(n, 0, out=n)
            # ── 成長 ──
            t = beat - beat % 60
            wave = 1 + amp * np.sin(2 * math.pi * t / period + phase)
            tmod = np.where(tide > 0, 1 + .5 * motion, 1.0)
            mult = (rscale * wave * tmod)[:, None]
            for s in range(6):
                c = BAND[s] - 5; K = KK[s]
                before = B[:, s]
                dep = before < .15 * K
                nf = .5 + n[c] / (n[c] + 6)
                if s != 1:
                    nf_sum[c] += nf.mean(1) / (4 if c == 0 else 1)
                with np.errstate(divide='ignore', invalid='ignore'):
                    gomp = np.where(before > 0, before * np.log(K / np.maximum(before, 1e-300)), 0)
                shape = np.where(form[:, None] > 0, gomp, before * (1 - before / K))
                g = RR[s] * shape * mult * np.where(dep, half[:, None], 1.0) * nf
                nxt = before + g
                src = before > thr[:, None] * K
                neigh = np.zeros_like(src)
                neigh[:, 1:] |= src[:, :-1]; neigh[:, :-1] |= src[:, 1:]
                recol = np.where(dep & neigh & (exch[:, None] < 0), flow[:, None] * K, 0.0)
                nxt = nxt + recol
                imp = inflow[:, None] * (K - before) if s != 1 else 0.0 * before
                nxt = nxt + imp
                clipped = np.clip(nxt, 0, K)
                resid = clipped.sum(1) - before.sum(1) - (g.sum(1) + recol.sum(1) + imp.sum(1) + (clipped - nxt).sum(1))
                if np.any(exch >= 0):
                    fl = np.where(exch[:, None] > 0, exch[:, None] * (clipped[:, :-1] - clipped[:, 1:]), 0.0)
                    tot0 = clipped.sum(1)
                    clipped[:, :-1] -= fl; clipped[:, 1:] += fl
                    resid = np.abs(resid) + np.abs(clipped.sum(1) - tot0)
                maxresid = max(maxresid, float(np.abs(resid).max()))
                B[:, s] = clipped
                n[c] = np.maximum(0, n[c] - np.maximum(g, 0) * .5)
                det[c] += .25 * RR[s] * rscale[:, None] ** (form[:, None] == 0) * clipped
                if s != 1:
                    grow_total[c] += (g + recol + imp).sum(1)
            nf_cnt += 1
            if rel <= 11000:
                nf_early = nf_sum / nf_cnt
        # ── 人の食事 ──
        S = np.maximum(0, S - 30 * DT / 240)
        g0 = (step % NGROUP) * 5
        Sg = S[:, g0:g0 + 5]
        half_need = .5 * need[:, None]
        want = np.where(Sg < 70, np.minimum(half_need, need[:, None] * (100 - Sg) / 30), 0.0)
        E = want.sum(1) * pop / (5 * NGROUP)
        F = B[:, FOOD]
        lock |= F < .15 * KF_
        lock &= F < Rr[:, None, None] * KF_
        ok = (F >= .15 * KF_) & ~lock
        pull = np.where(ok, F * WEIGHT, 0.0)
        p5 = pull[:, B5].sum((1, 2)); p6 = pull[:, B6].sum((1, 2))
        s6 = s6_at(beat)
        e6 = np.where(p5 <= 0, E, np.where(p6 <= 0, 0.0, E * s6))
        e5 = E - e6
        joint = split > 0
        tot = p5 + p6
        r5 = np.where(joint, E / np.maximum(tot, 1e-12), e5 / np.maximum(p5, 1e-12))
        r6 = np.where(joint, E / np.maximum(tot, 1e-12), e6 / np.maximum(p6, 1e-12))
        sh = pull.copy()
        sh[:, B5] *= r5[:, None, None]; sh[:, B6] *= r6[:, None, None]
        take = np.minimum(np.maximum(0, F - HFLOOR * KF_), sh * np.minimum(1, F / KF_ / .5))
        take = np.where(ok, take, 0.0)
        before_sum = F.sum((1, 2))
        F = F - take
        t5 = take[:, B5].sum((1, 2)); t6 = take[:, B6].sum((1, 2))
        got = t5 + t6
        got_total[0] += t5; got_total[1] += t6
        maxresid = max(maxresid, float(np.abs(F.sum((1, 2)) - before_sum + got).max()))
        frac = got / np.maximum(E, 1e-12)
        S[:, g0:g0 + 5] = np.minimum(100, Sg + 30 * want * frac[:, None] / need[:, None])
        det[0] += .15 * take[:, B5].sum(1); det[1] += .15 * take[:, B6].sum(1)
        # ── 捕食者（MacroTick） ──
        if macro:
            we, ws = want_at(beat)
            for wantv, mask in ((we, EEL), (ws, SHARK)):
                lock |= F < .15 * KF_
                lock &= F < Rr[:, None, None] * KF_
                avail = np.where(mask[None, :, None] & ~lock, np.maximum(0, F - .15 * KF_), 0.0)
                total = avail.sum((1, 2))
                eat = np.minimum(avail, avail * (wantv / np.maximum(total, 1e-12))[:, None, None])
                b0 = F.sum((1, 2))
                F = F - eat
                maxresid = max(maxresid, float(np.abs(F.sum((1, 2)) - b0 + eat.sum((1, 2))).max()))
                det[0] += .15 * eat[:, B5].sum(1); det[1] += .15 * eat[:, B6].sum(1)
                pred_total[0] += eat[:, B5].sum((1, 2)); pred_total[1] += eat[:, B6].sum((1, 2))
        B[:, FOOD] = F
        # ── 死と湧き ──
        # 食事は番ごとにまとまるので、歩の割合ではなく摂取の量をならしてから上限を取る
        raw = got / np.maximum(1e-9, pop * need * DT / 240)
        share_s += (1 - np.exp(-DT / tau_h)) * (raw - share_s)
        dead = pop * a_h * (1 - np.clip(share_s, 0, 1)) ** k_h * DT / 1000
        famine_cum += dead
        pop = pop - dead - pop * nonfam_at(beat) * DT
        total = B[:, FOOD].sum((1, 2)) / (CAP5 + CAP6)
        foodScale = np.minimum(1.2, total / .75)
        q = pop / (F_POP * np.maximum(foodScale, 1e-9))
        interval = np.select([q < 16, q < 24, q < 32], [25, 50, 110], 320)
        born = np.where(total >= .55, DT * F_POP / interval, 0.0)
        born = np.where(fixed, np.clip(239 - pop, 0, born), born)
        pop = pop + born
        minratio = np.minimum(minratio, total)
        maxpop = np.maximum(maxpop, pop)
        if rel % 250 == 0:
            record(rel // 250)
        if snap_at is not None and rel == snap_at:
            snap = dict(n=n.copy(), det=det.copy(), dec=dec.copy())
    assert maxresid < 1e-6, '収支が合わない %g' % maxresid
    res = dict(out=out, first=first, minratio=minratio, maxpop=maxpop, fam=famine_cum, B=B, pop=pop, maxresid=maxresid,
               nf=nf_sum / nf_cnt, nf_early=nf_early, got=got_total, pred=pred_total, grow=grow_total)
    if snap_at is not None:
        res['snap'] = snap
    return res

# ───── 記録の栄養塩倍率（逆算） ─────
def record_nf(lo, hi):
    res = []
    for band, idx in ((5, [0, 2, 3, 4]), (6, [5])):
        num = den = 0.0
        for prev, r in zip(SH, SH[1:]):
            if not (lo <= prev['beat'] and r['beat'] <= hi):
                continue
            nt = ticks_in(prev['beat'], r['beat'])
            for s in idx:
                nm = NAMES[s]; K = KK[s]
                m = (prev['bio_' + nm] + r['bio_' + nm]) / 2 / NP
                dep = (prev['dep_' + nm] + r['dep_' + nm]) / 2 / NP
                num += r['growth_' + nm] - r['recol_' + nm]
                den += nt * NP * RR[s] * m * (1 - m / K) * (1 - .5 * dep)
        res.append(num / den)
    return res

def rec_first(col, val):
    for r in SH:
        if r[col] >= val:
            return int(r['beat'])
    return -1
REC_FIRST = dict(b5=rec_first('dep_b5', 88), b6=rec_first('dep_b6', 22), turtle=rec_first('dep_shellback_turtle', 22),
                 sardine=rec_first('dep_mirror_sardine', 22))

def runs_for(cands, splits=(0, 1), fixeds=(0, 1), **cal):
    return [dict(c, split=s, fixed=f, **cal) for c in cands for s in splits for f in fixeds]

def calib_score(res, j):
    s = 0.0
    for k, v in REC_FIRST.items():
        m = res['first'][k][j]
        s += (abs(m - v) if m >= 0 else 8000) / 1000 * (1 if k in ('b5', 'b6') else .5)
    for col, key, cap in (('bio_b5', 'b5', CAP5), ('bio_b6', 'b6', CAP6)):
        e = [res['out'][key][int(r['beat']) // 250, j] - r[col] / cap for r in SH[1:]]
        s += 30 * math.sqrt(np.mean(np.square(e)))
    e = [(res['out']['pop'][int(r['beat']) // 250, j] - r['pop_abyssal']) / 233 for r in SH[1:]]
    return s + 10 * math.sqrt(np.mean(np.square(e)))

def main():
    t0 = time.time()
    # 1) 飢えの式（need 倍率1で当てる）
    ferr, a_h, k_h, tau_h = fit_famine(NEED0)
    famine = (a_h, k_h, tau_h)
    # 2) 需要の倍率と栄養塩の補給を格子で当てる（分け方 i、成長の式は触らない）
    grid = [dict(cand('baseline'), split=0, fixed=0, need=m, e5=e5, e6=e6)
            for m in (.9, .95, 1.0, 1.05, 1.1) for e5 in (-.4, -.2, 0, .2, .4, .6) for e6 in (-.2, 0, .2, .4, .6)]
    g = simulate(grid, 0, 13000, None, famine)
    best = min(range(len(grid)), key=lambda j: calib_score(g, j))
    cal = {k: grid[best][k] for k in ('need', 'e5', 'e6')}
    print('famine', ferr, famine, 'cal', cal, calib_score(g, best), time.time() - t0)

    # 3) 本走
    cands = CANDS + SANITY
    runs = runs_for(cands, **cal)
    base0 = next(i for i, r in enumerate(runs) if r['name'] == 'baseline' and r['split'] == 0 and r['fixed'] == 0)
    A = simulate(runs, 0, 52000, None, famine, snap_at=13000)
    init = {k: A['snap'][k][:, base0] for k in ('n', 'det', 'dec')}
    print('start runs done', time.time() - t0)
    D = simulate(runs, 13000, 52000, None, famine, init=init)
    print('depleted runs done', time.time() - t0)
    # 健全性：基準値の候補は基準と完全に一致
    for res in (A, D):
        for i, r in enumerate(runs):
            if r['name'].startswith('sanity'):
                j = next(j for j, q in enumerate(runs) if q['name'] == 'baseline' and q['split'] == r['split'] and q['fixed'] == r['fixed'])
                assert np.array_equal(res['B'][i], res['B'][j]) and res['pop'][i] == res['pop'][j], r['name']
    write(runs, A, D, cal, famine, ferr, g, best)
    sensitivity(cal, famine, base_res=(runs, A, D))
    print('total', time.time() - t0)

def sensitivity(cal, famine, base_res):
    """分け方 i で、当てはめの仮定を1つずつ動かす。結果は sensitivity.csv と results.md の末尾"""
    variants = [('当てはめ', {}), ('補給+0.2（帯5・6）', dict(e5=cal['e5'] + .2, e6=cal['e6'] + .2)),
                ('補給−0.2（帯5・6）', dict(e5=cal['e5'] - .2, e6=cal['e6'] - .2)),
                ('需要×1.05', dict(need=cal['need'] * 1.05)), ('需要×0.90', dict(need=cal['need'] * .90))]
    rows = []
    for vname, ch in variants:
        c2 = dict(cal); c2.update(ch)
        runs = runs_for(CANDS, splits=(0,), fixeds=(0, 1), **c2)
        base = 0
        A = simulate(runs, 0, 52000, None, famine, snap_at=13000)
        init = {k: A['snap'][k][:, base] for k in ('n', 'det', 'dec')}
        D = simulate(runs, 13000, 52000, None, famine, init=init)
        for j, r in enumerate(runs):
            rows.append(dict(variant=vname, candidate=r['name'], population=('open', 'fixed239')[r['fixed']],
                             first_alldep_b5=int(A['first']['b5'][j]), first_alldep_b6=int(A['first']['b6'][j]),
                             b5pct_52000=round(100 * A['out']['b5'][-1, j], 1), b6pct_52000=round(100 * A['out']['b6'][-1, j], 1),
                             pop_52000=round(A['pop'][j]), dep_b5_over30_at=sustained(D['out']['b5'], .30, j),
                             dep_b6_over30_at=sustained(D['out']['b6'], .30, j), dep_pop_52000=round(D['pop'][j])))
    with open(os.path.join(HERE, 'sensitivity.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    L = ['\n## 感度（分け方 i）：当てはめの仮定を動かした時', '', '欄は「帯5の全枯渇拍／帯6の全枯渇拍、52kの人口；枯渇開始で帯5が30%超を保ち始める拍」。- は起きない。', '']
    for pv in ('open', 'fixed239'):
        L += ['### 人口 ' + pv, '', '| 候補 | ' + ' | '.join(v for v, _ in variants) + ' |', '|' + '---|' * (len(variants) + 1)]
        for c in CANDS:
            cells = []
            for v, _ in variants:
                q = next(x for x in rows if x['variant'] == v and x['candidate'] == c['name'] and x['population'] == pv)
                cells.append('%s/%s, %d; %s' % (fmt(q['first_alldep_b5']), fmt(q['first_alldep_b6']), q['pop_52000'], fmt(q['dep_b5_over30_at'])))
            L.append('| %s | %s |' % (c['name'], ' | '.join(cells)))
        L.append('')
    with open(os.path.join(HERE, 'results.md'), 'a') as f:
        f.write('\n'.join(L) + '\n')

def sustained(series, level, j):
    """level を超えた状態が1000拍（5点）続く最初の拍"""
    v = series[:, j] > level
    for i in range(1, len(v) - 4):
        if v[i:i + 5].all():
            return i * 250
    return -1

def fmt(x):
    return '-' if x < 0 else str(int(x))

def write(runs, A, D, cal, famine, ferr, g, best):
    rows = []
    for start, res in (('beat0', A), ('depleted', D)):
        o = res['out']
        for j, r in enumerate(runs):
            if r['name'].startswith('sanity'):
                continue
            row = dict(candidate=r['name'], start=start, split=('recorded', 'pull')[r['split']], population=('open', 'fixed239')[r['fixed']],
                       first_alldep_b5=int(res['first']['b5'][j]), first_alldep_b6=int(res['first']['b6'][j]),
                       first_alldep_turtle=int(res['first']['turtle'][j]), first_alldep_sardine=int(res['first']['sardine'][j]))
            for t in (13000, 26000, 52000):
                row['b5pct_%d' % t] = round(100 * o['b5'][t // 250, j], 1)
                row['b6pct_%d' % t] = round(100 * o['b6'][t // 250, j], 1)
                row['pop_%d' % t] = round(o['pop'][t // 250, j])
            row['min_total_pct'] = round(100 * res['minratio'][j], 1)
            row['pop_max'] = round(res['maxpop'][j]); row['famine_deaths'] = round(res['fam'][j])
            for bk in ('b5', 'b6'):
                for lv, nm in ((.155, 15), (.30, 30), (.55, 55)):
                    row['%s_over%d_at' % (bk, nm)] = sustained(o[bk], lv, j) if start == 'depleted' else ''
                row['%s_end_pct' % bk] = round(100 * o[bk][-1, j], 1)
            rows.append(row)
    with open(os.path.join(HERE, 'results.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)

    L = []
    P = L.append
    P('# 帯5・帯6の海の増え方の候補：仮想モデルの結果（model.py が生成。本物の走行ではない）\n')
    P('## 当てはめ\n')
    P('- 需要：1人1日 %.3f（記録1.5/250拍の %.2f 倍）。栄養塩の外からの補給：帯5 %.2f、帯6 %.2f（パッチ・MacroTick あたり）' % (cal['need'] * NEED0, cal['need'], cal['e5'], cal['e6']))
    P('- 飢えの死亡率（1000拍あたり）= %.2f × (1−share)^%g、share は摂取/必要を %d 拍でならす。run1.csv 9,000〜26,000 の死者と人口への残差 RMS %.1f 人' % (famine[0], famine[1], famine[2], ferr))
    P('- 帯6の努力の割合（分け方 i）：6,000拍まで記録の250拍ごと、以後 %.2f\n' % S6_LATE)
    idx = {(r['name'], r['split'], r['fixed']): j for j, r in enumerate(runs)}
    j0, j1 = idx[('baseline', 0, 0)], idx[('baseline', 1, 0)]
    P('### 全パッチが枯渇した最初の拍\n\n| | 記録 | 分け方 i | 分け方 ii |\n|---|---|---|---|')
    for k in ('b6', 'b5', 'turtle', 'sardine'):
        P('| %s | %d | %s | %s |' % (k, REC_FIRST[k], fmt(A['first'][k][j0]), fmt(A['first'][k][j1])))
    P('\n### 残量（収容力比%）と人口\n\n| 拍 | 帯5 記録/i/ii | 帯6 記録/i/ii | 人口 記録/i/ii |\n|---|---|---|---|')
    lg = {int(r['beat']): r for r in LG}
    errs = {0: [], 1: []}
    for t in range(1000, 26001, 1000):
        r = lg[t]; i = t // 250
        rv = (100 * r['bio_b5'] / CAP5, 100 * r['bio_b6'] / CAP6, r['pop_abyssal'])
        m = [[100 * A['out']['b5'][i, j], 100 * A['out']['b6'][i, j], A['out']['pop'][i, j]] for j in (j0, j1)]
        for s in (0, 1):
            errs[s].append([m[s][q] - rv[q] for q in range(3)])
        P('| %d | %.1f / %.1f / %.1f | %.1f / %.1f / %.1f | %.0f / %.0f / %.0f |' % (t, rv[0], m[0][0], m[1][0], rv[1], m[0][1], m[1][1], rv[2], m[0][2], m[1][2]))
    for s in (0, 1):
        e = np.array(errs[s])
        for lo, hi, nm in ((0, 13, '1,000〜13,000'), (13, 26, '14,000〜26,000')):
            rm = np.sqrt((e[lo:hi] ** 2).mean(0))
            P('\n- 分け方 %s の誤差RMS（%s）：帯5 %.1f 点、帯6 %.1f 点、人口 %.1f 人' % (('i', 'ii')[s], nm, rm[0], rm[1], rm[2]))
    rn = record_nf(0, 11000)
    P('\n- 栄養塩倍率の平均：記録からの逆算（0〜11,000拍）帯5 %.3f・帯6 %.3f。モデル（同じ区間）帯5 %.3f・帯6 %.3f（0〜52,000拍の平均は %.3f・%.3f）' % (rn[0], rn[1], A['nf_early'][0, j0], A['nf_early'][1, j0], A['nf'][0, j0], A['nf'][1, j0]))
    rl = record_nf(11000, 13000)
    P('- 記録の逆算（11,000〜13,000拍、枯渇中）：帯5 %.2f・帯6 %.2f' % (rl[0], rl[1]))
    jg = best
    P('- 当てはめ走行（13,000拍まで、分け方 i）の人の採取：帯5 %.0f・帯6 %.0f（記録 %.0f・%.0f）。捕食：帯5 %.0f・帯6 %.0f（記録 %.0f・%.0f）。成長：帯5 %.0f・帯6 %.0f（記録 %.0f・%.0f）\n' % (
        g['got'][0, jg], g['got'][1, jg], sum(r['take_abyssal_b5'] for r in SH), sum(r['take_abyssal_b6'] for r in SH),
        g['pred'][0, jg], g['pred'][1, jg], sum(r['pred_salt_eel_b5'] + r['pred_scissor_shark_b5'] for r in SH), sum(r['pred_scissor_shark_b6'] for r in SH),
        g['grow'][0, jg], g['grow'][1, jg], sum(r['growth_b5'] for r in SH), sum(r['growth_b6'] for r in SH)))

    # 解析：持続できる最大の生産
    P('## 解析：1000拍あたりの最大持続生産（栄養塩倍率は記録の逆算値 帯5 %.2f・帯6 %.2f、再定着なし）\n' % (rn[0], rn[1]))
    dem_h = 233 * cal['need'] * NEED0 * 1000 / 240; dem_p = (6.6 + 8.8) * 1000 / 60
    P('需要：233人 %.0f ＋ 捕食者 %.0f ＝ **%.0f**\n' % (dem_h, dem_p, dem_h + dem_p))
    P('「最大」は一番生産の多い残量で保てた場合、「15%線」は全パッチが線の上ぎりぎりの場合（実際に張り付く所）。\n')
    P('| 形 | 帯5 最大 | 帯6 最大 | 計 | 帯5 15%線 | 帯6 15%線 | 計 |\n|---|---|---|---|---|---|---|')
    x = np.linspace(.001, .999, 999)
    def prod(band, form=0, rs=1.0, s=0.0, at=None):
        tot = 0.0
        for q in FOOD:
            if BAND[q] != band: continue
            xx = x if at is None else np.array([at])
            shape = xx * np.log(1 / xx) if form else xx * (1 - xx)
            v = KK[q] * (RR[q] * rs * shape * rn[band - 5] + s * (1 - xx))
            tot += v.max() * NP * 1000 / 60
        return tot
    forms = [('現行（A・B・F も同じ最大値）', {}), ('C s=0.002', dict(s=.002)), ('C s=0.005', dict(s=.005)), ('C s=0.01', dict(s=.01)), ('C s=0.02', dict(s=.02)),
             ('D Gompertz', dict(form=1)), ('D2 同じ頂', dict(form=1, rs=math.e / 4)), ('E3 潮汐（平均×1.109）', dict(rs=1.109)), ('G r×1.25', dict(rs=1.25)), ('G r×1.5', dict(rs=1.5))]
    for nm, kw in forms:
        a, b = prod(5, **kw), prod(6, **kw); c, d = prod(5, at=.15, **kw), prod(6, at=.15, **kw)
        P('| %s | %.0f | %.0f | %.0f | %.0f | %.0f | %.0f |' % (nm, a, b, a + b, c, d, c + d))
    P('\n（E1・E2 の波は平均1なので長期の最大は現行と同じ。A は15%線より下でだけ効く。）')
    ms = [tide_level(t) for t in range(60, 87600 * 4, 60)]
    P('tide_change の倍率の平均（MacroTick の拍で評価、4年）：%.3f\n' % np.mean([1 + .5 * (1 - abs(v - .5) * 2) for v in ms]))

    def table(title, start, pv):
        P('## %s（人口：%s）\n' % (title, {'open': '湧きの式のまま', 'fixed239': '239より上は湧かない'}[pv]))
        rr = {(q['candidate'], q['split']): q for q in rows if q['start'] == start and q['population'] == pv}
        if start == 'beat0':
            P('値は「分け方 i / ii」。- は52,000拍まで起きない。\n')
            P('| 候補 | 全枯渇 帯5 | 全枯渇 帯6 | 帯5% 13k・26k・52k (i) | 帯6% 13k・26k・52k (i) | 52k 帯5%/帯6% (ii) | 最小総% | 人口 13k・26k・52k (i) | 人口52k(ii) | 最大 | 飢え死 |\n|' + '---|' * 11)
            for c in CANDS:
                a, b = rr[(c['name'], 'recorded')], rr[(c['name'], 'pull')]
                P('| %s | %s / %s | %s / %s | %.0f・%.0f・%.0f | %.0f・%.0f・%.0f | %.0f/%.0f | %.1f / %.1f | %d・%d・%d | %d | %d / %d | %d / %d |' % (
                    c['name'], fmt(a['first_alldep_b5']), fmt(b['first_alldep_b5']), fmt(a['first_alldep_b6']), fmt(b['first_alldep_b6']),
                    a['b5pct_13000'], a['b5pct_26000'], a['b5pct_52000'], a['b6pct_13000'], a['b6pct_26000'], a['b6pct_52000'],
                    b['b5pct_52000'], b['b6pct_52000'], a['min_total_pct'], b['min_total_pct'], a['pop_13000'], a['pop_26000'], a['pop_52000'], b['pop_52000'],
                    a['pop_max'], b['pop_max'], a['famine_deaths'], b['famine_deaths']))
        else:
            P('値は「分け方 i / ii」。回復は1000拍以上続いた最初の拍（開始からの拍）。15%の判定は15.5%超。\n')
            P('| 候補 | 帯5 >15・>30・>55 (i) | 帯5 同 (ii) | 帯6 >15・>30・>55 (i) | 帯6 同 (ii) | 52k 帯5% | 52k 帯6% | 52k 人口 | 飢え死 |\n|' + '---|' * 9)
            for c in CANDS:
                a, b = rr[(c['name'], 'recorded')], rr[(c['name'], 'pull')]
                tri = lambda q, bk: '・'.join(fmt(q['%s_over%d_at' % (bk, n)]) for n in (15, 30, 55))
                P('| %s | %s | %s | %s | %s | %.0f / %.0f | %.0f / %.0f | %d / %d | %d / %d |' % (
                    c['name'], tri(a, 'b5'), tri(b, 'b5'), tri(a, 'b6'), tri(b, 'b6'), a['b5_end_pct'], b['b5_end_pct'], a['b6_end_pct'], b['b6_end_pct'],
                    a['pop_52000'], b['pop_52000'], a['famine_deaths'], b['famine_deaths']))
        P('')
    for pv in ('open', 'fixed239'):
        table('拍0から52,000拍', 'beat0', pv)
        table('枯渇状態から52,000拍（全パッチ0.1499K・154人・捕食者は上限）', 'depleted', pv)
    P('## 健全性\n\n- 基準値を入れた候補6本（A0.5、B 0.5/0.01、C0、F0.15、G1、波の振幅0）は基準と残量・人口がビット単位で一致（assert）\n- 収支の assert：残差の最大 %.1e / %.1e' % (A['maxresid'], D['maxresid']))
    with open(os.path.join(HERE, 'results.md'), 'w') as f:
        f.write('\n'.join(L) + '\n')

if __name__ == '__main__':
    main()
