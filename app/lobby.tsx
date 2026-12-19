"use client";
import {useState} from "react";
import {BookOpen, CircleAlert, CircleCheck, Clock3, Flag, Info, ListFilter, Plus,
  History, RefreshCw, Search, SearchX, Smartphone, Swords, Users, X} from "lucide-react";
import type {Transport} from "../lib/transport";
import {ranked} from "../lib/rooms";
import type {Order} from "../lib/rooms";
import {useLobby} from "./use-lobby";
import {Fire, HostActions, RoomLine, Timer} from "./pieces";
import {Panels} from "./panels";

export default function Lobby({connection}:{connection:Transport}) {
  const s=useLobby(connection);
  const [order,setOrder] = useState<Order>("hot");
  const [query,setQuery] = useState("");
  const [voice,setVoice] = useState(false);
  const normalized=query.trim().toLowerCase();
  const sorted=ranked(s.list,order);
  const visible=sorted.filter(r=>(!voice || !!r.yy) && (!normalized || r.code.toLowerCase().includes(normalized) || r.yy.toLowerCase().includes(normalized)));
  const reset=()=>{setQuery("");setVoice(false);};
  const create=()=>s.open("create");
  const mainRoom=s.myRooms[0];
  const lastRoom=s.recent.find(r=>!s.list.some(l=>l.code===r.code && !l.example));
  const demoLabel=s.sampleMode && s.list.length>0;
  const local=connection.local===true;
  return <>
    <header className="top">
      <div className="wrap head-wrap">
        <div className="brand" aria-label="梦三国2">
          <span className="crest" aria-hidden="true"/>
          <span className="wordmark">梦三国<span>2</span></span>
          {local && <span className="local-note">单机预览</span>}
        </div>
        <nav aria-label="常用操作">
          <button className="plain mine-link" onClick={()=>s.openMine()}><Swords/><span>我的约战</span>{s.myRooms.length>0 && <span className="count">{s.myRooms.length}</span>}</button>
          <span className="nav-divider"/>
          <button className="plain phone-link" onClick={()=>s.open("phone")} aria-label="手机访问"><Smartphone/><span>手机访问</span></button>
          <button className="plain help-link" onClick={()=>s.open("help")} aria-label="使用说明"><BookOpen/><span>使用说明</span></button>
        </nav>
      </div>
    </header>
    <main className="wrap">
      <section className="banner" aria-labelledby="welcome-title">
        <div className="banner-copy">
          <div className="hero-title"><h1 id="welcome-title">约战大厅</h1><span className="seal" aria-hidden="true">集结</span></div>
          <p>复制约战码，在游戏内加入房间</p>
          <button className="btn primary publish" onClick={create}><Plus strokeWidth={2.5} size={21}/>发布约战</button>
        </div>
      </section>

      {mainRoom && <section className="host-strip" aria-label="管理我的约战">
        <div className="host-status"><Flag size={18}/><b>我的约战</b>
          <span className="host-code truncate" title={mainRoom.code}>{mainRoom.code}</span>
          {s.myRooms.length>1 && <button className="plain more-mine" onClick={()=>s.openMine()}>共 {s.myRooms.length} 间</button>}
        </div>
        <Timer room={mainRoom} now={s.now}/><HostActions room={mainRoom} state={s}/>
      </section>}
      {!mainRoom && lastRoom && <section className="recovery-strip" aria-label="近期失效约战">
        <div><History size={18}/><span>我的约战</span><b className="truncate">{lastRoom.code}</b><span>已{lastRoom.closed?"结束":"到期"}</span></div>
        <div><button className="plain" onClick={()=>s.openMine("recent")}>近期失效 ({s.recent.length})</button>
          <button className="btn quiet" onClick={()=>s.edit(lastRoom,"restore")}>恢复约战</button></div>
      </section>}

      <section className="rooms" aria-label="约战房间">
        <div className="tools">
          <div className="sorters" role="group" aria-label="房间排序">
            <button className="plain sort" aria-pressed={order==="hot"} onClick={()=>setOrder("hot")}><Fire/><span>热度<span className="sort-suffix">排行</span></span></button>
            <button className="plain sort" aria-pressed={order==="players"} onClick={()=>setOrder("players")}><Users/><span>人数<span className="sort-suffix">排行</span></span></button>
            <button className="plain sort" aria-pressed={order==="new"} onClick={()=>setOrder("new")}><Clock3/><span>最新<span className="sort-suffix">发布</span></span></button>
            {demoLabel && <button className="sample-tag plain" title="示例房间仅用于体验。点击隐藏示例" onClick={()=>s.showExamples(false)}>示例房间<X size={13}/></button>}
          </div>
          <div className="utilities">
            <button type="button" role="switch" aria-checked={voice} aria-label="只看有 YY 的房间" className="plain only-yy" onClick={()=>setVoice(!voice)}>
              <span className="switch-track" aria-hidden="true"/><span>只看有 YY</span>
            </button>
            <div className="search">
              <Search size={18} aria-hidden="true"/>
              <input type="search" placeholder="搜索约战码 / YY 频道" aria-label="搜索约战码或 YY 频道" value={query}
                onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Escape")setQuery("");}} maxLength={64} autoComplete="off" spellCheck={false}/>
              {query && <button className="plain clear" aria-label="清空搜索" onClick={()=>setQuery("")}><X size={15}/></button>}
            </div>
            <button className="refresh plain" title="刷新房间" aria-label="刷新房间" disabled={s.syncing} onClick={()=>void s.synchronize(true)}>
              <RefreshCw className={s.syncing?"spin":""} size={17}/>
            </button>
          </div>
        </div>
        {s.problem && <div className="offline-warning" role="status"><CircleAlert size={18}/><span>{s.problem}</span><button className="plain" onClick={()=>void s.synchronize(true)}>重试</button></div>}
        <div className="room-table" role="table" aria-label={s.sampleMode?"约战房间示例":"约战房间列表"}>
          <div role="row" className="column-head grid-line">
            <span role="columnheader">{order==="new"?"序号":"排名"}</span>
            <span role="columnheader">约战码</span>
            <span role="columnheader">YY 频道</span>
            <span role="columnheader" title="由房主手动维护，点击不占位">房间人数</span>
            <span role="columnheader" title="点击房间或复制约战码一次，热度加一" className="heat-help">热度<Info size={14}/></span>
            <span role="columnheader">剩余时间</span>
            <span role="columnheader">操作</span>
          </div>
          {!s.ready && <div className="empty" role="row"><div role="cell"><RefreshCw className="spin"/>正在加载房间…</div></div>}
          {s.ready && visible.map((r,i)=><RoomLine key={r.id} room={r} rank={i+1} hot={order!=="new"} state={s}/>)}
          {s.ready && !visible.length && <div className="empty" role="row">
            {s.list.length>0 ? <div role="cell">
              <SearchX/><strong>没有找到符合条件的房间</strong><button className="btn quiet" onClick={reset}><ListFilter size={16}/>清空筛选</button>
            </div> : s.problem ? <div role="cell">
              <CircleAlert/><strong>暂时无法连接大厅</strong><button className="btn quiet" onClick={()=>void s.synchronize(true)}>重新连接</button>
            </div> : <div role="cell">
              <Swords/><strong>{s.sampleMode?"示例房间已到期":"暂时没有开放的约战"}</strong>
              <p>{s.sampleMode?"重新加载，即可继续体验排序和复制。":"发起约战，等队友来集合。"}</p>
              <div className="empty-actions"><button className="btn quiet" onClick={create}><Plus size={17}/>发布约战</button>
              <button className="plain" onClick={()=>{reset();s.showExamples(true);}}>{s.sampleMode?"重新加载示例":"查看示例房间"}</button></div>
            </div>}
          </div>}
        </div>
        {s.ready && visible.length>0 && <div className="board-foot">
          <span>共 {visible.length} 个{demoLabel?"示例":""}房间</span>
          <span>{demoLabel?"示例约战码仅供体验，发布后将隐藏示例":"人数由房主更新，点击房间只增加热度"}</span>
        </div>}
      </section>
    </main>
    <footer className="wrap"><span>梦三国2 · 玩家约战工具</span><button className="plain" onClick={()=>s.open("help")}>约战规则</button></footer>
    <Panels state={s} local={local} onlineUrl={connection.onlineUrl} afterCreate={()=>{reset();setOrder("hot"); window.scrollTo({top:0,behavior:"smooth"});}}/>
    <div className="announcement" aria-live="polite" aria-atomic="true">
      {s.toast && <div key={s.toast.id} className={"toast"+(s.toast.error?" warn":"")}>
        {s.toast.error?<CircleAlert size={19}/>:<CircleCheck size={19}/>}<span>{s.toast.message}</span>
      </div>}
    </div>
  </>;
}
