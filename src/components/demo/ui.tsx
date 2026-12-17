import * as React from "react";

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

export function Stat({ label, value, sub, kind = "live" }: { label: string; value: React.ReactNode; sub?: React.ReactNode; kind?: "live" | "sample" }) {
  return (
    <div className={`stat ${kind === "sample" ? "is-sample" : ""}`}>
      <div className="stat-label">{label}</div>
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
