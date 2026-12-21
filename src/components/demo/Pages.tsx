import * as React from "react";
import { yext } from "./api";
import { HowTo, Copy, Hint, Banner } from "./ui";
import { useDemo } from "./context";
import { FAQS } from "./Scout";

// How Scout uses Pages: Scout finds what's missing from the salon's web presence, Pages
// fixes it from the Knowledge Graph, and the next Scout scan measures the result.
// Scout values on this page are SAMPLE data (Scout isn't configured on the test account).
// The FAQ and featured-message recommendations write to the live Knowledge Graph.

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const SCHEMA_DAYS: Record<string, string> = { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" };

function schemaFor(e: any) {
  if (!e) return null;
  const hours = e.hours || {};
  const spec = DAYS.flatMap((d) =>
    (hours[d]?.openIntervals || []).map((i: any) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: SCHEMA_DAYS[d], opens: i.start, closes: i.end })),
  );
  const special = (hours.holidayHours || []).map((h: any) =>
    h.isClosed
      ? { "@type": "OpeningHoursSpecification", validFrom: h.date, validThrough: h.date, opens: "00:00", closes: "00:00" }
      : { "@type": "OpeningHoursSpecification", validFrom: h.date, validThrough: h.date, opens: h.openIntervals?.[0]?.start, closes: h.openIntervals?.[0]?.end },
  );
  const local: any = {
    "@context": "https://schema.org",
    "@type": "BeautySalon",
    name: e.name,
    description: e.description,
    telephone: e.mainPhone,
    url: e.websiteUrl?.url,
    address: e.address && !e.addressHidden ? { "@type": "PostalAddress", streetAddress: e.address.line1, addressLocality: e.address.city, addressRegion: e.address.region, postalCode: e.address.postalCode, addressCountry: e.address.countryCode } : undefined,
    geo: e.yextDisplayCoordinate ? { "@type": "GeoCoordinates", latitude: e.yextDisplayCoordinate.latitude, longitude: e.yextDisplayCoordinate.longitude } : undefined,
    openingHoursSpecification: [...spec, ...special],
    priceRange: e.priceRange === "ONE" ? "$" : e.priceRange === "TWO" ? "$$" : undefined,
    sameAs: [e.facebookPageUrl, e.instagramHandle && `https://www.instagram.com/${e.instagramHandle}`].filter(Boolean),
  };
  const faqs = e.frequentlyAskedQuestions || [];
  const faq = faqs.length
    ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f: any) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: typeof f.answer === "string" ? f.answer : JSON.stringify(f.answer) } })) }
    : null;
  return { local, faq };
}

// ---------------- SAMPLE Scout website signals ----------------
// MCP metric view scoutSearchResults; Analytics API names in the Scout Data Dictionary.
const SIGNALS = [
  { label: "Google profile links to a local page", metric: "SCOUT_HAS_LOCAL_LANDING_PAGE", you: "No, links to the homepage", them: "Yes", bad: true, fix: "Publish the salon page on Pages and set it as the Google profile website." },
  { label: "Local business schema on that page", metric: "SCOUT_HAS_LOCAL_BUSINESS_SCHEMA", you: "No", them: "Yes", bad: true, fix: "Pages writes BeautySalon JSON-LD from the Knowledge Graph (below)." },
  { label: "City and state in the page title", metric: "SCOUT_HAS_CITY_AND_STATE_IN_TITLE", you: "No", them: "Yes", bad: true, fix: "Template title: “Velvet Fern Salon & Spa | Hair Salon in Kingston, NY”." },
  { label: "Page load time", metric: "SCOUT_HTTP_REQUEST_LOAD_TIME_MILLISECONDS", you: "3.8 s", them: "1.2 s", bad: true, fix: "Pages serves pre-built pages from a CDN." },
  { label: "Mobile-friendly signals", metric: "SCOUT_IS_RESPONSIVE", you: "Yes", them: "Yes", bad: false, fix: "Pages templates are responsive." },
  { label: "Phone number on the page", metric: "SCOUT_HAS_GMB_PHONE", you: "Yes", them: "Yes", bad: false, fix: "The phone comes from the same field Listings sends to Google." },
];

