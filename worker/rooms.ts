import {drizzle} from "drizzle-orm/d1";
import { and, desc, eq, gt, lt, lte, sql, or, notExists, type SQL } from "drizzle-orm";
import { rooms } from "../db/schema";
import { ROOM_TYPES, isRoomKind, conflictMessage, LIFETIME, RECOVERY_WINDOW, invalidFields, invalidChannel, roomLists } from "../lib/rooms";
import type {RoomKind} from "../lib/rooms";

const baseHeaders = { "Cache-Control": "private, no-store, max-age=0", "Vary": "Cookie" };
const capacity = sql<number>`case when ${rooms.kind} = 'match' then ${ROOM_TYPES.match.limit} else ${ROOM_TYPES.duel.limit} end`;
const openSeat = lt(rooms.players,capacity);

function viewer(req: Request) {
  // Never return a host identifier in the public room list.
  const cookie = req.headers.get("cookie")?.match(/(?:^|;\s*)ms2_device=([0-9a-f-]{36})(?:;|$)/)?.[1];
  const key = cookie || crypto.randomUUID();
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  const headers = cookie ? baseHeaders : {
    ...baseHeaders, "Set-Cookie": "ms2_device=" + key + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000" + secure
  };
  return {key: "device:" + key, signedIn: false, headers};
}

function failure(error: string, status = 400) {
  return Response.json({error, now:Date.now()}, {status, headers:baseHeaders});
}

const publicFields = {
  id: rooms.id, kind: rooms.kind, code: rooms.code, yy: rooms.yy, heat: rooms.heat, players: rooms.players,
  createdAt: rooms.createdAt, expiresAt: rooms.expiresAt, closed:rooms.closed
};

export async function GET(req: Request, database:D1Database) {
  try {
    // Older clients only understand the ten-player lobby.
    const kind=new URL(req.url).searchParams.get("kind") ?? "duel";
    if(kind!=="all" && !isRoomKind(kind)) return failure("未知的房间类型");
    const who = viewer(req);
    const start=Date.now();
    const rows = await drizzle(database).select({
      ...publicFields, mine: sql<number>`${rooms.host} = ${who.key}`,
    }).from(rooms).where(and(
      kind==="all" ? undefined : eq(rooms.kind,kind),
      or(and(gt(rooms.expiresAt,start),openSeat),
        and(eq(rooms.host,who.key),gt(rooms.expiresAt,start-RECOVERY_WINDOW)))
    ))
      .orderBy(desc(rooms.heat), desc(rooms.createdAt), rooms.id);
    const now = Date.now();
    const result=rows.map(r=>({...r, mine:Boolean(r.mine)}));
    return Response.json({
      ...roomLists(result,now),
      now, signedIn:who.signedIn
    }, {headers:who.headers});
  } catch {
    return failure("暂时无法获取房间，请稍后刷新", 503);
  }
}

