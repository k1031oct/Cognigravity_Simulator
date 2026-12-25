# store-chain investigation notes (measurement only; no src edits)

## Files
- trace.ts -> trace_<seed>.txt, traj_<seed>.json : scene harness replica + observers (fingerprint identical with/without observers)
- reach.ts -> reach_<seed>.txt, reach_<seed>_rows.json : Dijkstra on `shut`, simplified virtual walk (pace 1)
- replay.ts -> replay_<seed>.txt : movement only, real moveAgent from real carry start + 200 sample points
- basemap.ts -> basemap_<seed>*.txt ; loopcells.ts -> loopcells_1001.txt
- chainTrace.ts (run at /home/user/wt/fin) -> chain_<seed>.txt, chain_<seed>_beats.tsv  [RUNNING, 8 days each]

## (A) results (da64ad9)
- 1000: carry beat 146 @1330 m, deposit beat 150 (17 m from base).  1296: carry 146 @1094 m, deposit 159 (41 m).
- 1001: carry 146 @440 m units 1.475, food in hand 1.172. storeHaul cleared beat 374 (food 0): eaten 0.818 (feedFromSociety<-feedAbyssal) + rot 0.354 (rotLarders); nothing else.
  death beat 508 (loop index; state.tick 510): energy -0.03, satiety 81.4 -> "体力が尽きた（食料値15以上）".
- ARTIFACT: placeStoreCheck's only() re-adds the dead agent every beat; "farthest 2954 m" is after death. Alive max = 1255 m. handSwitches alive=29 (53 incl. post-death).
- Arrival is judged only at beat start (carryToStore/isAt 60 m); one beat = 360 ticks ~ 378 m of walking.
  1001 passed 23 m (beat 148) and 13 m (beat 157) mid-beat; 0 beat boundaries <=60 m (2 <=91 m).
  Beats 186-507: orbits a 2x3 cell block 106-148 m N of base (6 distinct cells, 5569 entries), hitD=105 so detour never exits (needs <73 m).
- BFS: all 3 reachable. 1001: straight 440, path 415 (to 60 m radius); 1000: 1330/1311; 1296: 1094/1285.
- replay (real moveAgent, no metabolism): 1001 arrives beat 18 / 4087 m (per-tick judge: beat 1, 380 m); 1000 beat 4; 1296 NEVER (limit cycle; per-tick judge beat 4) although the real 1296 run deposited -> arrival is phase sensitive.
- 200 samples (band4 land level<=0.62, sea<=1000 m): unreachable 0/200 both seeds. path/straight p50/p90/max: 1001 1.05/1.96/2.92; 1000 1.05/1.08/1.10.
  real-moveAgent replay arrive: 1001 182/200 (18 fail; 13 passed <=60 m mid-beat), 1000 200/200.



## (B) results (wt/fin aa8660d; day fingerprints: 1000 d1-8 = field-integration/fin_1000.txt (aa8660d, 9 deposits; nat_new_1000 is an earlier version, differs from d6); 1001 d1-6 = nat_new_1001, d7-8 no reference)  -> chain_<seed>.txt / _beats.tsv
- 1000 (8d): 7 pairs; hauls=puts=9 (ab134 5/5, ab215 4/4); all carries deposit in ~4-5 beats.
- 1001 (8d): 17 pairs by my log; hauls=puts=0 through day 8. No gather ever starts.
  * bonds on sea (band 5/6): sat ~70 constant, never below lines -> no trip (exception ab284 37 at d8 end).
  * bonds on land band4: ab217, ab119, ab116, ab274 -> 4 trips, none reached feed depth (80-187 beats); 217 dies wound, 119 & 116 starve, 274 in progress at d8 end (sat 19.9).
- natreach.txt: movement-only (no partner) replay from those trip starts reaches feed band in 2-5 beats; path 360-699 m.
- hypothesis under test (tripProbe.ts): partner-hold pull (0.71 x BODY_PUSH, beyond 35 m) toward perceived highlander partner.

### final additions
- tripProbe_1001/1000.tsv: positions equal to chain_*_beats.tsv rows (0 mismatches).
- 1001 failing trips: partner perceived 142/142, 187/187, 90/90 beats; partnerReplay_1001.txt: hold ON never reaches feed band, hold OFF reaches at beat 4/5/2.
- 1000 hauling pairs: partner perceived only 4/49 (ab134) and 3/16 (ab215) beats (they leave sight within 3-4 beats).
- scene 1001 orbit (beats 186-507): partner 19 m from ab (median), 157 m from base -> hold not active (<35 m); orbit is the wall-follower.
- natreach_1001 ab114 "Infinity" is from 4-decimal rounding of bond coords (unreliable row).
- other files in this folder named deaths_* / notes_deaths.md are NOT mine.
