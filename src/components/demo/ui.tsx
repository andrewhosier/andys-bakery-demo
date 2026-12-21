import * as React from "react";
import { HINTS } from "./hints";

export type RestStep = { label: string; method: string; path: string; body?: unknown; note?: string };
export type McpStep = { tool: string; args?: unknown; note?: string };

const BASE = "https://api.yextapis.com/v2/accounts/{accountId}";

function curl(s: RestStep) {
  const q = s.path.includes("?") ? "&" : "?";
  const url = `${BASE}${s.path}${q}v=20260101&api_key=$YEXT_API_KEY`;
  const body = s.body !== undefined ? ` \\\n  -H 'Content-Type: application/json' \\\n  -d '${JSON.stringify(s.body, null, 2)}'` : "";
  return `curl -X ${s.method} '${url}'${body}`;
}

export function Copy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = React.useState(false);
  return (
    <button
      className="btn btn-text btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

/** "Build it yourself" panel: the same feature as REST calls and as Yext MCP tool calls. */
export function HowTo({ title = "Build it yourself", rest, mcp, prompt, notes }: { title?: string; rest: RestStep[]; mcp: McpStep[]; prompt?: string; notes?: React.ReactNode }) {
  const [tab, setTab] = React.useState<"rest" | "mcp">("rest");
  return (
    <details className="howto">
      <summary>
        <span className="material-icons">code</span>
        <span className="howto-title">{title}</span>
        <span className="muted small">REST API and Yext MCP, for your developers</span>
        <span className="material-icons chev">expand_more</span>
      </summary>
      <div className="howto-head">
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === "rest"} className={tab === "rest" ? "on" : ""} onClick={() => setTab("rest")}>REST API</button>
          <button role="tab" aria-selected={tab === "mcp"} className={tab === "mcp" ? "on" : ""} onClick={() => setTab("mcp")}>Yext MCP</button>
        </div>
      </div>
      {notes && <div className="howto-notes">{notes}</div>}
      {tab === "rest" ? (
        <ol className="steps">
          {rest.map((s, i) => (
            <li key={i}>
              <div className="step-row">
                <span className={`verb v-${s.method.toLowerCase()}`}>{s.method}</span>
                <code>{s.path}</code>
                <span className="step-label">{s.label}</span>
                <Copy text={curl(s)} label="Copy cURL" />
              </div>
              {s.note && <p className="muted">{s.note}</p>}
              {s.body !== undefined && <pre>{JSON.stringify(s.body, null, 2)}</pre>}
            </li>
          ))}
        </ol>
      ) : (
        <ol className="steps">
          <li className="muted small">The Yext MCP tools on this account read, analyse and surface Action Center work. Changes go through the REST calls on the other tab, or through Autopilot actions a person approves.</li>
          {mcp.map((s, i) => (
            <li key={i}>
              <div className="step-row">
                <span className="verb v-mcp">TOOL</span>
                <code>{s.tool}</code>
                <Copy text={JSON.stringify({ tool: s.tool, arguments: s.args ?? {} }, null, 2)} />
              </div>
              {s.note && <p className="muted">{s.note}</p>}
              {s.args !== undefined && <pre>{JSON.stringify(s.args, null, 2)}</pre>}
            </li>
          ))}
          {prompt && (
            <li>
              <div className="step-row">
                <span className="verb v-mcp">ASK</span>
                <span className="step-label">Prompt an agent connected to Yext MCP</span>
                <Copy text={prompt} />
              </div>
              <blockquote>{prompt}</blockquote>
            </li>
          )}
        </ol>
      )}
      <p className="muted small">Base URL {BASE} · all calls take <code>v=YYYYMMDD</code> and an API key. In this portal the key stays server-side in the Pages function <code>src/functions/http/api/yext.ts</code>.</p>
    </details>
  );
}

export function Source({ kind }: { kind: "live" | "sample" | "mixed" }) {
  const label = kind === "live" ? "Live · Yext API" : kind === "sample" ? "Sample data" : "Live + sample";
  return <span className={`src src-${kind}`}>{label}</span>;
}

