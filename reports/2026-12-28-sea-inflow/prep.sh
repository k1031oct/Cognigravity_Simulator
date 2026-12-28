set -e
S=/tmp/claude-0/-home-user-Cognigravity-Simulator/2da9d7c8-8730-570b-85ae-b4edab8cfafc/scratchpad
R=/home/user/Cognigravity_Simulator; P=$R/reports/2026-12-27-band56-food-share/prepareCopy.sh
git -C $R diff -- src > $S/impl.patch
for v in new newdep basedep; do NO_METER=1 bash $P 1587404 $S/$v; done
NO_METER=1 bash $P 8700b8c $S/oldnew
NO_METER=1 bash $P 1587404 $S/base
for v in new newdep oldnew; do (cd $S/$v && patch -p1 --no-backup-if-mismatch < $S/impl.patch); done
for v in newdep basedep; do sed -i 's/() => d.carryingCapacity \* 0.8)/() => d.carryingCapacity * (d.product === "rawFood" \&\& (d.band === 5 || d.band === 6) ? 0.149 : 0.8))/' $S/$v/src/models/EcosystemGrid.ts; grep -c 0.149 $S/$v/src/models/EcosystemGrid.ts; done
for v in new newdep basedep oldnew; do python3 -I $R/reports/2026-12-27-band56-food-share/applyMeter.py $S/$v; done
