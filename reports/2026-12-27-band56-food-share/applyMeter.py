#!/usr/bin/env python3
"""コピーした src に測定の呼び出し（globalThis.__shareMeter?.…）を入れる。状態・乱数・順序は変えない。
置き換え先がちょうど1回見つからなければ、何も書かずに失敗する。使い方: python3 -I applyMeter.py <コピーの根>"""
import pathlib
import sys

M = "(globalThis as any).__shareMeter?."

EDITS = {
    "src/models/EcosystemGrid.ts": [
        # growEcosystem：再定着の量を控える
        ("      let next = B + growth;\n",
         "      let next = B + growth;\n      let meterRecol = 0;\n"),
        ("          next += RECOLONIZE_FLOW_RATIO * K;\n",
         "          next += RECOLONIZE_FLOW_RATIO * K;\n          meterRecol = RECOLONIZE_FLOW_RATIO * K;\n"),
        # 栄養塩を吸い上げる前に、使った倍率を読む
        ("      sp.patches[p] = Math.max(0, Math.min(K, next));\n",
         "      sp.patches[p] = Math.max(0, Math.min(K, next));\n"
         f"      {M}grow(eco, sp.speciesId, p, B, sp.patches[p], mod, nutrientGrowthFactor(cell), meterRecol);\n"),
        ("  if (effort <= 0) return 0;\n",
         "  if (effort <= 0) return 0;\n"
         f"  {M}harvestEnter(eco, product, effort, bands, only);\n"),
        ("    if (onTake && amount > 0) onTake(t.sp.speciesId, amount);\n",
         f"    if (amount > 0) {M}harvestTake(eco, t.sp.speciesId, t.p, amount);\n"
         "    if (onTake && amount > 0) onTake(t.sp.speciesId, amount);\n"),
    ],
    "src/engine/WildPredators.ts": [
        ("function eatFrom(state: SimulationWorldState, prey: readonly EcoSpeciesId[], amount: number): number {\n  const eco = state.ecosystem;\n",
         "function eatFrom(state: SimulationWorldState, prey: readonly EcoSpeciesId[], amount: number, eater: WildIndividual): number {\n  const eco = state.ecosystem;\n"
         "  const meterKind = eater.apex ?? eater.kind;\n"
         f"  {M}eatEnter(eco, meterKind, prey, amount);\n"),
        ("      targets.push({ patches: sp.patches, p, avail, band: def.band });\n",
         "      targets.push({ patches: sp.patches, p, avail, band: def.band, meterId: sp.speciesId } as (typeof targets)[number]);\n"),
        ("    eaten += take;\n",
         f"    eaten += take;\n    {M}eatTake(eco, meterKind, (t as any).meterId, t.p, take);\n"),
        ("      const eaten = eatFrom(state, w.apex ? APEX_PREY[w.apex] : PREDATOR_PREY[w.kind], want);\n",
         "      const eaten = eatFrom(state, w.apex ? APEX_PREY[w.apex] : PREDATOR_PREY[w.kind], want, w);\n"),
    ],
    "src/engine/Harvesting.ts": [
        ("  return (id, amount) => {\n    state.harvest.stats.personalTaken[id]",
         f"  return (id, amount) => {{\n    {M}attribute(a.species, route, id, amount);\n    state.harvest.stats.personalTaken[id]"),
    ],
    "src/engine/ConceptEmergence.ts": [
        ("    CACHE_EFFORT,\n    (id, amount) => noteCausal(state, `${mk}採れた種の帯域別内訳（本人の帯域:種の帯域）:${bandAt(keeper.x, keeper.y)}:${getSpeciesDefinition(id).band}`, amount),\n",
         f"    CACHE_EFFORT,\n    (id, amount) => ({M}attribute(keeper.species, 'cache', id, amount), noteCausal(state, `${{mk}}採れた種の帯域別内訳（本人の帯域:種の帯域）:${{bandAt(keeper.x, keeper.y)}}:${{getSpeciesDefinition(id).band}}`, amount)),\n"),
    ],
}


def main() -> None:
    root = pathlib.Path(sys.argv[1])
    out = {}
    for rel, edits in EDITS.items():
        text = (root / rel).read_text(encoding="utf-8")
        for old, new in edits:
            n = text.count(old)
            if n != 1:
                sys.exit(f"applyMeter: {rel}: 置き換え先が {n} 回見つかった（1回のはず）:\n{old}")
            text = text.replace(old, new)
        out[rel] = text
    for rel, text in out.items():
        (root / rel).write_text(text, encoding="utf-8")
    print(f"applyMeter: {sum(len(e) for e in EDITS.values())} か所を入れた")


main()