/** Small "How it's built" toggle: the REST call and Yext MCP tool behind a card or number. */
export function Hint({ id }: { id: string }) {
  const spec = HINTS[id];
  const [open, setOpen] = React.useState(false);
  const [right, setRight] = React.useState(false);
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (!spec) return null;
  return (
    <span className="hint" ref={ref}>
      <button className={`hint-btn ${open ? "on" : ""}`} onClick={() => { const r = ref.current?.getBoundingClientRect(); setRight(!!r && r.left + 460 > window.innerWidth); setOpen(!open); }} aria-expanded={open} aria-label="How it's built: API and MCP" title="How it's built: API and MCP">
        <span className="material-icons">code</span><span className="hint-txt">API</span>
      </button>
      {open && (
        <span className={`hint-pop ${right ? "align-right" : ""}`} role="dialog" aria-label="How it's built">
          <span className="hint-title">How it's built</span>
          <span className="hint-how">{spec.how}</span>
          {spec.rest && spec.rest.length > 0 && (
            <>
              <span className="hint-sub">REST API</span>
              {spec.rest.map((r, i) => (
                <span key={i} className="hint-row">
                  <span className="hint-line"><span className={`verb v-${r.m.toLowerCase()}`}>{r.m}</span><code>{r.p}</code></span>
                  {r.n && <span className="hint-note">{r.n}</span>}
                </span>
              ))}
            </>
          )}
          {spec.mcp && spec.mcp.length > 0 && (
            <>
              <span className="hint-sub">Yext MCP</span>
              {spec.mcp.map((t, i) => (
                <span key={i} className="hint-row">
                  <span className="hint-line"><span className="verb v-mcp">TOOL</span><code>{t.t}</code></span>
                  {t.a && <code className="hint-args">{t.a}</code>}
                  {t.n && <span className="hint-note">{t.n}</span>}
                </span>
              ))}
            </>
          )}
        </span>
      )}
    </span>
  );
}

export function Stat({ label, value, sub, kind = "live", hint }: { label: string; value: React.ReactNode; sub?: React.ReactNode; kind?: "live" | "sample"; hint?: string }) {
  return (
    <div className={`stat ${kind === "sample" ? "is-sample" : ""}`}>
      <div className="stat-label">{label}{hint && <Hint id={hint} />}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export function Stars({ n }: { n: number }) {
  const r = Math.round(n || 0);
  return (
    <span className="stars" aria-label={`${n} out of 5`}>
      {"★★★★★".slice(0, r)}
      <span className="off">{"★★★★★".slice(r)}</span>
    </span>
  );
}

export function Banner({ tone = "info", children }: { tone?: "info" | "warn" | "err" | "ok"; children: React.ReactNode }) {
  return <div className={`banner b-${tone}`}>{children}</div>;
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = React.useState<{ loading: boolean; value?: T; error?: string }>({ loading: true });
  const run = React.useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    fn().then(
      (value) => setState({ loading: false, value }),
      (e) => setState({ loading: false, error: String(e?.message || e) }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  React.useEffect(() => {
    run();
  }, [run]);
  return { ...state, reload: run };
}

export const fmtDate = (v: string | number | undefined) => {
  if (v === undefined || v === "") return "";
  const n = typeof v === "number" || /^\d+$/.test(String(v)) ? Number(v) : NaN;
  const d = Number.isFinite(n) ? new Date(n) : new Date(String(v));
  return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

// Features the reseller can't build on the public APIs or the MCP. In a reseller portal
// these are Yext's own screens, embedded in an iframe and signed in with SSO.
export function SsoGap({ items, why }: { items: { name: string; detail: string; where: string }[]; why?: React.ReactNode }) {
  return (
    <section className="card gap">
      <div className="card-head">
        <h2><span className="material-icons">open_in_browser</span> Needs Yext in an iframe (SSO)</h2>
        <span className="pill">Not available on the API or MCP</span>
      </div>
      <p className="small muted">{why || "These features return \"App does not have access to this endpoint\" on the REST API, and the Yext MCP can't create or change them. To offer them, embed the Yext screen in an iframe and sign the user in with SSO, so they never see a second login."}</p>
      <table className="tbl">
        <thead><tr><th>Feature</th><th>What it does</th><th>Yext screen to embed</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.name}><td><b>{i.name}</b></td><td className="small">{i.detail}</td><td className="small muted">{i.where}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
