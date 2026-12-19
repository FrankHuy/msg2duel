import type { Action, Room, Snapshot } from "./rooms";

export type Change = {
  now: number;
  room?: Room;
  id?: string;
  heat?: number;
  expiresAt?: number;
};
export type Transport = {
  local?: boolean;
  onlineUrl?: string;
  read: () => Promise<Snapshot>;
  write: (action: Action) => Promise<Change>;
};
export class RoomError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
async function request<T>(body?: Action): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(),10000);
  try {
    const res = await fetch(body ? "/api/rooms" : "/api/rooms?kind=all",{
      cache:"no-store",credentials:"same-origin",signal:ctrl.signal,
      ...(body ? {method:"POST",body:JSON.stringify(body),headers:{"Content-Type":"application/json"}}:{})
    });
    if (!res.headers.get("content-type")?.includes("application/json")) {
      throw new RoomError("连接已中断，请重新打开大厅",res.status);
    }
    const response = await res.json() as T & {error?:string};
    if (!res.ok) throw new RoomError(response.error || "操作失败，请稍后再试",res.status);
    return response as T;
  } catch (e) {
    if (e instanceof RoomError) throw e;
    throw new RoomError("网络连接未恢复，请检查网络后刷新",0);
  } finally { clearTimeout(timer); }
}

export const remote: Transport = {
  read: () => request<Snapshot>(),
  write: (action) => request<Change>(action)
};

export function loadValue<T>(key:string, fallback:T):T {
  try {
    const raw = localStorage.getItem("ms2."+key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch { return fallback; }
}
export function saveValue<T>(key:string,value:T) {
  try { localStorage.setItem("ms2."+key,JSON.stringify(value)); } catch { /* This visit still works in private browsing. */ }
}

// Start the browser clipboard operation in the original user gesture, especially on iOS.
export async function copyText(value:string) {
  try {
    if(navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch { /* A file or embedded browser may disable the Clipboard API. */ }
  const previous = document.activeElement as HTMLElement | null;
  const field = document.createElement("textarea");
  field.value = value;
  field.readOnly = true;
  field.style.cssText = "position:fixed;top:0;left:0;width:2px;height:2px;opacity:0;font-size:16px;pointer-events:none";
  (document.querySelector('[role="dialog"]') ?? document.body).appendChild(field);
  let ok = false;
  try {
    field.focus({preventScroll:true});
    field.select();
    field.setSelectionRange(0,value.length);
    ok = document.execCommand("copy");
  } catch { /* The caller exposes a selectable field for manual copy. */ }
  field.remove();
  previous?.focus({preventScroll:true});
  return ok;
}
