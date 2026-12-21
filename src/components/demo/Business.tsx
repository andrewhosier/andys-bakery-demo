import * as React from "react";
import { yext } from "./api";
import { Banner, HowTo, useAsync, fmtDate, Hint } from "./ui";
import { useDemo } from "./context";
import { loadAllListings, Propagation } from "./Listings";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
type Interval = { start: string; end: string };
type Day = { openIntervals?: Interval[]; isClosed?: boolean };
type Holiday = { date: string; isClosed?: boolean; openIntervals?: Interval[] };

// Knowledge Graph fields this screen edits, with the label used in messages.
const FIELDS: Record<string, string> = {
  name: "name",
  description: "description",
  mainPhone: "phone",
  alternatePhone: "alternate phone",
  emails: "email",
  websiteUrl: "website",
  address: "address",
  addressHidden: "address visibility",
  closed: "open/closed status",
  hours: "hours",
  additionalHoursText: "hours note",
  menuUrl: "menu link",
  orderUrl: "order link",
  reservationUrl: "reservation link",
  facebookPageUrl: "Facebook",
  instagramHandle: "Instagram",
  twitterHandle: "X / Twitter",
  products: "products",
  services: "services",
  paymentOptions: "payment options",
};

const PAYMENTS: [string, string][] = [
  ["VISA", "Visa"], ["MASTERCARD", "Mastercard"], ["AMERICANEXPRESS", "Amex"], ["DISCOVER", "Discover"],
  ["APPLEPAY", "Apple Pay"], ["ANDROIDPAY", "Google Pay"], ["CASH", "Cash"], ["DEBITCARD", "Debit"],
];