type Status = "today" | "beta" | "exploring";
const STATUS: Record<Status, { label: string; tone: string }> = {
  today: { label: "Available today", tone: "t-ok" },
  beta: { label: "Beta", tone: "t-warn" },
  exploring: { label: "Being explored by Yext", tone: "" },
};

const FEATURED = {
  description: "Holiday gift cards for any service, in any amount. Buy online or at the front desk.",
  url: "https://www.velvetfernsalon.com/gift-cards",
};

const AVAILABILITY: { what: string; status: Status; meevo: string }[] = [
  { what: "Scout website signals (local page, schema, title, speed, mobile)", status: "today", meevo: "Read them per salon with the Analytics API or the MCP, as in the table above." },
  { what: "Scout recommendations about pages (add a local page, add schema, fix the title, make it mobile-friendly)", status: "today", meevo: "Read them as agent actions over the MCP and show them in Meevo's portal. They name the location, not the page content, so add your own check that the page really is missing." },
  { what: "Generate a location page for every salon from a template", status: "today", meevo: "Pages builds one core page per location from the Knowledge Graph. Point each salon's Google profile at it." },
  { what: "Content recommendations written to Knowledge Graph fields (FAQs, featured messages)", status: "exploring", meevo: "Build the loop in Meevo now, as the cards above do: Scout signal, draft, approve, Knowledge Graph write." },
  { what: "FAQs suggested from Google Search Console questions", status: "exploring", meevo: "Needs the salon page live on a production domain, so Search Console has data." },
  { what: "Service pages (for example a spa page) created from Scout demand", status: "exploring", meevo: "Build it yourself with a PagesJS template on the services field." },
  { what: "Scout-written articles published to Pages", status: "beta", meevo: "Brand-level content, not local salon pages. Not a fit for single salons yet." },
];
// ------------------------------------------------

