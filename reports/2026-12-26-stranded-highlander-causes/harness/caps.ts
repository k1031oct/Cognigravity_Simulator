import { newEngine } from './timescale/lib';
import { bodyTermsOf } from '../src/models/BodyTerms';
import { nearestAtLevel, levelOf, bandAt } from '../src/models/Geography';
const e=newEngine(1148); const s=e.getState();
for (const id of [21,22,47,49,55,62,66,81,94,102,104,105]) { const a=s.agents.find(x=>x.id===id)!; const t=nearestAtLevel(a.x,a.y,0.52);
 console.log(id,'cap',a.body.energyCap.toFixed(3),'curio',a.curiosity.toFixed(2),'conf',a.conformity.toFixed(2),'reb0',a.rebellion.toFixed(1),'surv',a.survivalPower.toFixed(2),'xy',a.x.toFixed(3),a.y.toFixed(3),'lv',levelOf(a).toFixed(3),'band',bandAt(a.x,a.y),'->0.52',t.x.toFixed(3),t.y.toFixed(3),'d',Math.hypot(t.x-a.x,t.y-a.y).toFixed(4),'maxAgeDays',(a.maxAge/240).toFixed(0)); }
console.log('sizeM',s.scale.sizeM);
