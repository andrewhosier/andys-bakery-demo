import * as React from "react";
import { HowTo, Source, Copy, Hint } from "./ui";
import { useDemo } from "./context";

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
  const out: any = {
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
    sameAs: [e.facebookPageUrl, e.linkedInUrl, e.instagramHandle && `https://www.instagram.com/${e.instagramHandle}`].filter(Boolean),
  };
  const faqs = e.frequentlyAskedQuestions || [];
  const faqSchema = faqs.length
    ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f: any) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: typeof f.answer === "string" ? f.answer : JSON.stringify(f.answer) } })) }
    : null;
  return { local: out, faq: faqSchema };
}

const LEVELS = [
  {
    name: "Managed",
    who: "Reseller ops team, no developers",
    what: "Location pages, a directory and a locator from Yext templates. Every field comes from the Knowledge Graph, so an hours change or a new FAQ rebuilds the page on its own.",
    scout: "Fixes Scout's missing-landing-page and missing-schema signals for every salon on day one.",
  },
  {
    name: "Assisted",
    who: "Agents propose, people approve",
    what: "Scout raises page opportunities as Action Center items: add a page, regenerate a page group, publish a sitemap, register with Search Console. Someone approves and Pages deploys.",
    scout: "Closes the loop from a Scout recommendation to a deployed page without a ticket.",
  },
  {
    name: "Built",
    who: "Your developers, like this demo",
    what: "PagesJS: React templates fed by streams, serverless functions holding API keys, and your own components such as booking widgets, stylist pickers and review walls. Deployed from Git.",
    scout: "Anything Scout can measure, you can build a page for, such as service × city pages for the searches salons lose.",
  },
];

const SALON = [
  ["Salon page", "One per location: hours, holiday banner, booking CTA, latest reviews, LocalBusiness schema", "location entity"],
  ["Service pages", "Balayage, color correction, extensions: one per service, per city where Scout shows a gap", "services field or a ce_service type"],
  ["Stylist pages", "Bio, specialties, portfolio, “book with” button. Strong for AI answers that name people", "bios or a ce_stylist type"],
  ["FAQ blocks", "Shared answers on every page with FAQPage schema. The Scout FAQ fix lands here automatically", "frequentlyAskedQuestions"],
  ["Offers & events", "Seasonal promos that also go out as Google posts from Social", "events / posts"],
];

export default function Pages() {
  const { entity } = useDemo();
  const schema = React.useMemo(() => schemaFor(entity), [entity]);
  const localJson = schema ? JSON.stringify(schema.local, null, 2) : "";
  const faqs = (entity?.frequentlyAskedQuestions || []) as any[];
  const today = new Date();
  const upcoming = (entity?.hours?.holidayHours || []).filter((h: any) => new Date(h.date + "T23:59:00") >= today).slice(0, 2);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Pages</h1>
          <p className="lede">How far Pages goes with Scout: from managed templates to agent-proposed pages to fully custom builds like the one you're using now.</p>
        </div>
      </header>

      <section className="card">
        <div className="card-head"><h2>Three ways to run Pages</h2><Hint id="pages.levels" /></div>
        <div className="levels">
          {LEVELS.map((l, i) => (
            <article key={l.name} className="level">
              <div className="level-n">{i + 1}</div>
              <h3>{l.name}</h3>
              <p className="muted small">{l.who}</p>
              <p>{l.what}</p>
              <p className="small"><b>With Scout:</b> {l.scout}</p>
            </article>
          ))}
        </div>
        <p className="small"><b>Our recommendation for a salon reseller:</b> run levels 1 and 2 for every salon (one template set, driven by the Knowledge Graph, with Scout opportunities approved in Action Center), and save level 3 for flagship clients and the reseller's own tooling. Salons get pages that keep themselves current, and developers only build what's unique.</p>
      </section>

      <div className="grid2">
        <section className="card">
          <div className="card-head"><h2>Live page preview</h2><Hint id="pages.preview" /><span className="muted small">rendered from AndyBK right now</span></div>
          <div className="lp">
            <div className="lp-hero">
              <b>{entity?.name || "…"}</b>
              <span>{entity?.address?.city}, {entity?.address?.region}</span>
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
              <dl className="small">{faqs.slice(0, 4).map((f) => <React.Fragment key={f.question}><dt>{f.question}</dt><dd>{typeof f.answer === "string" ? f.answer : ""}</dd></React.Fragment>)}</dl>
            ) : (
              <p className="muted small">No FAQs on the entity yet. Apply the FAQ fix in Scout and they appear here, in the schema, and on the deployed page.</p>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h2>Structured data from the Knowledge Graph</h2><Hint id="pages.schema" />{localJson && <Copy text={localJson} />}</div>
          <p className="muted small">The JSON-LD a Pages template emits for AndyBK. This is what Scout's <code>SCOUT_HAS_LOCAL_BUSINESS_SCHEMA</code> checks and what AI engines read.</p>
          <pre className="tall">{localJson || "Loading entity…"}</pre>
          {schema?.faq && <p className="small ok-text">Plus a FAQPage block with {faqs.length} questions.</p>}
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>What a salon site looks like on Pages</h2><Hint id="pages.plan" /></div>
        <div className="scroll">
          <table className="tbl stack">
            <thead><tr><th>Page type</th><th>What's on it</th><th>Knowledge Graph source</th></tr></thead>
            <tbody>{SALON.map(([a, b, c]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td><td><code>{c}</code></td></tr>)}</tbody>
          </table>
        </div>
        <p className="muted small">How much can be managed? Everything in the first two columns can be edited by non-developers, because it's all entity data. Developers own the templates once; after that, adding a salon or a service is a Knowledge Graph change, not a code change.</p>
      </section>

      <HowTo
        notes={<>This demo is a PagesJS site: <code>src/templates/partner-demo.tsx</code> is a static template, and <code>src/functions/http/api/*.ts</code> are serverless functions that hold the API key. A location template adds a <code>stream</code> in its config so Pages rebuilds the page whenever the entity changes.</>}
        rest={[
          { label: "Content the template streams in", method: "GET", path: "/entities/AndyBK?fields=name,hours,description,frequentlyAskedQuestions" },
          { label: "Attach a custom domain", method: "POST", path: "/pages/domains", note: "Pages Domains API: domains, associations and managed certificates for each salon's own URL. Body and exact path per the Pages > Domains reference." },
        ]}
        mcp={[
          { tool: "actions__ListPendingActions", args: { parent: "accounts/4945323", action_types: ["PAGES__SCOUT_OPPORTUNITY", "PAGES__PAGE_ADDED", "PAGES__PAGE_REGENERATED", "PAGES__SITEMAP_GENERATION"] }, note: "Page changes Scout or Autopilot has proposed." },
          { tool: "actions__ListActionOperations", args: { parent: "accounts/4945323/actions/-", filter: { action_types: ["UPDATE_PAGES"], status: "PENDING_APPROVAL", tool_name: "", task_id: 0, step_index: 0 }, page_size: 50, page_token: "" } },
          { tool: "entities__getEntity", args: { path: { entityId: "AndyBK", externalBusinessId: "5554655" }, query: { fields: "frequentlyAskedQuestions,services" } }, note: "Check that the content a page needs exists before building it." },
        ]}
        prompt="Using Scout, find the searches where One83 Mane has no landing page and a competitor ranks with one. For each, propose a page (title, URL, sections, which Knowledge Graph fields feed it) and tell me which fields are missing."
      />
    </div>
  );
}
