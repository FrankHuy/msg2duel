"use client";
import {useState} from "react";
import type {FormEvent} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {QRCodeSVG} from "qrcode.react";
import {BookOpen, Check, Clock3, Copy, Flag, Flame, Headphones, History, Info, Link2, LockKeyhole, Plus, Smartphone, Swords, TimerReset, Users, X} from "lucide-react";
import { CODE_LIMIT, YY_LIMIT, invalidFields, elapsed } from "../lib/rooms";
import type {LobbyState} from "./use-lobby";
import {Counter, HostActions, Portrait, Timer} from "./pieces";

function PublishForm({state:s,afterCreate}:{state:LobbyState,afterCreate:()=>void}) {
  const [code,setCode] = useState("");
  const [yy,setYY] = useState("");
  const codeError=s.error.includes("约战码");
  const submit=async(e:FormEvent)=>{
    e.preventDefault();
    const message=invalidFields(code,yy);
    if(message) {s.setError(message); return;}
    if(await s.modify({action:"create",code:code.trim(),yy:yy.trim()})) afterCreate();
  };
  return <form className="publish-form" onSubmit={submit} noValidate autoComplete="off">
    <label htmlFor="room-code">约战码 <span className="required">*</span></label>
    <input id="room-code" name="code" placeholder="输入游戏中的约战码" maxLength={CODE_LIMIT} value={code} required
      onChange={e=>{s.setError("");setCode(e.target.value);}} aria-describedby={codeError?"form-error":undefined}
      aria-invalid={codeError} autoCapitalize="none" spellCheck={false} enterKeyHint="next"/>
    {codeError && <div className="field-error" role="alert" id="form-error">{s.error}</div>}
    <label htmlFor="room-yy">YY 频道 <span className="optional">选填</span></label>
    <input id="room-yy" name="yy" placeholder="输入 YY 频道号" maxLength={YY_LIMIT} value={yy} inputMode="numeric"
      onChange={e=>{s.setError("");setYY(e.target.value);}} enterKeyHint="done"/>
    {s.error && !codeError && <div className="field-error" role="alert" id="form-error">{s.error}</div>}
    <div className="note"><TimerReset size={19}/><p>新房间默认 1/10 人，发布后可调整。每次约战有效 <b>5 分钟</b>，到期前可重置等待时间。</p></div>
    <button type="submit" className="btn primary block" disabled={s.busy}>{s.busy?"正在发布…":<><Plus size={20}/>发布约战</>}</button>
  </form>;
}

function EditForm({state:s,afterCreate}:{state:LobbyState,afterCreate:()=>void}) {
  const room=s.selected!;
  const restoring=s.layer==="restore";
  const [players,setPlayers]=useState(room.players);
  const [yy,setYY]=useState(room.yy);
  const available=restoring ? s.recent.some(r=>r.id===room.id) : s.myRooms.some(r=>r.id===room.id);
  const occupied=restoring && s.list.some(r=>!r.example && r.code===room.code);
  const problem = !available ? (restoring?"已超过恢复期限或房间已恢复":"房间已失效，请在“近期失效”里恢复") :
    occupied ? "此约战码已在大厅中，暂时无法恢复" : s.error;
  const submit=async(e:FormEvent)=>{
    e.preventDefault();
    if(!available || occupied) return;
    const issue=invalidFields(room.code,yy);
    if(issue) {s.setError(issue); return;}
    if(restoring){
      if(await s.modify({action:"restore",id:room.id,yy:yy.trim(),players})) afterCreate();
    } else await s.modify({action:"channel",id:room.id,yy:yy.trim()});
  };
  return <form className="edit-form" onSubmit={submit} noValidate autoComplete="off">
    <label htmlFor="original-code">约战码 <span className="optional">不可修改</span></label>
    <div className="fixed-code"><input id="original-code" readOnly value={room.code}/><LockKeyhole size={16}/></div>
    {restoring && <div className="edit-count"><span>房间人数</span><Counter value={players} onChange={delta=>setPlayers(v=>v+delta)} disabled={s.busy}/></div>}
    <label htmlFor="channel-value">YY 频道 <span className="optional">{restoring || room.yy ? "选填，留空可移除" : "选填"}</span></label>
    <input id="channel-value" inputMode="numeric" maxLength={YY_LIMIT} value={yy} onChange={e=>{s.setError("");setYY(e.target.value);}} placeholder="输入 YY 频道号" enterKeyHint="done"/>
    {problem && <div className="field-error" role="alert">{problem}</div>}
    {restoring ? <div className="note"><TimerReset size={19}/><p>沿用原约战码，人数和 YY 可按需修改。恢复后重新计时 <b>5 分钟</b>，热度从 0 开始。</p></div> :
      <p className="muted-line">更改频道不会重置房间的等待时间。</p>}
    <button className="btn primary block" type="submit" disabled={s.busy || !available || occupied || (!restoring && !room.yy && !yy.trim())}>
      {s.busy ? "正在保存…" : restoring ? "确认恢复" : !yy.trim() && room.yy ? "移除 YY 频道" : "保存频道"}
    </button>
  </form>;
}

