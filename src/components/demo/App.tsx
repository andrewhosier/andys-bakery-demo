import * as React from "react";
import { DemoProvider, useDemo } from "./context";
import { onLog, setPasscode, LogEntry, isLive, setLive } from "./api";
import { BRAND_LOGO } from "./logos";
import Home from "./Home";
import Listings from "./Listings";
import Business from "./Business";
import Reviews, { loadReviews, hasOwnerReply } from "./Reviews";
import ReviewGen from "./ReviewGen";
import Social from "./Social";
import Scout from "./Scout";
import Pages from "./Pages";

type Section = { id: string; label: string; icon: string; group?: string; C: React.ComponentType };
const SECTIONS: Section[] = [
  { id: "overview", label: "Overview", icon: "home", C: Home },
  { id: "business", label: "Business info", icon: "storefront", group: "Presence", C: Business },
  { id: "listings", label: "Listings", icon: "location_on", group: "Presence", C: Listings },
  { id: "reviews", label: "Reviews", icon: "star_rate", group: "Presence", C: Reviews },
  { id: "requests", label: "Review requests", icon: "forward_to_inbox", group: "Presence", C: ReviewRequests },
  { id: "pages", label: "Pages", icon: "web", group: "Presence", C: Pages },
  { id: "scout", label: "Scout", icon: "travel_explore", group: "Insights", C: Scout },
  { id: "posts", label: "Posts", icon: "article", group: "Social", C: Social },
];

function ReviewRequests() {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Review requests</h1>
          <p className="lede">Ask happy customers for a review after a visit. Upload a visits export, let the agent pick who to ask, approve, and Yext sends (or Meevo sends the review link).</p>
        </div>
      </header>
      <ReviewGen />
    </div>
  );
}

