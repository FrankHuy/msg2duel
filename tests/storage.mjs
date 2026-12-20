import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {DatabaseSync} from "node:sqlite";
import {build} from "esbuild";

// Verify the upgrade with a four-digit duel from the previous schema, without
// touching a local or remote D1 database.
const memory = new DatabaseSync(":memory:");
memory.exec(await readFile("migrations/0001_rooms.sql","utf8"));
memory.exec("INSERT INTO rooms(id,code,host,players,created_at,expires_at) VALUES('original','0368','host',9,0,300000)");
memory.exec(await readFile("migrations/0002_room_kind.sql","utf8"));
const old=memory.prepare("SELECT * FROM rooms WHERE id='original'").get();
assert.equal(old.code,"0368");
assert.equal(old.kind,"duel");
assert.equal(old.players,9);
const add=memory.prepare("INSERT INTO rooms(id,kind,code,host,players,created_at,expires_at) VALUES(?,?,?,'host',?,0,300000)");
add.run("new","match","0368",5);
assert.throws(()=>add.run("long","match","12345",1),/CHECK/);
assert.throws(()=>add.run("letters","match","a345",1),/CHECK/);
assert.throws(()=>add.run("invalid","match","1234",6),/CHECK/);
assert.throws(()=>memory.exec("UPDATE rooms SET players=6 WHERE id='new'"),/CHECK/);
memory.close();

const bundle=await build({entryPoints:["scripts/offline-store.ts"],bundle:true,platform:"node",format:"esm",write:false});
const {localTransport}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
const originalClock=Date.now;
let clock=originalClock();
Date.now=()=>clock;
try {
  const local=localTransport();
  const create={action:"create",code:"0368",kind:"match"};
  const {room}=await local.write(create);
  await assert.rejects(local.write({...create,code:"368"}),/4 位数字/);
  await assert.rejects(local.write(create),/房间号/);
  await local.write({...create,kind:"duel"});
  assert.equal((await local.read()).rooms.length,2);
  assert.equal((await local.write({action:"players",id:room.id,delta:7})).room.players,5);
  const full=await local.read();
  assert.deepEqual(full.rooms.map(r=>r.kind),["duel"]);
  assert.deepEqual(full.ownedFull.map(r=>r.id),[room.id]);
  await assert.rejects(local.write({action:"hit",id:room.id}),/已满员/);
  await local.write({action:"players",id:room.id,delta:-1});
  assert.equal((await local.read()).rooms.length,2);
  const picked=await local.write({action:"hit",id:room.id});
  assert.equal(picked.room.players,4);
  assert.equal(picked.heat,1);
  clock+=300000;
  await assert.rejects(local.write({action:"restore",id:room.id,players:6}),/5 人/);
  const restored=(await local.write({action:"restore",id:room.id,players:2,yy:"0098"})).room;
  assert.equal(restored.code,"0368");
  assert.equal(restored.kind,"match");
  assert.equal(restored.players,2);
  assert.equal(restored.yy,"0098");
  assert.equal(restored.heat,0);
  clock=restored.expiresAt+7199999;
  assert.equal((await local.read()).recent.length,1);
  clock++;
  assert.equal((await local.read()).recent.length,0);
  await assert.rejects(local.write({action:"restore",id:restored.id}));
} finally {
  Date.now=originalClock;
}
console.log("Passed. Legacy four-digit duels preserved, five-player SQL limits and offline restore window.");
