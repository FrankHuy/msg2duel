import { Check, Clock3, Copy, Headphones, LogIn, Minus, Plus, Pencil, RotateCw, UserRound, Users, X } from "lucide-react";
import { ROOM_TYPES, clockLabel, portraitNumber } from "../lib/rooms";
import type { Room } from "../lib/rooms";
import type { LobbyState } from "./use-lobby";

export function Fire({className=""}:{className?:string}) {
  return <svg className={"fire "+className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12.9 1.2c.6 5-3.6 6.2-3.4 10.4-1.6-1-2.3-2.6-2.2-4.5C4.6 9.3 3 12.1 3.1 15.2 3.3 20.1 7.4 23 12 23c5.2 0 9-3.6 9-8.6 0-2.1-.9-4.6-2.6-6.7-.2 1.4-.9 2.5-1.9 3C17.7 6.9 15.7 3.1 12.9 1.2Z"/>
    <path className="ember" d="M12.4 12.1c-.3 3.5-3.7 4.7-3.7 7.6 0 1.9 1.4 3.2 3.4 3.2 2.1 0 3.7-1.3 3.7-3.6 0-2.2-1.6-5.2-3.4-7.2Z"/>
  </svg>;
}

export function Portrait({room}:{room:Room}) {
  const index = portraitNumber(room);
  return <span aria-hidden="true" className="portrait" style={{backgroundPosition:(index%3*50)+"% "+(Math.floor(index/3)*50)+"%"}}/>;
}

export function Timer({room,now}:{room:Room,now:number}) {
  const remaining=room.expiresAt-now;
  return <span title="房间剩余有效时间" className={"timer"+(remaining<=60000?" urgent":"")}>
    <Clock3 size={16} aria-hidden="true"/><span>{clockLabel(remaining)}</span>
  </span>;
}

function Rank({place,hot}:{place:number,hot:boolean}) {
  return <span className="rank" role="cell">
    {hot && place<4 ? <span className={"medal medal-"+place}>
      <svg viewBox="0 0 32 34" aria-hidden="true">
        <path fill="currentColor" d="M2 4.3 8.6 6 16 .8 23.4 6 30 4.3l-2.9 18L16 32.6 4.9 22.3z"/>
        <path fill="white" opacity=".33" d="m2 4.3 6.6 1.6L16 .8l7.4 5.1L30 4.3l-4.9 5.9L16 6l-9.1 4.2z"/>
        <path fill="black" opacity=".17" d="m2 4.3 4.9 5.9.8 10.6L16 32.6 4.9 22.3zm28 0-4.9 5.9-.8 10.6L16 32.6l11.1-10.3z"/>
      </svg><b>{place}</b>
    </span> : <span>{place}</span>}
  </span>;
}

export function RoomLine({room,rank,hot,state}:{room:Room,rank:number,hot:boolean,state:LobbyState}) {
  const marked=state.mark===room.id;
  const match=room.kind==="match";
  const {limit,codeLabel}=ROOM_TYPES[room.kind];
  const full=room.players>=limit;
  const join=match && !full;
  const tap=()=>void state.hit(room);
  return <div className={"room-line grid-line"+(marked?" chosen":"")} role="row"
    onClick={(e)=>{if(!(e.target as Element).closest("button") && !window.getSelection()?.toString()) tap();}}>
    <Rank place={rank} hot={hot}/>
    <div role="cell" className="code-cell">
      <Portrait room={room}/>
      <span title={room.code} className={"code"+(room.code.length>12?" long":room.code.length>7?" medium":"")}>{room.code}</span>
      {room.mine && <span className="owner-label">我的</span>}
    </div>
    <div role="cell" className="voice-cell">{room.yy ?
      <button className="channel plain" aria-label={"复制 YY 频道 "+room.yy} title={"复制 YY 频道 "+room.yy}
        onClick={()=>void state.transfer(room.yy,"YY 频道","已复制 YY 频道号")}>
        <Headphones size={17} aria-hidden="true"/><span className="mobile-prefix">YY </span><span className="truncate">{room.yy}</span>
      </button> : <span className="no-channel" aria-label="未填写 YY 频道"><span className="desktop-only">—</span><span className="mobile-prefix">无 YY</span></span>}
    </div>
    <span role="cell" className={"occupancy"+(full?" full":"")+(match?" party-size":"")} title={full?"已满员":"由房主手动更新"}>
      {!match && <Users size={17}/>}<span><b>{room.players}</b><span className="capacity">/{limit}</span></span>
      {match && !full && <span className="slots" aria-hidden="true">
        {Array.from({length:limit},(_,i)=><UserRound key={i} size={14} className={i<room.players?"filled":""}/>)}
      </span>}
      {full && <span className="full-text">满员</span>}
    </span>
    <span role="cell" className="heat"><Fire/>{room.heat.toLocaleString("zh-CN")}</span>
    <div role="cell" className="time-cell"><Timer room={room} now={state.now}/></div>
    <div role="cell" className="take-cell">
      <button onClick={tap} className={"btn take"+(marked?" success":"")} aria-label={(join?"加入房间 ":"复制"+codeLabel+" ")+room.code}
        title={match?(full?"房间已满，仍可复制房间号":"复制房间号，在游戏内加入"):"复制约战码"}>
        {marked ? <Check size={17}/> : join ? <LogIn size={16}/> : <Copy size={16}/>}
        <span>{marked?"已复制":join?<>加入<span className="wide-copy">房间</span></>:<>复制<span className="wide-copy">{match?"房号":"约战码"}</span></>}</span>
      </button>
    </div>
  </div>;
}

export function Counter({value,limit,onChange,disabled=false}:{value:number,limit:number,onChange:(delta:1|-1)=>void,disabled?:boolean}){
  return <div role="group" aria-label="房间人数" className="counter">
    <button className="plain" type="button" aria-label="减少一人" title="减少一人" disabled={disabled || value<=1} onClick={()=>onChange(-1)}><Minus size={16}/></button>
    <output aria-live="polite"><b>{value}</b><span>/{limit}</span></output>
    <button className="plain" type="button" aria-label="增加一人" title="增加一人" disabled={disabled || value>=limit} onClick={()=>onChange(1)}><Plus size={16}/></button>
  </div>;
}

export function HostActions({room,state}:{room:Room,state:LobbyState}) {
  return <>
    <div className="manage-info">
      <span className="count-label">人数</span>
      <Counter value={room.players} limit={ROOM_TYPES[room.kind].limit} disabled={state.busy} onChange={delta=>void state.step(room,delta)}/>
      <button className="plain edit-channel" disabled={state.busy} onClick={()=>state.edit(room,"channel")}
        title={room.yy?"修改 YY 频道 "+room.yy:"添加 YY 频道"} aria-label={room.yy?"修改 YY 频道":"添加 YY 频道"}>
        <Headphones size={17}/><span className="truncate">{room.yy?"YY "+room.yy:"添加 YY 频道"}</span>{room.yy && <Pencil size={14}/>}
      </button>
    </div>
    <div className="host-actions">
      <button className="btn renew" title="从现在重新计时 5 分钟" disabled={state.busy} onClick={()=>void state.modify({action:"renew",id:room.id})}><RotateCw size={16}/>重置等待时间</button>
      <button className="plain end" disabled={state.busy} onClick={()=>state.edit(room,"end")}><X size={16}/>{ROOM_TYPES[room.kind].end}</button>
    </div>
  </>;
}