export async function POST(req: Request, database:D1Database) {
  if (req.headers.get("sec-fetch-site") === "cross-site" || !req.headers.get("content-type")?.startsWith("application/json"))
    return failure("请从约战大厅内操作", 403);
  if (Number(req.headers.get("content-length")) > 4096) return failure("提交的内容过长", 413);
  const input = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!input || typeof input !== "object") return failure("请检查提交的内容");
  try {
    const who = viewer(req);
    const db = drizzle(database);
    const now = Date.now();
    const {action, id} = input;
    const reply = (data: object) => Response.json({...data, now: Date.now()}, {headers:who.headers});
    const available = (code:string,kind:RoomKind) => notExists(db.select({id:rooms.id}).from(rooms)
      .where(and(eq(rooms.code,code),eq(rooms.kind,kind),gt(rooms.expiresAt,now))));
    if (action === "create") {
      const kind=input.kind===undefined ? "duel" : input.kind;
      if(!isRoomKind(kind)) return failure("未知的房间类型");
      if (typeof input.code !== "string" || (input.yy != null && typeof input.yy !== "string"))
        return failure("请填写有效的"+ROOM_TYPES[kind].codeLabel+"和 YY 频道");
      const code = input.code.trim();
      const yy = typeof input.yy === "string" ? input.yy.trim() : "";
      const problem = invalidFields(code, yy, kind);
      if (problem) return failure(problem);
      // Checking availability inside the write prevents two active copies even if
      // an owner restores an archived room while someone else posts the same code.
      const [, inserted] = await db.batch([
        db.delete(rooms).where(lte(rooms.expiresAt, now-RECOVERY_WINDOW)),
        db.insert(rooms).select(sql`select ${crypto.randomUUID()}, ${code}, ${yy}, ${who.key}, 0, 1,
          ${now}, ${now+LIFETIME}, 0, ${kind} where ${available(code,kind)}`).returning(publicFields)
      ]);
      if (!inserted.length) return failure(conflictMessage(kind),409);
      return reply({room:{...inserted[0], mine:true}});
    }
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return failure("房间信息不完整");
    if(action==="restore") {
      const recoverable=and(eq(rooms.id,id),eq(rooms.host,who.key),
        lte(rooms.expiresAt,now),gt(rooms.expiresAt,now-RECOVERY_WINDOW));
      const [previous] = await db.select(publicFields).from(rooms).where(recoverable).limit(1);
      if(!previous) return failure("房间已恢复、超过 2 小时或不属于你",410);
      const type=ROOM_TYPES[previous.kind];
      if(input.kind!==undefined && input.kind!==previous.kind) return failure("恢复时不能修改房间类型");
      if(input.code!==undefined && input.code!==previous.code) return failure("恢复时不能修改原"+type.codeLabel);
      const players = input.players===undefined ? previous.players : input.players;
      const raw = input.yy===undefined ? previous.yy : input.yy;
      if(typeof players!=="number" || !Number.isInteger(players) || players<1 || players>type.limit)
        return failure("房间人数应为 1 至 "+type.limit+" 人");
      if(typeof raw!=="string") return failure("请检查 YY 频道号");
      const yy=raw.trim();
      const problem=invalidChannel(yy);
      if(problem) return failure(problem);
      // Rotate the public id. A late click from the previous session cannot change
      // the new room, and stale restore dialogs cannot recreate it a second time.
      const [resumed] = await db.update(rooms).set({
        id:crypto.randomUUID(), yy, players, heat:0, createdAt:now, expiresAt:now+LIFETIME, closed:false
      }).where(and(recoverable,available(previous.code,previous.kind))).returning(publicFields);
      return resumed ? reply({room:{...resumed,mine:true}}) : failure(conflictMessage(previous.kind),409);
    }
    const active = and(eq(rooms.id,id), gt(rooms.expiresAt,now));
    if (action === "hit") {
      const [row] = await db.update(rooms).set({heat:sql`${rooms.heat} + 1`})
        .where(and(active,openSeat)).returning({id:rooms.id,heat:rooms.heat,expiresAt:rooms.expiresAt});
      if(row) return reply(row);
      const [existing] = await db.select({id:rooms.id}).from(rooms).where(active).limit(1);
      return existing ? failure("房间已满员，请选择其他房间",409) : failure("这个房间已结束，请选择其他房间",410);
    }
    if (action !== "renew" && action !== "close" && action !== "players" && action !== "channel")
      return failure("暂不支持这个操作");
    const mine = and(active,eq(rooms.host,who.key));
    let patch:{expiresAt?:number,closed?:boolean,players?:SQL,yy?:string} = {};
    if (action === "close") patch = {expiresAt:now,closed:true};
    if (action === "renew") patch = {expiresAt:now+LIFETIME};
    if (action === "players") {
      const amount = input.delta;
      if(typeof amount !== "number" || !Number.isInteger(amount) || amount===0 || Math.abs(amount)>=ROOM_TYPES.duel.limit)
        return failure("人数调整无效");
      // Updating in SQLite avoids losing simultaneous changes from multiple open tabs.
      patch = {players:sql`min(${capacity},max(1,${rooms.players} + ${amount}))`};
    }
    if (action === "channel") {
      if (typeof input.yy !== "string") return failure("请检查 YY 频道号");
      const yy=input.yy.trim();
      const problem=invalidChannel(yy);
      if (problem) return failure(problem);
      patch = {yy};
    }
    // Check owner and deadline in the write itself. A late renewal cannot revive a room.
    const [changed] = await db.update(rooms).set(patch).where(mine).returning(publicFields);
    if (!changed) {
      const [existing] = await db.select({id:rooms.id}).from(rooms).where(active).limit(1);
      return existing ? failure("只有房主可以管理这个房间",403) : failure("这个房间已结束",410);
    }
    return reply({room:{...changed, mine:true}});
  } catch {
    return failure("操作暂未完成，请刷新大厅后重试",503);
  }
}
