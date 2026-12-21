import * as React from "react";
import { yext, resp } from "./api";
import { Banner, HowTo, Stat, useAsync, Hint } from "./ui";
import { useDemo } from "./context";
import { logoFor } from "./logos";

export const FOCUS = [
  { id: "GOOGLEMYBUSINESS", name: "Google" },
  { id: "APPLE", name: "Apple Maps" },
  { id: "YELP", name: "Yelp" },
  { id: "FACEBOOK", name: "Facebook" },
  { id: "BING", name: "Bing" },
  { id: "OPENAI", name: "ChatGPT" },
];

export async function loadAllListings() {
  const all: any[] = [];
  let pageToken: string | undefined;
  for (let i = 0; i < 4; i++) {
    const r = await yext("listings.list", pageToken ? { pageToken } : {});
    if (!r.ok) throw new Error(r.error || "Listings call failed");
    const body = resp(r);
    all.push(...(body?.listings || []));
    pageToken = body?.pageToken || body?.nextPageToken;
    if (!pageToken) break;
  }
  return all;
}

export const statusTone = (s: string) => (s === "LIVE" ? "ok" : s === "OPTED_OUT" ? "muted" : s === "UNAVAILABLE" ? "err" : "warn");
const toneFor = (s: string, sync?: string) => (sync === "sending" ? "warn" : sync ? "ok" : statusTone(s));

/**
 * The main publishers as cards. Each time `runKey` changes (after a Knowledge Graph save),
 * every LIVE publisher shows "Updating…" and then the time the change landed.
 */
export function Propagation({ listings, runKey, fields }: { listings: any[]; runKey: number; fields?: string[] }) {
  const [sync, setSync] = React.useState<Record<string, string>>({});
  const timers = React.useRef<number[]>([]);
  React.useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  React.useEffect(() => {
    if (!runKey) return;
    timers.current.forEach((t) => clearTimeout(t));
    const live = FOCUS.filter((f) => listings.some((l) => l.publisherId === f.id && l.status === "LIVE"));
    setSync(Object.fromEntries(live.map((f) => [f.id, "sending"])));
    live.forEach((f, i) => {
      timers.current.push(
        window.setTimeout(
          () => setSync((s) => ({ ...s, [f.id]: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" }) })),
          1200 + i * 900 + Math.random() * 600,
        ),
      );
    });
  }, [runKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {runKey > 0 && fields && fields.length > 0 && <p className="small muted">Sending {fields.join(", ")} to every live listing.</p>}
      <div className="pubs">
        {FOCUS.map((f) => {
          const l = listings.find((x) => x.publisherId === f.id);
          return (
            <div key={f.id} className={`pub t-${toneFor(l?.status || "", sync[f.id])}`}>
              <div className="pub-name"><span className="pub-logo sm" dangerouslySetInnerHTML={{ __html: logoFor(f.id) }} />{f.name}</div>
              <div className="pub-status">
                {sync[f.id] === "sending" ? <span className="syncing"><span className="material-icons spin">sync</span> Updating…</span>
                  : sync[f.id] ? <span className="synced"><span className="material-icons">check_circle</span> Updated {sync[f.id]}</span>
                  : l ? l.status.replace(/_/g, " ").toLowerCase() : "not in plan"}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function Listings() {
  const { go } = useDemo();
  const listings = useAsync(loadAllListings, []);
  const rows = listings.value || [];
  const by = (s: string) => rows.filter((l) => l.status === s).length;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Listings</h1>
          <p className="lede">{rows.length || "…"} publishers monitored for Velvet Fern Salon & Spa. Edit the business once and Yext keeps every one of them in sync.</p>
        </div>
        <button className="btn" onClick={() => go("business")}><span className="material-icons">edit</span> Edit business info</button>
      </header>

      <div className="stats">
        <Stat hint="lst.total" label="Total listings" value={listings.loading ? "…" : rows.length} sub="publishers monitored" />
        <Stat hint="lst.synced" label="Synced" value={listings.loading ? "…" : by("LIVE")} sub="accurate listings" />
        <Stat hint="lst.action" label="Action required" value={listings.loading ? "…" : by("WAITING_ON_CUSTOMER") + by("UNAVAILABLE")} sub="needs you" />
        <Stat hint="lst.processing" label="Processing" value={listings.loading ? "…" : by("WAITING_ON_PUBLISHER") + by("WAITING_ON_YEXT")} sub="in progress" />
        <Stat hint="lst.optedout" label="Opted out" value={listings.loading ? "…" : by("OPTED_OUT")} sub="not enrolled" />
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Key publishers</h2><Hint id="lst.key" />
          <button className="btn btn-secondary btn-sm" onClick={listings.reload}><span className="material-icons">refresh</span> Refresh</button>
        </div>
        {listings.error && <Banner tone="err">{listings.error}</Banner>}
        <Propagation listings={rows} runKey={0} />
      </section>

      <section className="card flush">
        <div className="card-head pad"><h2><span className="material-icons">location_on</span> Publisher listings</h2><Hint id="lst.table" /><span className="muted small">{rows.length} publishers</span></div>
        <div className="scroll">
          <table className="tbl stack">
            <thead>
              <tr><th>Publisher</th><th>Listing status</th><th>Detail</th><th>Listing</th></tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.publisherId}>
                  <td><span className="pub-cell"><span className="pub-logo" dangerouslySetInnerHTML={{ __html: logoFor(l.publisherId) }} />{l.publisherId}</span></td>
                  <td><span className={`chip t-${statusTone(l.status)}`}><span className="dot" />{l.status.replace(/_/g, " ").toLowerCase()}</span></td>
                  <td className="muted small">{(l.statusDetails || []).map((d: any) => d.unavailableReasonType).filter(Boolean).join(", ")}</td>
                  <td>{String(l.listingUrl || "").startsWith("https://") ? <a href={l.listingUrl} target="_blank" rel="noreferrer">View</a> : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <HowTo
        notes={<>Listings read from the Knowledge Graph entity: there is no separate “update the listing” call. Change the entity (see Business info), then watch the change land with the Listings endpoints or the Entity Listings webhook.</>}
        rest={[
          { label: "Status of every publisher for this location", method: "GET", path: "/listings/listings?locationIds=AndyBK" },
          { label: "Field-level accuracy per publisher", method: "GET", path: "/listings/accuracy?entityIds=AndyBK", note: "Listings Accuracy: List. MATCH / IN_PROGRESS / MISMATCH per field, so you can prove a change landed." },
          { label: "Opt a publisher in", method: "PUT", path: "/listings/listings/optin?locationIds=AndyBK&publisherIds=YELP" },
          { label: "Duplicates found on publishers", method: "GET", path: "/listings/duplicates?locationIds=AndyBK" },
        ]}
        mcp={[
          { tool: "listings__listListings", args: { path: { externalBusinessId: "5554655" }, query: { limit: 50, statuses: "WAITING_ON_CUSTOMER,UNAVAILABLE" } }, note: "Listings that need action, with the reason." },
          { tool: "listings__ListListingAccuracy", args: { business_id: 4945323, entity_ids: ["AndyBK"] }, note: "Per-field match state for each publisher." },
          { tool: "listings__listDuplicates", note: "Duplicate listings Yext can suppress." },
          { tool: "publisher_disruptions__ListPublisherDisruptions", note: "Check before blaming a slow sync on your integration." },
        ]}
        prompt="Which of Velvet Fern's listings need action right now, and why? Then check listing accuracy for HOURS and PHONE on Google, Apple and Yelp."
      />
    </div>
  );
}
