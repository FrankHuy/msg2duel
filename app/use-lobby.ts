"use client";
import {useCallback, useEffect, useRef, useState} from "react";
import type {Action, Room, RoomKind} from "../lib/rooms";
import {examples, ROOM_TYPES, isRoomKind, canRecover, hasSpace} from "../lib/rooms";
import {copyText, loadValue, RoomError, saveValue} from "../lib/transport";
import type {Transport} from "../lib/transport";

type Toast = {message: string, error?: boolean, id: number};
export type Layer = "create" | "mine" | "help" | "phone" | "end" | "manual" | "channel" | "restore" | null;
export type MyTab = "current" | "recent" | "copies";
export type HistoryItem = Pick<Room,"id" | "kind" | "code" | "yy" | "example" | "avatar" | "expiresAt">;
export function useLobby(connection:Transport) {
  const [kind,setKind] = useState<RoomKind>(()=>{
    const mode=new URLSearchParams(location.search).get("mode");
    return isRoomKind(mode) ? mode : connection.local ? "match" : "duel";
  });
  const selectKind=(next:RoomKind)=>{
    if(next===kind) return;
    setKind(next);
    if(location.protocol==="file:") return;
    const url=new URL(location.href);
    url.searchParams.set("mode",next);
    window.history.replaceState(null,"",url);
  };
  const [real,setReal] = useState<Room[]>([]);
  const [demo,setDemo] = useState<Room[]>([]);
  const [history,setHistory] = useState<HistoryItem[]>([]);
  const [signedIn,setSignedIn] = useState(false);
  const [ready,setReady] = useState(false);
  const [syncing,setSyncing] = useState(false);
  const [problem,setProblem] = useState("");
  const [now,setNow] = useState(0);
  const [toast,setToast] = useState<Toast | null>(null);
  const [manual,setManual] = useState({value:"",label:""});
  const [layer,setLayer] = useState<Layer>(null);
  const [mark,setMark] = useState("");
  const [busy,setBusy] = useState(false);
  const [selected,setSelected] = useState<Room | null>(null);
  const [myTab,setMyTab] = useState<MyTab>("current");
  const [error,setError] = useState("");
  const seq = useRef(0);
  const writes = useRef(0);
  const offset = useRef(0);
  const mayShowDemo = useRef(true);
  const busyRef = useRef(false);
  const toastId = useRef(0);
  const liveRef = useRef(true);
  const copyNumber = useRef(0);
  const adjustments = useRef(new Map<string,{pending:number,display:number}>());
  const notice = useCallback((message:string, error=false) => {
    setToast({message,error,id:++toastId.current});
  },[]);
  useEffect(()=>{
    if(!toast) return;
    const t = window.setTimeout(()=>setToast(null),toast.error ? 4200 : 2450);
    return ()=>window.clearTimeout(t);
  },[toast]);
  useEffect(()=>{
    if(!mark) return;
    const t = window.setTimeout(()=>setMark(""),1900);
    return ()=>window.clearTimeout(t);
  },[mark,toast]);
  const open = useCallback((next:Layer)=>{
    setError("");
    setLayer(next);
  },[]);
  const showExamples = (show:boolean)=>{
    saveValue("hideExamples."+kind,!show);
    const fresh=show ? examples(Date.now()+offset.current,kind) : [];
    setDemo(old=>[...old.filter(r=>r.kind!==kind),...fresh]);
  };
  const synchronize = useCallback(async (byHand=false)=>{
    if(writes.current && !byHand) return;
    const id = ++seq.current;
    if(byHand) setSyncing(true);
    const started = Date.now();
    try {
      const result = await connection.read();
      if(!liveRef.current || id!==seq.current || writes.current>0) return;
      const finished=Date.now();
      offset.current = result.now - finished + Math.min((finished-started)/2,650);
      const timestamp=finished+offset.current;
      setNow(timestamp);
      setProblem("");
      setSignedIn(result.signedIn);
      const records=[...result.rooms,...(result.ownedFull ?? []),...result.recent];
      setReal(records);
      if(mayShowDemo.current && (connection.local || new URLSearchParams(location.search).get("demo")==="1")) {
        const modes:RoomKind[]=["duel","match"];
        setDemo(modes.flatMap(mode=>records.some(r=>r.kind===mode) || loadValue("hideExamples."+mode,false) ? [] : examples(timestamp,mode)));
      } else if(result.rooms.length) {
        const occupiedKinds=new Set(result.rooms.map(r=>r.kind));
        setDemo(old=>old.length ? old.filter(r=>!occupiedKinds.has(r.kind)) : old);
      }
      mayShowDemo.current=false;
      if(byHand) notice("房间列表已刷新");
    } catch(e) {
      if(liveRef.current && seq.current===id) setProblem(e instanceof Error ? e.message : "暂时无法连接大厅");
    } finally {
      if(liveRef.current && seq.current===id) setReady(true);
      if(liveRef.current && byHand) setSyncing(false);
    }
  },[connection,notice]);

  useEffect(()=>{
    liveRef.current=true;
    const clock = ()=>setNow(Date.now()+offset.current);
    const update=()=>{if(document.visibilityState!=="hidden"){clock(); void synchronize();}};
    clock();
    const stored=loadValue<HistoryItem[]>("recent",[]);
    if(Array.isArray(stored)) setHistory(stored.filter(r=>typeof r?.code==="string" && typeof r.id==="string")
      .slice(0,20).map(r=>({...r,kind:isRoomKind(r.kind)?r.kind:"duel"})));
    void synchronize();
    const tick = window.setInterval(clock,500);
    const poll = window.setInterval(update,10000);
    const fromStorage=(event:StorageEvent)=>{if(event.key==="ms2.updated" || event.key==="ms2.preview") update();};
    window.addEventListener("storage",fromStorage);
    document.addEventListener("visibilitychange",update);
    const onPageShow=(e:PageTransitionEvent)=>{if(e.persisted) update();};
    window.addEventListener("pageshow",onPageShow);
    window.addEventListener("online",update);
    return ()=>{
      liveRef.current=false; ++seq.current;
      window.clearInterval(tick); window.clearInterval(poll);
      window.removeEventListener("storage",fromStorage);
      document.removeEventListener("visibilitychange",update);
      window.removeEventListener("pageshow",onPageShow);
      window.removeEventListener("online",update);
    };
  },[synchronize]);

  const active = real.filter(r=>r.expiresAt>now);
  const myRooms = active.filter(r=>r.mine).sort((a,b)=>b.createdAt-a.createdAt);
  const recent = real.filter(r=>canRecover(r,now)).sort((a,b)=>b.expiresAt-a.expiresAt);
  const openMine=(tab?:MyTab)=>{
    setMyTab(tab ?? (!myRooms.length && recent.length?"recent":"current"));
    open("mine");
  };
  const edit=(r:Room,action:"channel"|"restore"|"end")=>{
    setSelected(r);
    open(action);
  };
  // Apply the same visibility rule to pending +/- edits, examples and the next poll.
  const openRooms = active.filter(hasSpace);
  const liveKinds = new Set(openRooms.map(r=>r.kind));
  const sampleMode = !liveKinds.has(kind) && demo.some(r=>r.kind===kind);
  const availableRooms = [...openRooms,...demo.filter(r=>hasSpace(r) && r.expiresAt>now && !liveKinds.has(r.kind))];
  const list = availableRooms.filter(r=>r.kind===kind);
  const transfer = async (value:string,label:string,success:string)=>{
    if(await copyText(value)) return notice(success);
    setManual({value,label});
    open("manual");
  };
  const remember = (r:Room)=>{
    const next = {id:r.id,kind:r.kind,code:r.code,yy:r.yy,example:r.example,avatar:r.avatar,expiresAt:r.expiresAt};
    setHistory(old=>{
      const updated=[next,...old.filter(x=>x.id!==r.id)].slice(0,20);
      saveValue("recent",updated);
      return updated;
    });
  };
  const clearHistory=()=>{setHistory([]);saveValue("recent",[]);};
  const hit = async (room:Room)=>{
    if(!hasSpace(room)) return;
    const label=ROOM_TYPES[room.kind].codeLabel;
    if (room.expiresAt<=Date.now()+offset.current) {
      notice("房间已到期，请选择其他房间",true);
      void synchronize();
      return;
    }
    const instance = ++copyNumber.current;
    const copied = copyText(room.code);
    let counted = true;
    let unavailable = false;
    if (room.example) {
      setDemo(old=>old.map(r=>r.id===room.id?{...r,heat:r.heat+1}:r));
    } else {
      ++seq.current;
      ++writes.current;
      try {
        const change = await connection.write({action:"hit",id:room.id});
        setReal(old=>old.map(r=>r.id===room.id ? {...r,heat:Math.max(r.heat,change.heat ?? 0),
          expiresAt:Math.max(r.expiresAt,change.expiresAt ?? 0)} : r));
        saveValue("updated",Date.now());
      } catch(e) {
        if(e instanceof RoomError && (e.status===409 || e.status===410)){
          unavailable=true;
          setReal(old=>old.filter(r=>r.id!==room.id || r.mine).map(r=>
            r.id===room.id && e.status===409 ? {...r,players:ROOM_TYPES[r.kind].limit} : r));
          if(instance===copyNumber.current) notice(e.message,true);
          return;
        }
        counted = false;
      } finally {
        --writes.current; ++seq.current;
        if(unavailable) void synchronize();
      }
    }
    const ok=await copied;
    if (instance!==copyNumber.current) return;
    if(!ok) {
      setManual({value:room.code,label});
      open("manual");
      return;
    }
    remember(room);
    setMark(room.id);
    if(!counted) notice("已复制，热度未能同步，请稍后刷新",true);
    else if(room.example) notice("已复制示例"+label+"，热度 +1");
    else if(room.kind==="match") notice("已复制房间号 "+room.code+"，请在游戏内加入");
    else notice("已复制约战码，请在游戏内使用");
  };
  // Display each tap immediately. Group taps that arrive while the previous delta
  // is in flight and send them in order, even on a slow mobile connection.
  const step = async (room:Room,delta:1|-1)=>{
    const queue=adjustments.current;
    const current=queue.get(room.id);
    const next=(current?.display ?? room.players)+delta;
    if(next<1 || next>ROOM_TYPES[room.kind].limit || room.expiresAt<=Date.now()+offset.current) return;
    function show(players:number) {
      setReal(old=>old.map(r=>r.id===room.id?{...r,players}:r));
    }
    show(next);
    if(current) {current.pending+=delta; current.display=next; return;}
    const task={pending:Number(delta),display:next};
    queue.set(room.id,task);
    ++writes.current; ++seq.current;
    let failed=false;
    let confirmed=room.players;
    try{
      while(task.pending!==0) {
        const delta=task.pending;
        task.pending=0;
        const result=await connection.write({action:"players",id:room.id,delta});
        if(result.room) confirmed=result.room.players;
      }
      show(confirmed);
      const full=confirmed>=ROOM_TYPES[room.kind].limit;
      if(full && hasSpace(room)) notice("已满员，房间已从大厅隐藏");
      if(!full && !hasSpace(room)) notice("已有空位，房间已重新展示");
      saveValue("updated", Date.now());
    }catch(e){
      failed=true;
      show(confirmed);
      notice(e instanceof Error ? e.message : "人数更新失败，请刷新后重试",true);
    }finally{
      --writes.current; ++seq.current;
      queue.delete(room.id);
      if(failed) void synchronize();
    }
  };
  const modify = async (input:Action) => {
    if (busyRef.current) return false;
    busyRef.current=true;
    ++seq.current; ++writes.current;
    setBusy(true); setError("");
    try {
      const change = await connection.write(input);
      const r = change.room;
      if(r) {
        setNow(change.now);
        offset.current=change.now-Date.now();
        const pendingPlayers=adjustments.current.get(r.id)?.display;
        setReal(old=>{
          const prev=old.find(x=>x.id===r.id);
          const latest={...r,players:pendingPlayers ?? r.players,heat:Math.max(prev?.heat ?? 0,r.heat)};
          return [latest,...old.filter(x=>x.id!==r.id && (input.action!=="restore" || x.id!==input.id))];
        });
        mayShowDemo.current=false;
        setDemo(old=>old.filter(item=>item.kind!==r.kind));
        if(input.action==="create" || input.action==="restore"){
          selectKind(r.kind);
          setLayer(null); notice(!hasSpace(r) ? "房间已恢复，满员时仅在我的房间显示" :
            input.action==="restore" ? "房间已恢复，重新计时 5 分钟" :
            r.kind==="match" ? "已创建 "+r.code+"，请在 5 分钟内续约" : "发布成功，请在 5 分钟内续约");
        } else if(input.action==="close"){
          setLayer(null); notice("房间已结束，2 小时内可恢复");
        } else if(input.action==="channel"){
          setLayer(null); notice(r.yy ? "YY 频道已更新" : "YY 频道已移除");
        } else if(input.action==="renew") notice("续约成功，等待时间已重置为 5 分钟");
      }
      saveValue("updated",Date.now());
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "操作未完成，请重试";
      if(input.action==="create" || input.action==="restore" || input.action==="channel") setError(msg);
      else {
        if(e instanceof RoomError && e.status===410) {
          setReal(old=>old.filter(r=>r.id!==input.id));
          setLayer(null);
        }
        notice(msg,true);
      }
      return false;
    } finally {
      busyRef.current=false; --writes.current; ++seq.current; setBusy(false);
      void synchronize();
    }
  };
  return {kind,selectKind,active,availableRooms,now,ready,problem,layer,open,list,myRooms,sampleMode,selected,manual,toast,notice,
    signedIn,syncing,synchronize,transfer,modify,hit,busy,mark,showExamples,step,edit,
    history,clearHistory,error,setError,recent,openMine,myTab,setMyTab};
}
export type LobbyState = ReturnType<typeof useLobby>;