function pick(e: any) {
  const out: any = {};
  for (const k of Object.keys(FIELDS)) out[k] = e?.[k] === undefined ? null : JSON.parse(JSON.stringify(e[k]));
  out.address = out.address || { line1: "", city: "", region: "", postalCode: "", countryCode: "US" };
  out.hours = out.hours || {};
  return out;
}
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function nextHoliday(): string {
  const d = new Date();
  const y = d.getFullYear();
  const opts = [`${y}-12-24`, `${y}-12-31`, `${y + 1}-01-01`, `${y + 1}-07-04`];
  const today = `${y}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return opts.find((o) => o > today) || opts[opts.length - 1];
}
const fmtPhone = (p?: string) => {
  const d = String(p || "").replace(/\D/g, "");
  return d.length === 11 && d[0] === "1" ? `(${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}` : p || "";
};
const to12 = (t?: string) => {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
};

function Tags({ id, value, onChange, placeholder }: { id: string; value: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [t, setT] = React.useState("");
  const add = () => {
    const v = t.trim();
    if (v && !value.includes(v)) onChange([...value, v]);
    setT("");
  };
  return (
    <div className="tags">
      {value.map((v) => (
        <span key={v} className="tag">{v}<button aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))}><span className="material-icons">close</span></button></span>
      ))}
      <input id={id} value={t} placeholder={placeholder} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} onBlur={add} />
    </div>
  );
}

export default function Business() {
  const { entity, reloadEntity } = useDemo();
  const listings = useAsync(loadAllListings, []);
  const [draft, setDraft] = React.useState<any>(null);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [runKey, setRunKey] = React.useState(0);
  const [sent, setSent] = React.useState<string[]>([]);
  const [hol, setHol] = React.useState({ date: nextHoliday(), mode: "closed", start: "08:00", end: "14:00" });

  const base = React.useMemo(() => (entity ? pick(entity) : null), [entity]);
  // After a save, take the profile back from Yext as saved. Yext normalises some values
  // (phones to +1…, URLs), so keeping the typed values would leave a phantom "unsaved change".
  const resync = React.useRef(false);
  React.useEffect(() => {
    if (base && (!draft || resync.current)) {
      setDraft(JSON.parse(JSON.stringify(base)));
      resync.current = false;
    }
  }, [base]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!draft || !base) {
    return (
      <div className="page">
        <header className="page-head"><div><h1>Business info</h1><p className="lede">Loading the Knowledge Graph profile…</p></div></header>
      </div>
    );
  }

  const set = (k: string, v: unknown) => setDraft((d: any) => ({ ...d, [k]: v }));
  const setAddr = (k: string, v: string) => setDraft((d: any) => ({ ...d, address: { ...d.address, [k]: v } }));
  const setUrl = (k: string, v: string) => set(k, v ? { ...(draft[k] || {}), url: v, displayUrl: v } : null);
  const setDay = (day: string, patch: Partial<{ closed: boolean; start: string; end: string }>) =>
    setDraft((d: any) => {
      const cur: Day = d.hours[day] || {};
      const iv = cur.openIntervals?.[0] || { start: "07:00", end: "18:00" };
      const closed = patch.closed ?? !!cur.isClosed;
      return { ...d, hours: { ...d.hours, [day]: closed ? { isClosed: true } : { openIntervals: [{ start: patch.start ?? iv.start, end: patch.end ?? iv.end }] } } };
    });
  const holidays: Holiday[] = draft.hours.holidayHours || [];
  const setHolidays = (h: Holiday[]) => setDraft((d: any) => ({ ...d, hours: { ...d.hours, holidayHours: [...h].sort((a, b) => a.date.localeCompare(b.date)) } }));

  const changed = Object.keys(FIELDS).filter((k) => !same(draft[k], base[k]));
  const errors: string[] = [];
  if (!String(draft.name || "").trim()) errors.push("Name is required");
  if (draft.mainPhone && String(draft.mainPhone).replace(/\D/g, "").length < 10) errors.push("Phone looks incomplete");
  if (draft.websiteUrl?.url && !/^https?:\/\/\S+\.\S+/.test(draft.websiteUrl.url)) errors.push("Website must start with http:// or https://");
  if (draft.emails?.[0] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.emails[0])) errors.push("Email looks invalid");

  async function save() {
    setSaving(true);
    setMsg(null);
    const fields: any = {};
    changed.forEach((k) => (fields[k] = draft[k]));
    const r = await yext("entity.update", { fields });
    setSaving(false);
    if (r.ok) {
      const names = changed.map((k) => FIELDS[k]);
      setSent(names);
      setMsg({ tone: "ok", text: `Saved ${names.join(", ")} to the Knowledge Graph.` });
      setRunKey((n) => n + 1);
      resync.current = true;
      reloadEntity();
    } else setMsg({ tone: "err", text: r.error || "Update failed" });
  }

  const todayKey = DAYS[(new Date().getDay() + 6) % 7];
  const todayHours = draft.hours[todayKey];
  const a = draft.address || {};

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Business info</h1>
          <p className="lede">One profile in the Knowledge Graph. Edit it here and Yext updates Google, Apple, Yelp, Facebook and every other listing, plus your Pages site.</p>
          <div className="meta-row small muted"><span>Entity <b>{entity?.meta?.id}</b></span><span>Last updated <b>{fmtDate(entity?.meta?.timestamp)}</b></span></div>
        </div>
      </header>

      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}

      <div className="biz-grid">
        <div className="biz-forms">
          <section className="card">
            <div className="card-head"><h2><span className="material-icons">storefront</span> Basics</h2><Hint id="biz.basics" /></div>
            <div className="form">
              <label className="full">Business name<input id="f-name" value={draft.name || ""} onChange={(e) => set("name", e.target.value)} /></label>
              <label className="full">Description
                <textarea id="f-desc" rows={4} value={draft.description || ""} onChange={(e) => set("description", e.target.value)} />
                <span className={`small ${String(draft.description || "").length > 750 ? "err-text" : "muted"}`}>{String(draft.description || "").length} / 750 characters (Google's limit)</span>
              </label>
              <label className="chk full"><input id="f-closed" type="checkbox" checked={!!draft.closed} onChange={(e) => set("closed", e.target.checked)} /> Business is closed</label>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2><span className="material-icons">call</span> Contact</h2><Hint id="biz.contact" /></div>
            <div className="form">
              <label>Main phone<input id="f-phone" type="tel" value={draft.mainPhone || ""} onChange={(e) => set("mainPhone", e.target.value)} placeholder="+18455550100" /></label>
              <label>Alternate phone<input id="f-phone2" type="tel" value={draft.alternatePhone || ""} onChange={(e) => set("alternatePhone", e.target.value || null)} /></label>
              <label>Email<input id="f-email" type="email" value={draft.emails?.[0] || ""} onChange={(e) => set("emails", e.target.value ? [e.target.value] : null)} /></label>
              <label>Website<input id="f-web" type="url" value={draft.websiteUrl?.url || ""} onChange={(e) => setUrl("websiteUrl", e.target.value)} /></label>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2><span className="material-icons">place</span> Address</h2><Hint id="biz.address" /></div>
            <div className="form">
              <label className="full">Street address<input id="f-line1" value={a.line1 || ""} onChange={(e) => setAddr("line1", e.target.value)} /></label>
              <label className="full">Address line 2<input id="f-line2" value={a.line2 || ""} onChange={(e) => setAddr("line2", e.target.value)} /></label>
              <label>City<input id="f-city" value={a.city || ""} onChange={(e) => setAddr("city", e.target.value)} /></label>
              <label>State<input id="f-region" value={a.region || ""} onChange={(e) => setAddr("region", e.target.value)} /></label>
              <label>ZIP<input id="f-zip" value={a.postalCode || ""} onChange={(e) => setAddr("postalCode", e.target.value)} /></label>
              <label>Country<input id="f-country" value={a.countryCode || ""} onChange={(e) => setAddr("countryCode", e.target.value.toUpperCase())} /></label>
              <label className="chk full"><input id="f-hideaddr" type="checkbox" checked={!!draft.addressHidden} onChange={(e) => set("addressHidden", e.target.checked)} /> Hide street address on listings (service-area business)</label>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2><span className="material-icons">schedule</span> Hours</h2><Hint id="biz.hours" /></div>
            <table className="hours">
              <tbody>
                {DAYS.map((d) => {
                  const day: Day = draft.hours[d] || { isClosed: true };
                  const iv = day.openIntervals?.[0];
                  return (
                    <tr key={d}>
                      <th>{d[0].toUpperCase() + d.slice(1, 3)}</th>
                      <td><label className="chk"><input id={`closed-${d}`} type="checkbox" checked={!!day.isClosed} onChange={(e) => setDay(d, { closed: e.target.checked })} /> Closed</label></td>
                      <td><input id={`start-${d}`} type="time" disabled={!!day.isClosed} value={iv?.start || "07:00"} onChange={(e) => setDay(d, { start: e.target.value })} /></td>
                      <td><input id={`end-${d}`} type="time" disabled={!!day.isClosed} value={iv?.end || "18:00"} onChange={(e) => setDay(d, { end: e.target.value })} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <label className="full">Hours note (optional)<input id="f-hoursnote" value={draft.additionalHoursText || ""} placeholder="Kitchen closes 30 minutes before close" onChange={(e) => set("additionalHoursText", e.target.value || null)} /></label>
            <h3 className="top">Holiday and special hours</h3>
            <ul className="list">
              {!holidays.length && <li className="muted small">No holiday hours set.</li>}
              {holidays.map((h) => (
                <li key={h.date} className="row">
                  <span><b>{fmtDate(h.date + "T12:00:00")}</b> {h.isClosed ? "Closed" : h.openIntervals?.map((i) => `${to12(i.start)}–${to12(i.end)}`).join(", ")}</span>
                  <button className="btn btn-text btn-sm" onClick={() => setHolidays(holidays.filter((x) => x.date !== h.date))}>Remove</button>
                </li>
              ))}
            </ul>
            <div className="form-row">
              <input id="hol-date" type="date" value={hol.date} onChange={(e) => setHol({ ...hol, date: e.target.value })} />
              <select id="hol-mode" value={hol.mode} onChange={(e) => setHol({ ...hol, mode: e.target.value })}>
                <option value="closed">Closed all day</option>
                <option value="short">Special hours</option>
              </select>
              {hol.mode === "short" && (
                <>
                  <input id="hol-start" type="time" value={hol.start} onChange={(e) => setHol({ ...hol, start: e.target.value })} />
                  <input id="hol-end" type="time" value={hol.end} onChange={(e) => setHol({ ...hol, end: e.target.value })} />
                </>
              )}
              <button className="btn btn-secondary" onClick={() => setHolidays([...holidays.filter((x) => x.date !== hol.date), hol.mode === "closed" ? { date: hol.date, isClosed: true } : { date: hol.date, openIntervals: [{ start: hol.start, end: hol.end }] }])}>
                <span className="material-icons">add</span> Add
              </button>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2><span className="material-icons">link</span> Links and social</h2><Hint id="biz.links" /></div>
            <div className="form">
              <label>Menu<input id="f-menu" type="url" value={draft.menuUrl?.url || ""} onChange={(e) => setUrl("menuUrl", e.target.value)} /></label>
              <label>Order online<input id="f-order" type="url" value={draft.orderUrl?.url || ""} onChange={(e) => setUrl("orderUrl", e.target.value)} /></label>
              <label>Reservations<input id="f-res" type="url" value={draft.reservationUrl?.url || ""} onChange={(e) => setUrl("reservationUrl", e.target.value)} /></label>
              <label>Facebook page<input id="f-fb" type="url" value={draft.facebookPageUrl || ""} onChange={(e) => set("facebookPageUrl", e.target.value || null)} /></label>
              <label>Instagram handle<input id="f-ig" value={draft.instagramHandle || ""} onChange={(e) => set("instagramHandle", e.target.value.replace(/^@/, "") || null)} /></label>
              <label>X / Twitter handle<input id="f-x" value={draft.twitterHandle || ""} onChange={(e) => set("twitterHandle", e.target.value.replace(/^@/, "") || null)} /></label>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2><span className="material-icons">sell</span> Products, services and payments</h2><Hint id="biz.offerings" /></div>
            <label className="full">Products<Tags id="f-products" value={draft.products || []} onChange={(v) => set("products", v)} placeholder="Add a product and press Enter" /></label>
            <label className="full top">Services<Tags id="f-services" value={draft.services || []} onChange={(v) => set("services", v)} placeholder="e.g. Balayage, Bridal styling" /></label>
            <div className="top">
              <span className="small muted"><b>Payment options</b></span>
              <div className="checks">
                {PAYMENTS.map(([id, label]) => (
                  <label key={id} className="chk">
                    <input id={`pay-${id}`} type="checkbox" checked={(draft.paymentOptions || []).includes(id)} onChange={(e) => set("paymentOptions", e.target.checked ? [...(draft.paymentOptions || []), id] : (draft.paymentOptions || []).filter((x: string) => x !== id))} /> {label}
                  </label>
                ))}
              </div>
            </div>
          </section>
        </div>

        <aside className="biz-side">
          <section className="card">
            <div className="card-head"><h2>How it appears on Google</h2><Hint id="biz.preview" /></div>
            <div className="gprev">
              <div className="gprev-name">{draft.name || "Business name"}</div>
              <div className="small muted">Beauty salon · $$ {draft.closed && <b className="err-text">· Closed</b>}</div>
              <div className="gprev-row"><span className="material-icons">place</span>{draft.addressHidden ? `${a.city}, ${a.region}` : [a.line1, a.line2, `${a.city}, ${a.region} ${a.postalCode}`].filter(Boolean).join(", ")}</div>
              <div className="gprev-row"><span className="material-icons">schedule</span>
                {draft.closed ? "Closed" : todayHours?.isClosed || !todayHours ? "Closed today" : <>Open today · {to12(todayHours.openIntervals?.[0]?.start)}–{to12(todayHours.openIntervals?.[0]?.end)}</>}
              </div>
              {draft.mainPhone && <div className="gprev-row"><span className="material-icons">call</span>{fmtPhone(draft.mainPhone)}</div>}
              {draft.websiteUrl?.url && <div className="gprev-row"><span className="material-icons">public</span>{draft.websiteUrl.url.replace(/^https?:\/\//, "")}</div>}
              <div className="gprev-actions">
                {draft.orderUrl?.url && <span>Order</span>}
                {draft.reservationUrl?.url && <span>Reserve</span>}
                {draft.menuUrl?.url && <span>Menu</span>}
                <span>Directions</span>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2>Where it goes</h2><Hint id="biz.propagation" /></div>
            <Propagation listings={listings.value || []} runKey={runKey} fields={sent} />
          </section>
        </aside>
      </div>

      {changed.length > 0 && (
        <div className="savebar" role="region" aria-label="Unsaved changes">
          <span><b>{changed.length} unsaved change{changed.length > 1 ? "s" : ""}</b> <span className="muted small">{changed.map((k) => FIELDS[k]).join(", ")}</span></span>
          {errors.length > 0 && <span className="err-text small">{errors[0]}</span>}
          <span className="row-left">
            <button className="btn btn-text" disabled={saving} onClick={() => setDraft(JSON.parse(JSON.stringify(base)))}>Discard</button>
            <button className="btn" disabled={saving || errors.length > 0} onClick={save}>{saving ? "Saving…" : "Save to Knowledge Graph"}</button>
          </span>
        </div>
      )}

      <HowTo
        notes={<>Every field on this screen is a built-in field on the location entity. A PUT sends only the fields you include; <code>hours</code> and <code>address</code> are replaced as whole objects, so send them complete. Use <code>entities__getEntityTypeSchema</code> to list the fields (and custom <code>c_</code> fields) an account supports.</>}
        rest={[
          { label: "Read the profile", method: "GET", path: "/entities/AndyBK" },
          {
            label: "Update only what changed",
            method: "PUT",
            path: "/entities/AndyBK",
            body: {
              name: "Velvet Fern Salon & Spa",
              mainPhone: "+19177249988",
              websiteUrl: { url: "https://www.velvetfernsalon.com" },
              address: { line1: "1 Rodney Street", city: "Kingston", region: "NY", postalCode: "12401", countryCode: "US" },
              hours: { monday: { openIntervals: [{ start: "07:00", end: "18:00" }] }, "…": "other days", holidayHours: [{ date: "2026-12-25", isClosed: true }] },
              paymentOptions: ["VISA", "MASTERCARD", "APPLEPAY", "CASH"],
            },
          },
          { label: "Edits suggested by publishers or staff", method: "GET", path: "/suggestions?entityIds=AndyBK", note: "Route profile edits from salon staff through Suggestions so a manager approves them before they go live." },
          { label: "Prove the change landed", method: "GET", path: "/listings/accuracy?entityId=AndyBK" },
        ]}
        mcp={[
          { tool: "entities__getEntity", args: { path: { entityId: "AndyBK", externalBusinessId: "5554655" }, query: { fields: "name,address,mainPhone,websiteUrl,hours" } } },
          { tool: "entities__getEntityTypeSchema", args: { path: { entityType: "location", externalBusinessId: "5554655" } }, note: "Every field this account's locations can hold." },
          { tool: "suggestions__listSuggestions", args: { path: { externalBusinessId: "5554655" }, query: { entityIds: "AndyBK", statuses: "pending" } } },
          { tool: "listings__ListListingAccuracy", args: { business_id: 4945323, entity_ids: ["AndyBK"], field_names: ["NAME", "ADDRESS", "MAIN_PHONE", "URL", "HOURS"] } },
        ]}
        prompt="Compare Velvet Fern's Knowledge Graph profile with what Google, Apple and Yelp show for name, address, phone, website and hours, and list any mismatches."
      />
    </div>
  );
}