function MyRooms({state:s,local}:{state:LobbyState,local:boolean}){
  const tab=s.myTab;
  return <div>
    <div className="subnav" role="group" aria-label="切换约战记录">
      <button className="plain" aria-pressed={tab==="current"} onClick={()=>s.setMyTab("current")}>进行中 ({s.myRooms.length})</button>
      <button className="plain" aria-pressed={tab==="recent"} onClick={()=>s.setMyTab("recent")}>近期失效 ({s.recent.length})</button>
      <button className="plain" aria-pressed={tab==="copies"} onClick={()=>s.setMyTab("copies")}>最近复制</button>
    </div>
    {tab==="current" ? <>
      {s.myRooms.length===0 ? <div className="panel-empty"><Swords/><strong>你还没有进行中的约战</strong>
        <button className="btn primary" onClick={()=>s.open("create")}><Plus size={18}/>发布约战</button></div> :
        <div className="owned-list">{s.myRooms.map(room=><div className="owned" key={room.id}>
          <div className="owned-title"><Portrait room={room}/><div className="owned-info">
            <b className="break-text">{room.code}</b>{room.yy && <span>YY {room.yy}</span>}
          </div><Timer room={room} now={s.now}/></div>
          <HostActions room={room} state={s}/>
        </div>)}</div>}
      <p className="muted-line">{local?"单机预览的记录只保存在当前浏览器。":s.signedIn?"当前账号可以管理自己发布的约战。":"请在发布约战的浏览器中管理房间。"}点击重置后重新计时 5 分钟。</p>
    </> : tab==="recent" ? <>
      <p className="archive-hint">仅显示最近 2 小时内到期或手动结束的约战。</p>
      {!s.recent.length ? <div className="panel-empty"><History/><strong>最近 2 小时没有失效的约战</strong></div> :
        <div className="archive">{s.recent.map(room=>{
          const occupied=s.list.some(r=>!r.example && r.code===room.code);
          return <div className="history-item archive-item" key={room.id}>
            <Portrait room={room}/>
            <div className="owned-info">
              <b className="break-text">{room.code}</b>
              <span>{room.players}/10 人 · {room.yy?"YY "+room.yy:"无 YY"}</span>
              <span>{elapsed(s.now-room.expiresAt)}{room.closed?"手动结束":"到期"}</span>
            </div>
            <button className="btn take" disabled={occupied} title={occupied?"该约战码已在大厅中":undefined} onClick={()=>s.edit(room,"restore")}>{occupied?"码已占用":"恢复约战"}</button>
          </div>;
        })}</div>}
    </> : <>
      {s.history.length===0 ? <div className="panel-empty"><Copy/><strong>还没有复制记录</strong>
        <button className="btn quiet" onClick={()=>s.open(null)}>去大厅看看</button></div> : <>
        <div className="history">{s.history.map(r=>{
          const active=s.list.find(l=>l.id===r.id);
          return <div className="history-item" key={r.id}>
            <div className="owned-info"><b className="break-text">{r.code}</b><span>{r.example?"示例 · ":""}{(active??r).yy?"YY "+(active??r).yy:"无 YY 频道"}</span></div>
            {active ? <button className="btn take" onClick={()=>void s.hit(active)}>{s.mark===r.id?<><Check size={15}/>已复制</>:<><Copy size={15}/>复制</>}</button>:<span className="expired">已失效</span>}
          </div>;
        })}</div>
        <div className="history-controls"><span>仅在本机保留最近 20 条</span><button className="plain" onClick={s.clearHistory}>清空记录</button></div>
      </>}
    </>}
  </div>;
}

function Help({state:s}:{state:LobbyState}){
  return <div className="guides">
    <div><Copy/><section><h3>怎么加入房间？</h3><p>点击房间或“复制约战码”，回到梦三国2，在游戏中粘贴约战码加入。点击 YY 频道号可单独复制频道。</p></section></div>
    <div><Flame/><section><h3>热度怎么算？</h3><p>每点击一次房间，热度加 1。点击不会直接入房，也不占位置，你可以继续选择其他房间。热度相同的房间按发布时间从新到旧排列。</p></section></div>
    <div><Users/><section><h3>房间人数怎么更新？</h3><p>默认 1/10 人，含房主。房主用“−”和“＋”调整人数，也能随时补填或修改 YY。按人数排行时，人多的房间在前，人数相同再比较热度。</p></section></div>
    <div><Clock3/><section><h3>房主如何续约？</h3><p>倒计时结束前点“重置等待时间”可重新计时 5 分钟。到期自动下架，开打后也可手动结束。调整人数和 YY 都不会续约。</p></section></div>
    <div><History/><section><h3>失效后还能恢复吗？</h3><p>在“我的约战”里的“近期失效”可恢复最近 2 小时内结束的房间。原约战码不变，可修改人数和 YY，热度归零。</p></section></div>
    <div><Info/><section><h3>什么是示例房间？</h3><p>大厅空闲时点“查看示例房间”可体验排序和复制，示例码不能用于游戏。点“示例房间”旁的关闭按钮即可隐藏。</p></section></div>
    <button className="btn quiet block" onClick={()=>s.open("phone")}><Smartphone size={18}/>用 iPhone 添加到主屏幕</button>
  </div>;
}

