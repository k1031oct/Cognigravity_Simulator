$S/p2/tools/queue2.sh $S/p2/tools/q5.txt > $S/p2/raw/q5.log 2>&1 &
cd $S/wt/p2_new && npx tsx scripts/p2/trace.ts 1001 13 3 $S/p2/raw/trace_new_k13 && COG_OFF=store npx tsx scripts/p2/trace.ts 1001 13 3 $S/p2/raw/trace_nostore_k13; echo trace done; wait
