#!/usr/bin/env python3
"""写しの EcosystemGrid.ts・WildPredators.ts に、海の増え方の候補を選ぶ口（globalThis.__seaVar）を入れる（確認走行用。元のリポジトリの src は変えない）。
帯5・帯6の rawFood の種だけに効く。__seaVar が空なら式は元のまま。使い方: python3 -I applyVariant.py <計測を入れた写しの根>
  halve  枯渇線の下の増え方の倍率（元 0.5）      form   'fox' なら r·B·ln(K/B)
  scale  増え方の倍率（元 1）                    inflow 沖・種からの流れ込み s·K·(1−B/K)
  refuge 枯渇した群れが採れるようになる戻りの線 R（K に対する割合。元はなし）
  start  始めの残量（K に対する割合。元 0.8）"""
import pathlib
import sys

root = pathlib.Path(sys.argv[1])
GRID = root / "src/models/EcosystemGrid.ts"
WILD = root / "src/engine/WildPredators.ts"


def sub(text: str, old: str, new: str, n: int = 1) -> str:
    if text.count(old) != n:
        sys.exit(f"applyVariant: {text.count(old)} 回見つかった（{n} 回のはず）:\n{old}")
    return text.replace(old, new)


g = GRID.read_text(encoding="utf-8")
g = sub(g, "function envModifier(", """const seaVar = (def: EcoSpeciesDefinition): any =>
  def.product === 'rawFood' && (def.band === 5 || def.band === 6) ? (globalThis as any).__seaVar ?? {} : {};
const seaClosed = new WeakMap<number[], Set<number>>();
/** 採れない群れか。refuge があれば、枯渇線を割った群れは R·K へ戻るまで採れない */
export function isPatchClosed(def: EcoSpeciesDefinition, patches: number[], p: number): boolean {
  const R = seaVar(def).refuge;
  if (!R) return isPatchDepleted(def, patches[p]);
  let set = seaClosed.get(patches);
  if (!set) seaClosed.set(patches, (set = new Set()));
  if (isPatchDepleted(def, patches[p])) set.add(p);
  else if (set.has(p) && patches[p] >= R * def.carryingCapacity) set.delete(p);
  return set.has(p);
}

function envModifier(""")
g = sub(g, "const depletedFactor = isPatchDepleted(def, B) ? 0.5 : 1;",
        "const v = seaVar(def);\n      isPatchClosed(def, sp.patches, p);\n      const depletedFactor = isPatchDepleted(def, B) ? v.halve ?? 0.5 : 1;")
g = sub(g, "def.growthRate * B * (1 - B / K) * mod * depletedFactor * nutrientGrowthFactor(cell);",
        "def.growthRate * B * (v.form === 'fox' ? (B > 0 ? Math.log(K / B) : 0) : 1 - B / K) * mod * depletedFactor * nutrientGrowthFactor(cell) * (v.scale ?? 1);")
g = sub(g, "let next = B + growth;", "let next = B + growth;\n      if (v.inflow) next += v.inflow * K * (1 - B / K);")
g = sub(g, "if (isPatchDepleted(def, B)) continue;", "if (isPatchClosed(def, sp.patches, p)) continue;")
g = sub(g, "() => d.carryingCapacity * 0.8)", "() => d.carryingCapacity * (seaVar(d).start ?? 0.8))")
GRID.write_text(g, encoding="utf-8")

w = WILD.read_text(encoding="utf-8")
w = sub(w, "import { getSpeciesDefinition, isPatchDepleted } from", "import { getSpeciesDefinition, isPatchClosed } from")
w = sub(w, "if (isPatchDepleted(def, sp.patches[p])) continue;", "if (isPatchClosed(def, sp.patches, p)) continue;")
WILD.write_text(w, encoding="utf-8")
print("applyVariant: 候補の口を入れた")
