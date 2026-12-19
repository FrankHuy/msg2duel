import { CAPACITY, LIFETIME, canRecover, invalidChannel, invalidFields, ranked } from "../lib/rooms";
import type { Room, Action } from "../lib/rooms";
import { RoomError } from "../lib/transport";
import type { Transport, Change } from "../lib/transport";

// Included in the standalone HTML only. An online outage never switches the
// shared lobby to private records. Browser storage can be unavailable on file://.
export function localTransport(onlineUrl = ""):Transport {
  let memory:Room[]=[];
  let memoryOnly=false;
  function readRows(now:number) {
    if (!memoryOnly) {
      try {
        const raw=localStorage.getItem("ms2.preview");
        const parsed=raw?JSON.parse(raw):[];
        memory=Array.isArray(parsed) ? parsed.filter(r=>r && typeof r.code==="string" && typeof r.yy==="string" && typeof r.id==="string" && r.mine===true) : [];
      } catch { memoryOnly=true; }
    }
    return memory.filter(r=>r.expiresAt>now || canRecover(r,now));
  }
  function save(rows:Room[]) {
    memory=rows;
    if(!memoryOnly) {
      try {localStorage.setItem("ms2.preview",JSON.stringify(rows));}
      catch {memoryOnly=true;}
    }
  }
  function change(input:Action):Change {
    const now=Date.now();
    const rows=readRows(now);
    const exists=(code:string)=>rows.some(r=>r.code===code && r.expiresAt>now);
    const duplicate=()=>new RoomError("这个约战码已在大厅中，请勿重复发布",409);
    const gone=()=>new RoomError("这个约战已结束",410);
    const uid=()=>globalThis.crypto?.randomUUID?.() ?? (String(now)+"-"+Math.random().toString(36).slice(2));
    if(input.action==="create") {
      const code=input.code.trim(), yy=input.yy?.trim() ?? "";
      const problem=invalidFields(code,yy);
      if(problem) throw new RoomError(problem,400);
      if(exists(code)) throw duplicate();
      const room={id:uid(),code,yy,players:1,mine:true,createdAt:now,expiresAt:now+LIFETIME,heat:0,closed:false};
      save([room,...rows]);return {now,room};
    }
    const old=rows.find(r=>r.id===input.id);
    if(!old) throw gone();
    const room={...old};
    if (input.action==="restore") {
      if(!canRecover(old,now)) throw new RoomError("已超过恢复期限或此约战已恢复",410);
      if(exists(old.code)) throw duplicate();
      const players=input.players ?? old.players;
      const yy=input.yy?.trim() ?? old.yy;
      if(!Number.isInteger(players) || players<1 || players>CAPACITY) throw new RoomError("人数应为 1 至 10 人",400);
      if(invalidChannel(yy)) throw new RoomError(invalidChannel(yy),400);
      Object.assign(room,{id:uid(),heat:0,yy,players,closed:false,createdAt:now,expiresAt:now+LIFETIME});
    } else {
      if(old.expiresAt<=now) throw gone();
      switch(input.action) {
        case "players":room.players=Math.max(1,Math.min(CAPACITY,old.players+input.delta));break;
        case "close":room.expiresAt=now;room.closed=true;break;
        case "renew":room.expiresAt=now+LIFETIME;break;
        case "channel":room.yy=input.yy.trim();break;
        case "hit":room.heat++;break;
      }
    }
    save([room,...rows.filter(x=>x.id!==old.id)]);
    return {room,now,id:room.id,heat:room.heat,expiresAt:room.expiresAt};
  }
  return {
    local:true,onlineUrl,
    read:async()=>{
      const now=Date.now();
      const records=readRows(now);
      return {rooms:ranked(records.filter(r=>r.expiresAt>now),"hot"),
        recent:records.filter(r=>canRecover(r,now)),now,signedIn:false};
    },
    write:async(input:Action)=>change(input)
  };
}