function MobileAccess({state:s,local,onlineUrl}:{state:LobbyState,local:boolean,onlineUrl?:string}) {
  const url=local ? onlineUrl : window.location.protocol==="https:"?window.location.origin+"/":"";
  const standalone=window.matchMedia("(display-mode: standalone)").matches;
  return <div className="mobile-help">
    {url && !standalone && <div className="qr-section">
      <div className="qr"><QRCodeSVG value={url} size={144} level="M" title="用手机打开约战大厅"/></div>
      <p>{local?"扫码打开在线预览，单机数据不会同步":"用 iPhone 扫码，在 Safari 中打开大厅"}</p>
      <button className="plain" onClick={()=>void s.transfer(url,"大厅链接","已复制大厅链接")}><Link2 size={16}/>复制链接</button>
    </div>}
    {standalone ? <div className="note"><Check size={20}/>当前已在独立窗口中打开</div> : <>
      {!url && <p className="muted-line">{local?"单机文件只用于电脑体验。":"当前为本机开发预览。"}请在手机上打开在线版链接。</p>}
      <h3>添加到 iPhone 主屏幕</h3>
      <ol><li>在 Safari 中打开约战大厅，点“共享”。</li><li>选择“添加到主屏幕”。</li>
      <li>如果看到“作为网页 App 打开”，将它开启，再点“添加”。</li></ol>
    </>}
  </div>;
}

export function Panels({state:s,local,onlineUrl,afterCreate}:{state:LobbyState,local:boolean,onlineUrl?:string,afterCreate:()=>void}){
  const layer=s.layer;
  const heading={
    create:["发布约战",<Swords key="create"/>],
    mine:["我的约战",<Swords key="mine"/>],
    help:["使用说明",<BookOpen key="help"/>],
    phone:["手机访问",<Smartphone key="phone"/>],
    end:["结束约战",<Flag key="end"/>],
    channel:[s.selected?.yy?"修改 YY 频道":"添加 YY 频道",<Headphones key="channel"/>],
    restore:["恢复约战",<History key="restore"/>],
    manual:["手动复制",<Copy key="manual"/>]
  } as const;
  return <Dialog.Root open={!!layer} onOpenChange={open=>{if(!open && !s.busy) s.open(null);}}>
    <Dialog.Portal>
      <Dialog.Overlay className="overlay"/>
      {layer && <Dialog.Content key={layer} className={"panel "+layer+"-panel"} aria-describedby={undefined}
        onOpenAutoFocus={e=>{
          e.preventDefault();
          const el=document.querySelector<HTMLElement>(layer==="create"?"#room-code":layer==="channel"?"#channel-value":layer==="manual"?"#manual-value":".panel h2");
          el?.focus({preventScroll:true});
        }}>
        <div className="panel-heading">
          <Dialog.Title tabIndex={-1}>{heading[layer][1]}{heading[layer][0]}</Dialog.Title>
          <Dialog.Close className="plain close" disabled={s.busy} aria-label="关闭"><X size={21}/></Dialog.Close>
        </div>
        {layer==="create" && <PublishForm state={s} afterCreate={afterCreate}/>}
        {(layer==="channel" || layer==="restore") && s.selected && <EditForm state={s} afterCreate={afterCreate}/>}
        {layer==="mine" && <MyRooms state={s} local={local}/>}
        {layer==="help" && <Help state={s}/>}
        {layer==="phone" && <MobileAccess state={s} local={local} onlineUrl={onlineUrl}/>}
        {layer==="end" && s.selected && <>
          <p className="confirm-line">确定结束约战 <b className="break-text">{s.selected.code}</b> 吗？房间会立即从大厅移除，2 小时内可在“我的约战”里恢复。</p>
          <div className="choice"><button className="btn quiet" disabled={s.busy} onClick={()=>s.open(null)}>取消</button>
          <button className="btn danger" disabled={s.busy} onClick={()=>void s.modify({action:"close",id:s.selected!.id})}>确认结束</button></div>
        </>}
        {layer==="manual" && <>
          <p className="confirm-line">浏览器没有允许自动复制，请选中下方的{s.manual.label}手动复制。</p>
          <input id="manual-value" aria-label={s.manual.label} value={s.manual.value} readOnly onFocus={e=>e.target.select()} onClick={e=>e.currentTarget.select()}/>
          <button className="btn primary block" onClick={()=>s.open(null)}>知道了</button>
        </>}
      </Dialog.Content>}
    </Dialog.Portal>
  </Dialog.Root>;
}