export default function Pages() {
  const { entity, reloadEntity, go } = useDemo();
  const schema = React.useMemo(() => schemaFor(entity), [entity]);
  const localJson = schema ? JSON.stringify(schema.local, null, 2) : "";
  const faqs = (entity?.frequentlyAskedQuestions || []) as { question: string; answer: string }[];
  const featured = entity?.featuredMessage as { description?: string; url?: string } | undefined;
  const [state, setState] = React.useState<Record<string, "approved" | "rejected" | "editing" | "saving">>({});
  const [featDraft, setFeatDraft] = React.useState(FEATURED.description);
  const [msg, setMsg] = React.useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const preview = React.useRef<HTMLDivElement>(null);
  const missingFaqs = FAQS.filter((f) => !faqs.some((e) => e.question === f.question));
  const today = new Date();
  const upcoming = (entity?.hours?.holidayHours || []).filter((h: any) => new Date(h.date + "T23:59:00") >= today).slice(0, 2);

  async function approveFaqs() {
    setState((s) => ({ ...s, faq: "saving" }));
    const r = await yext("entity.update", { fields: { frequentlyAskedQuestions: [...faqs, ...missingFaqs] } });
    setState((s) => ({ ...s, faq: r.ok ? "approved" : "editing" }));
    setMsg(r.ok ? { tone: "ok", text: `Added ${missingFaqs.length} FAQs to the Knowledge Graph. The page and its FAQPage schema rebuild from them.` } : { tone: "err", text: r.error || "Save failed" });
    if (r.ok) reloadEntity();
  }
  async function approveFeatured() {
    setState((s) => ({ ...s, feat: "saving" }));
    const r = await yext("entity.update", { fields: { featuredMessage: { description: featDraft, url: FEATURED.url } } });
    setState((s) => ({ ...s, feat: r.ok ? "approved" : "editing" }));
    setMsg(r.ok ? { tone: "ok", text: "Featured message saved to the Knowledge Graph. It shows at the top of the salon page." } : { tone: "err", text: r.error || "Save failed" });
    if (r.ok) reloadEntity();
  }
  const showPreview = () => preview.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const Actions = ({ id, onApprove, editable }: { id: string; onApprove: () => void; editable?: boolean }) => {
    const st = state[id];
    if (st === "approved") return <span className="pill t-ok">Approved · saved to the Knowledge Graph</span>;
    if (st === "rejected") return <span className="row-left"><span className="pill">Rejected</span><button className="btn btn-text btn-sm" onClick={() => setState((s) => ({ ...s, [id]: undefined as any }))}>Undo</button></span>;
    return (
      <div className="rec-actions">
        <button className="btn btn-text btn-sm" onClick={() => setState((s) => ({ ...s, [id]: "rejected" }))}>Reject</button>
        {editable && <button className="btn btn-secondary btn-sm" onClick={() => setState((s) => ({ ...s, [id]: st === "editing" ? undefined as any : "editing" }))}>Edit</button>}
        <button className="btn btn-sm" disabled={st === "saving"} onClick={onApprove}>{st === "saving" ? "Saving…" : "Approve"}</button>
      </div>
    );
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Pages + Scout</h1>
          <p className="lede">Scout finds what's missing from the salon's website. Pages fixes it from the Knowledge Graph, and the next Scout scan shows whether it worked.</p>
        </div>
      </header>

      <section className="card">
        <div className="card-head"><h2>How Scout uses Pages</h2><Hint id="pages.loop" /></div>
        <ol className="loop">
          <li><b>Scout spots a gap</b><span className="small muted">Website signals and AI answers, per salon</span></li>
          <li><b>A fix is recommended</b><span className="small muted">With the evidence and a preview</span></li>
          <li><b>Someone approves</b><span className="small muted">Approve, edit or reject in Meevo</span></li>
          <li><b>The Knowledge Graph updates</b><span className="small muted">FAQs, featured message, website link</span></li>
          <li><b>Pages rebuilds the page</b><span className="small muted">Content and schema, no code change</span></li>
          <li><b>Scout measures it</b><span className="small muted">Win rate on the next scan</span></li>
        </ol>
      </section>

      <section className="card">
        <div className="card-head"><h2>What Scout checks on the salon's website</h2><Hint id="pages.signals" /><span className="pill">Sample Scout data</span></div>
        <div className="scroll">
          <table className="tbl stack">
            <thead><tr><th>Signal</th><th>Velvet Fern</th><th>#1 · Rondout Hair Studio</th><th>How Pages fixes it</th></tr></thead>
            <tbody>
              {SIGNALS.map((s) => (
                <tr key={s.metric}>
                  <td><b>{s.label}</b><div className="muted small"><code>{s.metric}</code></div></td>
                  <td className={s.bad ? "err-text" : "ok-text"}>{s.you}</td>
                  <td>{s.them}</td>
                  <td className="small">{s.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">Scout reads the website linked from the Google profile. “Links to a local page” only means the link isn't the homepage, and “phone number on the page” means any phone number was found, so check the page itself before recommending a fix.</p>
      </section>

      <section className="card accent">
        <div className="card-head"><h2>Recommended page fixes</h2><Hint id="pages.recs" /></div>
        {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
        <div className="recs">
          <article className="rec">
            <div className="row"><b>Publish a local page and link it from Google</b><span className={`pill ${STATUS.today.tone}`}>{STATUS.today.label}</span></div>
            <p className="small"><b>Why:</b> the Google profile links to the homepage, so Scout finds no local page, no schema and no city in the title. Rondout Hair Studio has all three and ranks #1 for “hair salon near me”.</p>
            <p className="small"><b>Affects:</b> 1 salon · Knowledge Graph field <code>websiteUrl</code> once the page is live</p>
            <div className="rec-actions"><button className="btn btn-sm" onClick={showPreview}>Preview the page</button></div>
          </article>

          <article className="rec">
            <div className="row"><b>Answer the questions AI asks about you</b><span className={`pill ${STATUS.today.tone}`}>{STATUS.today.label}</span></div>
            <p className="small"><b>Why:</b> AI answers about nails and day spas in Kingston don't name the salon. These {FAQS.length} FAQs cover them.</p>
            <p className="small"><b>Affects:</b> the salon page FAQ section and its FAQPage schema · field <code>frequentlyAskedQuestions</code></p>
            <ul className="small">{FAQS.map((f) => <li key={f.question}>{f.question}{faqs.some((e) => e.question === f.question) && <span className="muted"> (already on the page)</span>}</li>)}</ul>
            {missingFaqs.length ? <Actions id="faq" onApprove={approveFaqs} /> : <span className="pill t-ok">All on the page already</span>}
          </article>

          <article className="rec">
            <div className="row"><b>Promote gift cards like the competitors do</b><span className={`pill ${STATUS.today.tone}`}>{STATUS.today.label}</span></div>
            <p className="small"><b>Why:</b> the two salons above you on Google are promoting holiday gift cards; Velvet Fern isn't.</p>
            <p className="small"><b>Affects:</b> the banner at the top of the salon page · field <code>featuredMessage</code></p>
            {state.feat === "editing" ? <textarea id="feat-draft" rows={2} value={featDraft} onChange={(e) => setFeatDraft(e.target.value)} /> : <p className="msg small">{featDraft}</p>}
            <Actions id="feat" onApprove={approveFeatured} editable />
          </article>

          <article className="rec">
            <div className="row"><b>Add a spa services page</b><span className="pill">{STATUS.exploring.label}</span></div>
            <p className="small"><b>Why:</b> you rank #9 for “day spa kingston”. The #1 result has a page just for spa services that links back to its salon page.</p>
            <p className="small"><b>Today:</b> build it yourself as a PagesJS template on the <code>services</code> field. Yext recommending and creating these pages is still being explored.</p>
            <div className="rec-actions"><button className="btn btn-secondary btn-sm" onClick={() => go("scout")}>See it in Scout</button></div>
          </article>
        </div>
      </section>

      <div className="grid2" ref={preview}>
        <section className="card">
          <div className="card-head"><h2>The salon page on Pages</h2><Hint id="pages.preview" /><span className="muted small">rendered from the live entity</span></div>
          <div className="lp">
            {featured?.description && <div className="lp-banner">{featured.description}</div>}
            <div className="lp-hero">
              <b>{entity?.name || "…"}</b>
              <span>Hair salon in {entity?.address?.city}, {entity?.address?.region}</span>
            </div>
            {upcoming.length > 0 && (
              <div className="lp-banner">Holiday hours: {upcoming.map((h: any) => `${new Date(h.date + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })} ${h.isClosed ? "closed" : `${h.openIntervals?.[0]?.start}–${h.openIntervals?.[0]?.end}`}`).join(" · ")}</div>
            )}
            <p className="small">{entity?.description}</p>
            <div className="lp-hours small">
              {DAYS.map((d) => {
                const iv = entity?.hours?.[d]?.openIntervals?.[0];
                return <span key={d}><b>{d.slice(0, 3)}</b> {iv ? `${iv.start}–${iv.end}` : "closed"}</span>;
              })}
            </div>
            <h4>FAQ</h4>
            {faqs.length ? (
              <dl className="small">{faqs.slice(0, 6).map((f) => <React.Fragment key={f.question}><dt>{f.question}</dt><dd>{typeof f.answer === "string" ? f.answer : ""}</dd></React.Fragment>)}</dl>
            ) : (
              <p className="muted small">No FAQs yet. Approve the FAQ fix above and they appear here and in the schema.</p>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h2>Schema Scout looks for</h2><Hint id="pages.schema" />{localJson && <Copy text={localJson} />}</div>
          <p className="muted small">The JSON-LD the salon page carries, built from the Knowledge Graph. This is what <code>SCOUT_HAS_LOCAL_BUSINESS_SCHEMA</code> checks and what AI engines read.</p>
          <pre className="tall">{localJson || "Loading entity…"}</pre>
          {schema?.faq && <p className="small ok-text">Plus a FAQPage block with {faqs.length} questions.</p>}
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>What's available today</h2><Hint id="pages.status" /></div>
        <div className="scroll">
          <table className="tbl stack">
            <thead><tr><th>Scout + Pages capability</th><th>Status</th><th>What it means for Meevo</th></tr></thead>
            <tbody>
              {AVAILABILITY.map((a) => (
                <tr key={a.what}><td><b>{a.what}</b></td><td><span className={`pill ${STATUS[a.status].tone}`}>{STATUS[a.status].label}</span></td><td className="small">{a.meevo}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>Our recommendation for Meevo</h2></div>
        <ol className="steps">
          <li><b>Give every salon a Pages location page and link it from Google.</b> One template, fed by the Knowledge Graph. It clears the local-page, schema and title signals in one go, and every later fix lands on a page Scout can see.</li>
          <li><b>Run the Scout → fix loop in Meevo's portal.</b> Read Scout's signals and agent actions over the Analytics API and MCP, draft the fix, let the salon approve, and write it to the Knowledge Graph. Pages rebuilds the page and the next scan measures it. Start with FAQs and featured messages.</li>
          <li><b>Only recommend page fixes to salons on Meevo Pages.</b> Check the page before recommending, and show the same signals to Meevo's own team as an upgrade lead for salons that aren't on Pages yet.</li>
          <li><b>Add later:</b> service pages for searches like “day spa kingston”, and FAQs from Search Console once each salon page is live on its own domain.</li>
        </ol>
      </section>

      <HowTo
        notes={<>Scout data comes from the Analytics API or the MCP. The fixes are ordinary Knowledge Graph writes, and a Pages location template with a <code>stream</code> on the entity rebuilds the page whenever those fields change. This demo is itself a PagesJS site.</>}
        rest={[
          { label: "Website signals for the salon", method: "POST", path: "/analytics/reports", body: { metrics: ["SCOUT_HAS_LOCAL_LANDING_PAGE", "SCOUT_HAS_LOCAL_BUSINESS_SCHEMA", "SCOUT_HAS_CITY_AND_STATE_IN_TITLE", "SCOUT_IS_RESPONSIVE", "SCOUT_HTTP_REQUEST_LOAD_TIME_MILLISECONDS"], filters: { startDate: "2026-11-16", endDate: "2026-12-15", entityIds: ["AndyBK"] } } },
          { label: "Approve the FAQ fix", method: "PUT", path: "/entities/AndyBK", body: { frequentlyAskedQuestions: [{ question: "Do you sell spa gift cards?", answer: "Yes…" }] } },
          { label: "Approve the featured message", method: "PUT", path: "/entities/AndyBK", body: { featuredMessage: { description: FEATURED.description, url: FEATURED.url } } },
          { label: "Link the new page from Google", method: "PUT", path: "/entities/AndyBK", body: { websiteUrl: { url: "https://salons.velvetfernsalon.com/kingston-ny" } }, note: "Listings sends it to the Google profile." },
          { label: "What the page template streams in", method: "GET", path: "/entities/AndyBK?fields=name,hours,description,featuredMessage,frequentlyAskedQuestions,services" },
          { label: "Put the page on the salon's domain", method: "POST", path: "/domains", note: "Then POST /domains/{domainId}/associations to point it at the site." },
        ]}
        mcp={[
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutHasLocalLandingPage", "scoutHasLocalBusinessSchema", "scoutHasCityAndStateInTitle", "scoutIsResponsive", "scoutHttpRequestLoadTimeMilliseconds"], dimension_ids: ["businessName"] } }, note: "Metric view scoutSearchResults: you and each competitor." },
          { tool: "actions__ListPendingActions", args: { parent: "accounts/4945323", action_types: ["PAGES__SCOUT_OPPORTUNITY"] }, note: "Scout's page recommendations, to show in Meevo's portal." },
          { tool: "actions__ListActionOperations", args: { parent: "accounts/4945323/actions/-", filter: { action_types: ["UPDATE_PAGES"], status: "PENDING_APPROVAL", tool_name: "", task_id: 0, step_index: 0 }, page_size: 50, page_token: "" }, note: "The proposed page changes behind them." },
          { tool: "entities__getEntity", args: { path: { entityId: "AndyBK", externalBusinessId: "5554655" }, query: { fields: "websiteUrl,featuredMessage,frequentlyAskedQuestions,services" } }, note: "Check the content a fix needs exists first." },
        ]}
        prompt="Using Scout, check Velvet Fern Salon & Spa's website signals against its top competitor. For each gap, recommend the fix, the Knowledge Graph field it writes, and what the salon page will show once it's approved."
      />
    </div>
  );
}
