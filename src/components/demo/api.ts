import { demoCall } from "./mock";

// Client for the portal's serverless functions. Every call is recorded so the
// "API calls" drawer can show the exact REST request that ran.

export type Trace = { op: string; method: string; url: string; status: number; ms: number; requestBody: unknown };
export type LogEntry = Trace & { at: string; ok: boolean; error?: string; demo?: boolean };
export type YextResult<T = any> = { ok: boolean; status: number; data: T; error?: string; trace?: Trace };

const listeners = new Set<(l: LogEntry[]) => void>();
let log: LogEntry[] = [];

export function onLog(fn: (l: LogEntry[]) => void) {
  listeners.add(fn);
  fn(log);
  return () => listeners.delete(fn);
}
function push(e: LogEntry) {
  log = [e, ...log].slice(0, 60);
  listeners.forEach((fn) => fn(log));
}

function passcode(): string {
  try {
    return localStorage.getItem("demo.passcode") || "";
  } catch {
    return "";
  }
}
export function setPasscode(v: string) {
  try {
    localStorage.setItem("demo.passcode", v);
  } catch {
    /* storage unavailable */
  }
}

/** Live (default): every section reads and writes real Yext data via /api/yext.
 *  Offline demo: answered by ./mock, for showing the portal without a Yext connection. */
export function isLive(): boolean {
  try {
    return localStorage.getItem("demo.mode") !== "demo";
  } catch {
    return true;
  }
}
export function setLive(live: boolean) {
  try {
    localStorage.setItem("demo.mode", live ? "live" : "demo");
  } catch {
    /* storage unavailable */
  }
}

export async function yext<T = any>(op: string, params: Record<string, unknown> = {}): Promise<YextResult<T>> {
  const at = new Date().toLocaleTimeString();
  if (!isLive()) {
    const out: any = await demoCall(op, params);
    if (out.trace) push({ ...out.trace, at, ok: out.ok, error: out.error, demo: true });
    return out;
  }
  try {
    const res = await fetch("/api/yext", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-demo-passcode": passcode() },
      body: JSON.stringify({ op, params }),
    });
    const body = await res.json();
    if (body.trace) push({ ...body.trace, at, ok: !!body.ok, error: body.error });
    else if (!res.ok || body.error) push({ op, method: "—", url: "/api/yext", status: res.status, ms: 0, requestBody: params, at, ok: false, error: body.error });
    if (op === "config") return { ok: true, status: 200, data: body.data };
    return { ok: !!body.ok, status: body.status ?? res.status, data: body.data, error: body.error, trace: body.trace };
  } catch (e) {
    const error = (e as Error).message;
    push({ op, method: "—", url: "/api/yext", status: 0, ms: 0, requestBody: params, at, ok: false, error });
    return { ok: false, status: 0, data: null as T, error };
  }
}

export async function agent<T = any>(task: string, payload: Record<string, unknown>): Promise<T & { engine?: string; error?: string }> {
  const at = new Date().toLocaleTimeString();
  const t0 = Date.now();
  try {
    const res = await fetch("/api/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task, ...payload }) });
    const body = await res.json();
    push({ op: `agent.${task}`, method: "POST", url: `/api/agent (${body.engine || "?"})`, status: res.status, ms: Date.now() - t0, requestBody: { task }, at, ok: res.ok && !body.error, error: body.error });
    return body;
  } catch (e) {
    push({ op: `agent.${task}`, method: "POST", url: "/api/agent", status: 0, ms: 0, requestBody: { task }, at, ok: false, error: (e as Error).message });
    return { error: (e as Error).message } as any;
  }
}

/** Unwraps the Yext v2 envelope: { meta, response } → response */
export function resp<T = any>(r: YextResult): T {
  return (r?.data?.response ?? r?.data) as T;
}
