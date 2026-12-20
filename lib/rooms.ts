export const LIFETIME = 5 * 60 * 1000;
export const RECOVERY_WINDOW = 2 * 60 * 60 * 1000;
export const ROOM_TYPES = {
  duel: {name:"约战房间", title:"约战大厅", codeLabel:"约战码", limit:10, create:"发布约战", restore:"恢复约战", end:"结束约战"},
  match: {name:"普通匹配", title:"匹配大厅", codeLabel:"房间号", limit:5, create:"创建匹配房", restore:"恢复匹配房", end:"结束匹配"}
} as const;
export type RoomKind = keyof typeof ROOM_TYPES;
export const isRoomKind = (value:unknown):value is RoomKind => value==="duel" || value==="match";
export const conflictMessage = (kind:RoomKind) => "已有有效房间使用这个"+ROOM_TYPES[kind].codeLabel+"，请勿重复发布";
export const sameRoomCode = (a:Pick<Room,"kind"|"code">,b:Pick<Room,"kind"|"code">) =>
  a.kind===b.kind && a.code===b.code;
export const CODE_LIMIT = 64;
export const YY_LIMIT = 24;
export type Room = {
  id: string;
  kind: RoomKind;
  code: string;
  yy: string;
  heat: number;
  players: number;
  createdAt: number;
  expiresAt: number;
  mine: boolean;
  closed?: boolean;
  example?: boolean;
  avatar?: number;
};
export type Action =
 | {action: "create", kind?: RoomKind, code: string, yy?: string}
 | {action: "restore", id: string, yy?: string, players?: number}
 | {action: "players", id: string, delta: number}
 | {action: "channel", id: string, yy: string}
 | {action: "hit" | "renew" | "close", id: string};
export type Snapshot = {now: number, signedIn: boolean, rooms: Room[], ownedFull: Room[], recent: Room[]};
export const hasSpace = (room:Pick<Room,"players"|"kind">) => room.players < ROOM_TYPES[room.kind].limit;

// A full room is still live. Keep it private to its owner until a spot opens.
export function roomLists(records:Room[],now:number):Pick<Snapshot,"rooms"|"ownedFull"|"recent"> {
  const rooms:Room[]=[], ownedFull:Room[]=[], recent:Room[]=[];
  for(const room of records) {
    if(room.expiresAt>now) {
      if(hasSpace(room)) rooms.push(room);
      else if(room.mine) ownedFull.push(room);
    } else if(canRecover(room,now)) recent.push(room);
  }
  return {rooms,ownedFull,recent:recent.sort((a,b)=>b.expiresAt-a.expiresAt)};
}
export type Order = "hot" | "players" | "new";
export const clockLabel = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(seconds/60)).padStart(2, "0") + ":" + String(seconds%60).padStart(2, "0");
};
export function ranked(list: Room[], order: Order) {
  return list.slice().sort((a,b) =>
    (order === "players" ? b.players-a.players : 0) ||
    (order !== "new" ? b.heat-a.heat : 0) || b.createdAt-a.createdAt || a.id.localeCompare(b.id)
  );
}
const control = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/;
export function invalidFields(code: string, yy: string, kind:RoomKind="duel") {
  if (kind==="match") {
    if (!/^[0-9]{4}$/.test(code.trim())) return "房间号必须是 4 位数字，例如 0368";
    return invalidChannel(yy);
  }
  if (!code.trim()) return "请输入游戏中的约战码";
  if (code.trim().length > CODE_LIMIT) return "约战码最多可输入 64 个字符";
  if (control.test(code.trim())) return "请检查约战码中是否有换行或隐藏字符";
  return invalidChannel(yy);
}
export function invalidChannel(yy:string) {
  if (yy.trim().length > YY_LIMIT) return "YY 频道最多可输入 24 个字符";
  if (control.test(yy.trim())) return "请检查 YY 频道中是否有换行或隐藏字符";
  return "";
}
export const canRecover = (r:Room,now:number)=>r.mine && r.expiresAt<=now && now-r.expiresAt<RECOVERY_WINDOW;
export function elapsed(ms:number) {
  const mins=Math.floor(ms/60000);
  if(mins<=0) return "刚刚";
  if(mins<60) return mins+" 分钟前";
  return "1 小时"+(mins%60>0?" "+mins%60+" 分钟":"")+"前";
}
export function examples(now: number, kind:RoomKind="duel"): Room[] {
  const list = kind==="match" ? [
    ["0368", "668811", 96, 282, 0, 4],
    ["5271", "88520", 82, 225, 1, 3],
    ["8620", "", 71, 168, 2, 4],
    ["4096", "906688", 63, 263, 4, 5],
    ["6285", "32580", 52, 49, 3, 2],
    ["1037", "", 41, 182, 5, 3],
    ["7928", "776655", 40, 254, 6, 1],
    ["2186", "17007", 28, 127, 7, 4],
    ["5703", "", 19, 227, 8, 2]
  ] as const : [
    ["867392", "668811", 128, 261, 0, 8],
    ["652814", "88520", 96, 215, 1, 6],
    ["930576", "", 82, 168, 2, 9],
    ["278165", "906688", 67, 289, 4, 4],
    ["715803", "32580", 53, 52, 3, 7],
    ["506291", "", 41, 182, 5, 2],
    ["389124", "776655", 40, 254, 6, 5],
    ["120869", "17007", 28, 127, 7, 8],
    ["473628", "", 19, 227, 8, 3]
  ] as const;
  return list.map(([code,yy,heat,seconds,avatar,players]) => ({
    id:"example-" + kind + "-" + code, kind, code, yy, heat, avatar, players, createdAt:now+seconds*1000-LIFETIME,
    expiresAt:now+seconds*1000, mine:false, example:true
  }));
}
export function portraitNumber(room: Room) {
  if (room.avatar !== undefined) return room.avatar;
  let value = 0;
  for (const c of room.code) value = (value*31+c.charCodeAt(0)) % 997;
  return value % 9;
}
