import assert from "node:assert/strict";
import { canRecover,clockLabel,examples,invalidFields,LIFETIME,ranked,RECOVERY_WINDOW } from "../lib/rooms.ts";
const now=Date.now();
assert.equal(clockLabel(LIFETIME),"05:00");
assert.equal(clockLabel(1),"00:01");
assert.equal(clockLabel(-1),"00:00");
assert.equal(RECOVERY_WINDOW,7200000);
assert.ok(canRecover({mine:true,expiresAt:now-RECOVERY_WINDOW+1},now));
assert.ok(!canRecover({mine:true,expiresAt:now-RECOVERY_WINDOW},now));
assert.ok(!canRecover({mine:false,expiresAt:now-1},now));
assert.ok(!canRecover({mine:true,expiresAt:now+1},now));
assert.ok(invalidFields("  ",""));
assert.equal(invalidFields("001928",""),"");
const sample=examples(now);
assert.equal(sample.length,9);
for(const mode of ["hot","players","new"]){
  const ordered=ranked(sample,mode);
  const key=mode==="hot"?"heat":mode==="players"?"players":"createdAt";
  for(let i=1;i<ordered.length;i++)assert.ok(ordered[i-1][key]>=ordered[i][key]);
}
const tied=ranked(sample,"players").filter(r=>r.players===8);
assert.ok(tied[0].heat>tied[1].heat);
console.log("Passed. Countdown, hard recovery cutoff, owner-only filtering, required code and all ordering modes.");
