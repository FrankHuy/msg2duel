export const LIFETIME = 5 * 60 * 1000;
export const RECOVERY_WINDOW = 2 * 60 * 60 * 1000;
export const CAPACITY = 10;
export const CODE_LIMIT = 64;
export const YY_LIMIT = 24;
export type Room = {
  id: string;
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
 | {action: "create", code: string, yy?: string}
 | {action: "restore", id: string, yy?: string, players?: number}
 | {action: "players", id: string, delta: number}
 | {action: "channel", id: string, yy: string}
 | {action: "hit" | "renew" | "close", id: string};
export type Snapshot = {now: number, signedIn: boolean, rooms: Room[], recent: Room[]};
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
export function invalidFields(code: string, yy: string) {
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
export function examples(now: number): Room[] {
  const list = [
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
    id:"example-" + code, code, yy, heat, avatar, players, createdAt:now+seconds*1000-LIFETIME,
    expiresAt:now+seconds*1000, mine:false, example:true
  }));
}
export function portraitNumber(room: Room) {
  if (room.avatar !== undefined) return room.avatar;
  let value = 0;
  for (const c of room.code) value = (value*31+c.charCodeAt(0)) % 997;
  return value % 9;
}
