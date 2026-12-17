import * as React from "react";
import { yext, resp } from "./api";
import { Banner, HowTo, Source, Stat, useAsync, fmtDate } from "./ui";
import { useDemo } from "./context";
import { logoFor } from "./logos";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
type Interval = { start: string; end: string };
type Day = { openIntervals?: Interval[]; isClosed?: boolean };
type Holiday = { date: string; isClosed?: boolean; openIntervals?: Interval[]; isRegularHours?: boolean };

const FOCUS = [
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

const statusTone = (s: string) => (s === "LIVE" ? "ok" : s === "OPTED_OUT" ? "muted" : s === "UNAVAILABLE" ? "err" : "warn");

function nextHoliday(): string {
  const d = new Date();
  const y = d.getFullYear();
  const opts = [`${y}-12-24`, `${y}-12-31`, `${y + 1}-01-01`, `${y + 1}-07-04`];
  const today = `${y}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return opts.find((o) => o > today) || opts[opts.length - 1];
}

export default function Listings() {
  const { entity, reloadEntity } = useDemo();
  const listings = useAsync(loadAllListings, []);
  const [hours, setHours] = React.useState<Record<string, Day>>({});
  const [holidays, setHolidays] = React.useState<Holiday[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [newDate, setNewDate] = React.useState(nextHoliday());
  const [newMode, setNewMode] = React.useState<"closed" | "short">("closed");
  const [newStart, setNewStart] = React.useState("08:00");
  const [newEnd, setNewEnd] = React.useState("14:00");

  React.useEffect(() => {
    if (!entity) return;
    const h = entity.hours || {};
    const next: Record<string, Day> = {};
    DAYS.forEach((d) => (next[d] = h[d] || { isClosed: true }));
    setHours(next);
    setHolidays(Array.isArray(h.holidayHours) ? h.holidayHours : []);
  }, [entity]);

  const setDay = (d: string, patch: Partial<{ closed: boolean; start: string; end: string }>) => {
    setHours((prev) => {
      const cur = prev[d] || {};
      const iv = cur.openIntervals?.[0] || { start: "07:00", end: "18:00" };
      const closed = patch.closed ?? !!cur.isClosed;
      const day: Day = closed ? { isClosed: true } : { openIntervals: [{ start: patch.start ?? iv.start, end: patch.end ?? iv.end }] };
      return { ...prev, [d]: day };
    });
  };

  const hoursPayload = (hol: Holiday[]) => {
    const out: any = {};
    DAYS.forEach((d) => (out[d] = hours[d]));
    out.holidayHours = hol;
    return out;
  };

  const save = async (hol = holidays, what = "Hours") => {
    setSaving(true);
    setMsg(null);
    const r = await yext("entity.update", { fields: { hours: hoursPayload(hol) } });
    setSaving(false);
    if (r.ok) {
      setMsg({ tone: "ok", text: `${what} saved to the Knowledge Graph (${r.trace?.ms ?? "?"} ms). Listings read from this record.` });
      reloadEntity();
    } else setMsg({ tone: "err", text: r.error || "Update failed" });
  };

  const addHoliday = () => {
    const h: Holiday = newMode === "closed" ? { date: newDate, isClosed: true } : { date: newDate, openIntervals: [{ start: newStart, end: newEnd }] };
    const next = [...holidays.filter((x) => x.date !== newDate), h].sort((a, b) => a.date.localeCompare(b.date));
    setHolidays(next);
    save(next, `Holiday hours for ${newDate}`);
  };
  const removeHoliday = (date: string) => {
    const next = holidays.filter((x) => x.date !== date);
    setHolidays(next);
    save(next, `Removal of ${date}`);
  };

  const rows = listings.value || [];
  const by = (s: string) => rows.filter((l) => l.status === s).length;
  const focus = FOCUS.map((f) => ({ ...f, l: rows.find((x) => x.publisherId === f.id) }));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Listings</h1>
          <p className="lede">Edit hours once in the Knowledge Graph; Yext pushes them to every connected publisher.</p>
        </div>
        <Source kind="live" />
      </header>

      {entity?.closed && (
        <Banner tone="warn">
          This test entity is marked <b>closed</b> and most publishers are <b>opted out</b>, so edits here update the Knowledge Graph but don't reach Google, Apple or Yelp. On a live salon like One83 Mane, the same save goes out to every LIVE listing, usually within minutes for Google and Apple.
        </Banner>
      )}

      <div className="stats">
        <Stat label="Publishers" value={listings.loading ? "…" : rows.length} />
        <Stat label="Live" value={listings.loading ? "…" : by("LIVE")} />
        <Stat label="Opted out" value={listings.loading ? "…" : by("OPTED_OUT")} />
        <Stat label="Unavailable / waiting" value={listings.loading ? "…" : rows.length - by("LIVE") - by("OPTED_OUT")} />
      </div>

      <div className="grid2">
        <section className="card">
          <div className="card-head">
            <h2>Weekly hours</h2>
            <span className="muted small">Last KG update {fmtDate(entity?.meta?.timestamp)}</span>
          </div>
          <table className="hours">
            <tbody>
              {DAYS.map((d) => {
                const day = hours[d] || {};
                const iv = day.openIntervals?.[0];
                return (
                  <tr key={d}>
                    <th>{d[0].toUpperCase() + d.slice(1, 3)}</th>
                    <td>
                      <label className="chk">
                        <input id={`closed-${d}`} type="checkbox" checked={!!day.isClosed} onChange={(e) => setDay(d, { closed: e.target.checked })} /> Closed
                      </label>
                    </td>
                    <td>
                      <input id={`start-${d}`} type="time" disabled={!!day.isClosed} value={iv?.start || "07:00"} onChange={(e) => setDay(d, { start: e.target.value })} />
                    </td>
                    <td>
                      <input id={`end-${d}`} type="time" disabled={!!day.isClosed} value={iv?.end || "18:00"} onChange={(e) => setDay(d, { end: e.target.value })} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <button className="btn" disabled={saving || !entity} onClick={() => save()}>
            {saving ? "Saving…" : "Save hours to Knowledge Graph"}
          </button>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Holiday closures</h2>
          </div>
          <ul className="list">
            {holidays.length === 0 && <li className="muted">No holiday hours set.</li>}
            {holidays.map((h) => (
              <li key={h.date} className="row">
                <span>
                  <b>{fmtDate(h.date + "T12:00:00")}</b>{" "}
                  {h.isClosed ? "Closed" : h.openIntervals?.map((i) => `${i.start}–${i.end}`).join(", ") || "Regular hours"}
                </span>
                <button className="btn btn-secondary btn-sm" disabled={saving} onClick={() => removeHoliday(h.date)}>Remove</button>
              </li>
            ))}
          </ul>
          <div className="form-row">
            <input id="hol-date" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
            <select id="hol-mode" value={newMode} onChange={(e) => setNewMode(e.target.value as "closed" | "short")}>
              <option value="closed">Closed all day</option>
              <option value="short">Short hours</option>
            </select>
            {newMode === "short" && (
              <>
                <input id="hol-start" type="time" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
                <input id="hol-end" type="time" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} />
              </>
            )}
            <button className="btn" disabled={saving || !entity} onClick={addHoliday}>Add closure</button>
          </div>
          {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Where it goes</h2>
          <button className="btn btn-secondary btn-sm" onClick={listings.reload}><span className="material-icons">refresh</span> Refresh</button>
        </div>
        {listings.error && <Banner tone="err">{listings.error}</Banner>}
        <div className="pubs">
          {focus.map((f) => (
            <div key={f.id} className={`pub t-${statusTone(f.l?.status || "")}`}>
              <div className="pub-name"><span className="pub-logo sm" dangerouslySetInnerHTML={{ __html: logoFor(f.id) }} />{f.name}</div>
              <div className="pub-status">{f.l ? f.l.status.replace(/_/g, " ").toLowerCase() : listings.loading ? "…" : "not in plan"}</div>
              {f.l?.listingUrl?.startsWith("https://") && (
                <a href={f.l.listingUrl} target="_blank" rel="noreferrer">View listing</a>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="card flush">
        <div className="card-head pad"><h2><span className="material-icons">location_on</span> Publisher listings</h2><span className="muted small">{rows.length} publishers</span></div>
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
        notes={<>Hours and holiday hours live on the entity's <code>hours</code> field. A PUT replaces the whole <code>hours</code> object, so send the weekly days and <code>holidayHours</code> together. Watch propagation with the Listings endpoint or the Entity Listings webhook.</>}
        rest={[
          { label: "Read the entity", method: "GET", path: "/entities/AndyBK" },
          {
            label: "Add a holiday closure",
            method: "PUT",
            path: "/entities/AndyBK",
            body: { hours: { monday: { openIntervals: [{ start: "07:00", end: "18:00" }] }, "…": "other days", holidayHours: [{ date: "2026-12-25", isClosed: true }, { date: "2026-12-31", openIntervals: [{ start: "08:00", end: "14:00" }] }] } },
          },
          { label: "Watch it reach publishers", method: "GET", path: "/listings/listings?locationIds=AndyBK&publisherIds=GOOGLEMYBUSINESS,APPLE,YELP" },
          { label: "Field-level accuracy per publisher", method: "GET", path: "/listings/accuracy?entityIds=AndyBK", note: "Listings Accuracy: List. Shows MATCH / IN_PROGRESS / MISMATCH per field, so you can prove the hours landed." },
        ]}
        mcp={[
          { tool: "entities__getEntity", args: { path: { entityId: "AndyBK", externalBusinessId: "5554655" }, query: { fields: "hours" } } },
          { tool: "listings__listListings", args: { path: { externalBusinessId: "5554655" }, query: { limit: 50, publisherIds: "GOOGLEMYBUSINESS,APPLE,YELP" } } },
          { tool: "listings__ListListingAccuracy", args: { business_id: 4945323, entity_ids: ["AndyBK"], field_names: ["HOURS"] }, note: "Confirms the hours field per publisher after the update." },
          { tool: "publisher_disruptions__ListPublisherDisruptions", note: "Check before blaming a slow sync on your integration." },
        ]}
        prompt="I just added a Dec 31 early closure to entity AndyBK. Check the entity's holiday hours, then check listing accuracy for HOURS on Google, Apple and Yelp and tell me which publishers already show the change."
      />
    </div>
  );
}
