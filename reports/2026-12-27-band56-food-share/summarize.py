#!/usr/bin/env python3
"""shareTrace.ts の CSV を Markdown の表にする。使い方: python3 -I summarize.py <csv>"""
import csv
import sys

WINDOW = 1000
EMPTY_SHARE = 0.155
FLOWS = ["growth", "take_abyssal", "take_highlander", "take_human", "take_unattributed",
         "pred_salt_eel", "pred_scissor_shark", "pred_abyss_wyrm", "pred_other"]


def load(path):
    with open(path, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    if rows:
        # 走行中に読んだ時の書きかけの行は捨てる
        rows = [r for r in rows if None not in r.values()]
    if not rows:
        sys.exit("行がない")
    return rows


def n(row, key):
    return float(row[key])


def totals(rows, band):
    return {k: sum(n(r, f"{k}_b{band}") for r in rows) for k in FLOWS}


def flow_cells(t):
    preds = t["pred_salt_eel"] + t["pred_scissor_shark"] + t["pred_abyss_wyrm"] + t["pred_other"]
    others = t["take_highlander"] + t["take_human"] + t["take_unattributed"]
    total = preds + others + t["take_abyssal"]
    share = f"{100 * preds / total:.1f}%" if total > 0 else "-"
    return [f"{t['growth']:.1f}", f"{t['take_abyssal']:.1f}", f"{others:.1f}", f"{t['pred_salt_eel']:.1f}",
            f"{t['pred_scissor_shark']:.1f}", f"{t['pred_abyss_wyrm']:.1f}", share]


def table(header, body):
    print("| " + " | ".join(header) + " |")
    print("|" + "---|" * len(header))
    for line in body:
        print("| " + " | ".join(str(c) for c in line) + " |")
    print()


def first(rows, test):
    for i, r in enumerate(rows):
        if test(r):
            return i
    return None


def main():
    rows = load(sys.argv[1])
    last = int(rows[-1]["beat"])
    flow_head = ["再生", "海の民の採取", "ほかの人の採取", "塩食いウツボ", "鋏鮫", "深淵の海竜", "取り去りのうち捕食者"]
    # 1000拍ごとの区切り（最後の端数も出す）
    ends = [r for r in rows[1:] if int(r["beat"]) % WINDOW == 0]
    if rows[-1] not in ends and len(rows) > 1:
        ends.append(rows[-1])
    for band in (5, 6):
        print(f"## 帯{band}：{WINDOW}拍ごと\n")
        body, prev = [], int(rows[0]["beat"])
        for end in ends:
            beat = int(end["beat"])
            win = [r for r in rows if prev < int(r["beat"]) <= beat]
            bio, cap = n(end, f"bio_b{band}"), n(end, f"cap_b{band}")
            body.append([f"{prev}→{beat}", f"{bio:.1f}", f"{100 * bio / cap:.1f}%",
                         f"{end[f'dep_b{band}']}/{end[f'npatch_b{band}']}", *flow_cells(totals(win, band))])
            prev = beat
        table(["拍", "残り", "収容力比", "枯渇パッチ", *flow_head], body)

    print("## 拍0から底をつくまでの累計\n")
    body = []
    for band in (5, 6):
        for label, test in (
            ("全パッチが枯渇", lambda r: r[f"dep_b{band}"] == r[f"npatch_b{band}"]),
            (f"収容力比 {EMPTY_SHARE} 以下", lambda r: n(r, f"bio_b{band}") / n(r, f"cap_b{band}") <= EMPTY_SHARE),
        ):
            i = first(rows, test)
            used = rows[: i + 1] if i is not None else rows
            beat = rows[i]["beat"] if i is not None else f"未到達（{last}まで）"
            end = used[-1]
            body.append([f"帯{band}", label, beat, f"{n(rows[0], f'bio_b{band}'):.1f}", f"{n(end, f'bio_b{band}'):.1f}",
                         *flow_cells(totals(used, band))])
    table(["帯", "判定", "拍（行）", "始め", "終わり", *flow_head], body)

    print("## 影の世界の比較（S0＝両方、S1＝人だけ、S2＝捕食者だけ）\n")
    worlds = ("S0", "S1", "S2")
    for band in (5, 6):
        print(f"### 帯{band}\n")
        body = []
        for r in [rows[0], *ends]:
            cap = n(r, f"cap_b{band}")
            line = [r["beat"]]
            for w in worlds:
                bio = n(r, f"{w}_bio_b{band}")
                line += [f"{bio:.1f}（{100 * bio / cap:.1f}%）", r[f"{w}_dep_b{band}"], f"{n(r, f'{w}_cum_b{band}'):.1f}"]
            body.append(line)
        table(["拍", *[f"{w} {c}" for w in worlds for c in ("残り", "枯渇", "累計取り去り")]], body)
    body = []
    for band in (5, 6):
        for w in worlds:
            a = first(rows, lambda r: r[f"{w}_dep_b{band}"] == r[f"npatch_b{band}"])
            b = first(rows, lambda r: n(r, f"{w}_bio_b{band}") / n(r, f"cap_b{band}") <= EMPTY_SHARE)
            body.append([f"帯{band}", w, rows[a]["beat"] if a is not None else "未到達",
                         rows[b]["beat"] if b is not None else "未到達"])
    table(["帯", "世界", "全パッチが枯渇した最初の行", f"収容力比 {EMPTY_SHARE} 以下の最初の行"], body)

    print("## 照合\n")
    res = max(abs(n(r, f"residual_b{b}")) for r in rows for b in (5, 6))
    un = sum(n(r, f"take_unattributed_b{b}") for r in rows for b in (5, 6))
    print(f"- 行 {len(rows)}、最後の拍 {last}")
    print(f"- 残差の絶対値の最大 {res:.3e}")
    print(f"- 影 S0 と本物の差の最大 {max(n(r, 's0_maxdiff') for r in rows):.3e}")
    print(f"- 持ち主の分からない海の食料の採取 {un:.6f}、持ち主の呼び出しの不一致 {rows[-1]['attr_mismatch']} 件")


main()