function current(): string {
  if (typeof window === "undefined") return "overview";
  const h = window.location.hash.replace(/^#/, "");
  return SECTIONS.some((s) => s.id === h) ? h : "overview";
}

function ApiLog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [entries, setEntries] = React.useState<LogEntry[]>([]);
  const [sel, setSel] = React.useState<number | null>(null);
  const [code, setCode] = React.useState("");
  React.useEffect(() => {
    const off = onLog(setEntries);
    try { setCode(localStorage.getItem("demo.passcode") || ""); } catch { /* storage unavailable */ }
    return () => { off(); };
  }, []);
  if (!open) return null;
  return (
    <aside className="drawer" aria-label="API calls">
      <div className="drawer-head">
        <h2>API calls</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><span className="material-icons">close</span></button>
      </div>
      <p className="muted small">{isLive()
        ? "Every request this page makes to Yext through the Pages functions. The API key never leaves the server."
        : "Demo data is on. Each action shows the exact Yext REST request the live portal sends through its Pages function."}</p>
      <div className="drawer-body">
        {!entries.length && <p className="muted small">No calls yet.</p>}
        {entries.map((e, i) => (
          <div key={i} className={`log ${e.ok ? "" : "bad"}`}>
            <button className="log-row" onClick={() => setSel(sel === i ? null : i)}>
              <span className={`verb v-${e.method.toLowerCase()}`}>{e.method}</span>
              <span className="log-op">{e.op}</span>
              <span className="log-status">{e.status || "ERR"}</span>
              <span className="muted small">{e.demo ? "demo" : `${e.ms} ms`}</span>
            </button>
            {sel === i && (
              <div className="log-detail">
                <code>{e.url}</code>
                <div className="muted small">{e.at}</div>
                {e.error && <p className="err-text small">{e.error}</p>}
                {e.requestBody != null && <pre>{JSON.stringify(e.requestBody, null, 2)}</pre>}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="drawer-foot">
        <div className="mode">
          <span className="small muted">Data source</span>
          <div className="seg" role="radiogroup" aria-label="Data source">
            <button role="radio" aria-checked={!isLive()} className={!isLive() ? "on" : ""} onClick={() => { setLive(false); window.location.reload(); }}>Demo data</button>
            <button role="radio" aria-checked={isLive()} className={isLive() ? "on" : ""} onClick={() => { setLive(true); window.location.reload(); }}>Live Yext</button>
          </div>
          <span className="small muted">Live needs YEXT_API_KEY in the site's environment variables.</span>
        </div>
        <label className="small">Demo passcode (needed for writes if the site sets DEMO_PASSCODE)
          <input id="demo-pass" type="password" autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value); setPasscode(e.target.value); }} />
        </label>
        <button className="btn btn-text btn-sm" onClick={() => { try { localStorage.removeItem("demo.reviewFlow"); } catch { /* */ } window.location.reload(); }}>Reset demo approval state</button>
      </div>
    </aside>
  );
}

function Shell() {
  const { entity, go } = useDemo();
  const [section, setSection] = React.useState("overview");
  const [logOpen, setLogOpen] = React.useState(false);
  const [calls, setCalls] = React.useState(0);
  const [awaiting, setAwaiting] = React.useState<number | null>(null);

  React.useEffect(() => {
    const sync = () => setSection(current());
    sync();
    window.addEventListener("hashchange", sync);
    // Recount the Reviews badge whenever a review is created or replied to.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const recount = () => loadReviews().then((rv) => setAwaiting(rv.filter((r) => !hasOwnerReply(r)).length), () => setAwaiting(null));
    const off = onLog((l) => {
      setCalls(l.length);
      const op = l[0]?.op;
      if (op === "review.comment" || op === "review.create") { clearTimeout(timer); timer = setTimeout(recount, 3000); }
    });
    recount();
    // Label cells of .stack tables so they read as cards on phones.
    const labeler = new MutationObserver(() => {
      document.querySelectorAll<HTMLTableCellElement>(".stack td:not([data-l])").forEach((c) => {
        let i = 0;
        let p = c.previousElementSibling as HTMLTableCellElement | null;
        while (p) { i += p.colSpan; p = p.previousElementSibling as HTMLTableCellElement | null; }
        c.dataset.l = (c.closest("table") as HTMLTableElement | null)?.rows[0]?.cells[i]?.textContent || "";
      });
    });
    labeler.observe(document.body, { childList: true, subtree: true });
    return () => { window.removeEventListener("hashchange", sync); off(); labeler.disconnect(); };
  }, []);

  const Active = (SECTIONS.find((s) => s.id === section) || SECTIONS[0]).C;
  const logo = String(entity?.logo?.image?.url || "");
  let lastGroup: string | undefined;

  return (
    <>
      <header className="header">
        <a className="brand" href="#overview" aria-label="Meevo">
          <img className="brand-logo" alt="Meevo" src={BRAND_LOGO} />
          <span className="brand-pill">Marketing</span>
        </a>
        <div className="header-right">
          <button className="btn btn-secondary btn-sm" onClick={() => setLogOpen(!logOpen)} aria-expanded={logOpen}>
            <span className="material-icons">terminal</span> API calls <span className="count">{calls}</span>
          </button>
          <div className="avatar" aria-hidden>A</div>
        </div>
      </header>
      <div className="layout">
        <nav className="sidebar" aria-label="Sections">
          <div className="sidebar-org">
            <div className="sidebar-org-label">Powered by MeevoIQ</div>
            <div className="sidebar-org-name">Meevo Marketing</div>
          </div>
          <div className="sidebar-biz">
            <div className="biz-icon">
              {logo.startsWith("https://") ? <img src={logo} alt="" /> : <span className="material-icons">spa</span>}
            </div>
            <div>
              <div className="biz-name">{entity?.name || "Velvet Fern Salon & Spa"}</div>
              <div className="biz-sub">{entity?.address ? `${entity.address.city}, ${entity.address.region}` : "Loading…"}</div>
            </div>
          </div>
          <div className="nav">
            {SECTIONS.map((s) => {
              const head = s.group && s.group !== lastGroup ? s.group : null;
              lastGroup = s.group;
              return (
                <React.Fragment key={s.id}>
                  {head && <div className="nav-section-label">{head}</div>}
                  <a href={`#${s.id}`} className={`nav-item ${s.id === section ? "active" : ""}`} aria-current={s.id === section ? "page" : undefined} onClick={(e) => { e.preventDefault(); go(s.id); }}>
                    <span className="material-icons">{s.icon}</span>
                    {s.label}
                    {s.id === "reviews" && !!awaiting && <span className="badge">{awaiting}</span>}
                  </a>
                </React.Fragment>
              );
            })}
          </div>
          <div className="sidebar-foot small">Built on Yext Pages, Knowledge Graph, Listings, Reviews, Social and Scout</div>
        </nav>
        <main className="main">
          <Active />
        </main>
      </div>
      <ApiLog open={logOpen} onClose={() => setLogOpen(false)} />
    </>
  );
}

export default function App() {
  const go = React.useCallback((to: string) => {
    const [sec, anchor] = to.split("#");
    if (window.location.hash !== `#${sec}`) window.location.hash = sec;
    else window.dispatchEvent(new HashChangeEvent("hashchange"));
    setTimeout(() => {
      const el = anchor ? document.getElementById(anchor) : null;
      const main = document.querySelector(".main");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      else main?.scrollTo({ top: 0 });
    }, 120);
  }, []);
  return (
    <DemoProvider go={go}>
      <Shell />
    </DemoProvider>
  );
}
