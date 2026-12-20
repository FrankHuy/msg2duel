import { ROOM_TYPES, isRoomKind, conflictMessage, LIFETIME, canRecover, invalidChannel, invalidFields, ranked, hasSpace, roomLists } from "../lib/rooms";
import type { Room, RoomKind, Action } from "../lib/rooms";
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
        memory=Array.isArray(parsed) ? parsed.filter(r=>r && typeof r.code==="string" && typeof r.yy==="string" && typeof r.id==="string" && r.mine===true)
          .map(r=>({...r,kind:isRoomKind(r.kind)?r.kind:"duel"})) : [];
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
    const exists=(code:string,kind:RoomKind)=>rows.some(r=>r.kind===kind && r.code===code && r.expiresAt>now);
    const duplicate=(kind:RoomKind)=>new RoomError(conflictMessage(kind),409);
    const gone=()=>new RoomError("这个房间已结束",410);
    const uid=()=>globalThis.crypto?.randomUUID?.() ?? (String(now)+"-"+Math.random().toString(36).slice(2));
    if(input.action==="create") {
      const code=input.code.trim(), yy=input.yy?.trim() ?? "";
      const kind=input.kind ?? "duel";
      if(!isRoomKind(kind)) throw new RoomError("未知的房间类型",400);
      const problem=invalidFields(code,yy,kind);
      if(problem) throw new RoomError(problem,400);
      if(exists(code,kind)) throw duplicate(kind);
      const room={id:uid(),kind,code,yy,players:1,mine:true,createdAt:now,expiresAt:now+LIFETIME,heat:0,closed:false};
      save([room,...rows]);return {now,room};
    }
    const old=rows.find(r=>r.id===input.id);
    if(!old) throw gone();
    const room={...old};
    const {limit}=ROOM_TYPES[room.kind];
    if (input.action==="restore") {
      if(!canRecover(old,now)) throw new RoomError("已超过恢复期限或房间已恢复",410);
      if(exists(old.code,old.kind)) throw duplicate(old.kind);
      const players=input.players ?? old.players;
      const yy=input.yy?.trim() ?? old.yy;
      if(!Number.isInteger(players) || players<1 || players>limit) throw new RoomError("人数应为 1 至 "+limit+" 人",400);
      if(invalidChannel(yy)) throw new RoomError(invalidChannel(yy),400);
      Object.assign(room,{id:uid(),heat:0,yy,players,closed:false,createdAt:now,expiresAt:now+LIFETIME});
    } else {
      if(old.expiresAt<=now) throw gone();
      switch(input.action) {
        case "players":room.players=Math.max(1,Math.min(limit,old.players+input.delta));break;
        case "close":room.expiresAt=now;room.closed=true;break;
        case "renew":room.expiresAt=now+LIFETIME;break;
        case "channel":room.yy=input.yy.trim();break;
        case "hit":
          if(!hasSpace(room)) throw new RoomError("房间已满员，请选择其他房间",409);
          room.heat++;
          break;
      }
    }
    save([room,...rows.filter(x=>x.id!==old.id)]);
    return {room,now,id:room.id,heat:room.heat,expiresAt:room.expiresAt};
  }
  return {
    local:true,onlineUrl,
    read:async()=>{
      const now=Date.now();
      const lists=roomLists(readRows(now),now);
      return {...lists,rooms:ranked(lists.rooms,"hot"),now,signedIn:false};
    },
    write:async(input:Action)=>change(input)
  };
}
