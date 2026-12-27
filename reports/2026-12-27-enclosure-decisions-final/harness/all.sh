xargs -P 4 -L 1 <作業場所>/tools/one.sh < <作業場所>/tools/queue.txt
JOBS=2 <作業場所>/tools/regress.sh impl > <作業場所>/out/reg_impl.log 2>&1 &
JOBS=2 <作業場所>/tools/regress.sh base > <作業場所>/out/reg_base.log 2>&1 &
wait; touch <作業場所>/out/ALLDONE
