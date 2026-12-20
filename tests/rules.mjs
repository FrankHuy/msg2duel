import assert from "node:assert/strict";
import { canRecover,clockLabel,examples,invalidFields,LIFETIME,ranked,RECOVERY_WINDOW,ROOM_TYPES,sameRoomCode,hasSpace,roomLists } from "../lib/rooms.ts";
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
for(const code of ["0000","0368","9999"])assert.equal(invalidFields(code,"","match"),"");
for(const code of ["","12345","123","3.01","１２３４","00\n01","1e03","12a4"])assert.match(invalidFields(code,"","match"),/4 位数字/);
assert.equal(ROOM_TYPES.match.limit,5);
assert.equal(ROOM_TYPES.duel.limit,10);
assert.equal(sameRoomCode({kind:"match",code:"0368"},{kind:"duel",code:"0368"}),false);
const parties=examples(now,"match");
assert.ok(parties.length>1 && parties.every(r=>r.kind==="match" && /^[0-9]{4}$/.test(r.code) && r.players>0 && r.players<=5));
assert.equal(ranked(parties.filter(hasSpace),"players")[0].players,4);
for(const kind of ["match","duel"]) {
  const limit=ROOM_TYPES[kind].limit;
  const full={...examples(now,kind)[0],players:limit,mine:true};
  const guest={...full,mine:false};
  const open={...guest,players:limit-1};
  assert.deepEqual(roomLists([guest],now),{rooms:[],ownedFull:[],recent:[]});
  assert.deepEqual(roomLists([full],now),{rooms:[],ownedFull:[full],recent:[]});
  assert.deepEqual(roomLists([open],now),{rooms:[open],ownedFull:[],recent:[]});
  assert.deepEqual(roomLists([full],full.expiresAt),{rooms:[],ownedFull:[],recent:[full]});
}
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
