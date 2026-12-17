import * as React from "react";
import { yext } from "./api";
import { Banner, HowTo, Source, Stat } from "./ui";
import { useDemo } from "./context";

// ---------------- SAMPLE DATA ----------------
// Scout is not configured on the Andy's Bakery test account (Brand Scout onboarding
// status: "unconfigured"), so everything in this file is invented for the demo.
// Competitor names are fictional. Each block notes the MCP tool that returns the real thing.

const KEYWORDS = ["bakery near me", "custom cakes kingston ny", "best croissant kingston", "weekend brunch kingston"];
const COMPETITORS = [
  { name: "Andy's Bakery", you: true, rank: [4, 2, 6, 9], ai: [38, 61, 22, 12], rating: 4.6, reviews: 214, replyRate: 0.42 },
  { name: "Rondout Crumb Co.", rank: [1, 5, 2, 3], ai: [71, 33, 64, 40], rating: 4.8, reviews: 512, replyRate: 0.91 },
  { name: "Stockade Sweets", rank: [2, 1, 4, 6], ai: [55, 70, 31, 18], rating: 4.7, reviews: 388, replyRate: 0.77 },
  { name: "Hudson Hearth Bread", rank: [3, 7, 1, 11], ai: [49, 12, 58, 9], rating: 4.5, reviews: 301, replyRate: 0.35 },
  { name: "Uptown Oven", rank: [6, 9, 8, 1], ai: [20, 8, 15, 66], rating: 4.4, reviews: 176, replyRate: 0.6 },
];
const ENGINES = [
  { name: "ChatGPT", you: 31, leader: 68 },
  { name: "Google AI Overviews", you: 44, leader: 72 },
  { name: "Gemini", you: 27, leader: 59 },
  { name: "Perplexity", you: 19, leader: 63 },
];
// 7x7 local grid, Google rank for "bakery near me" around the store (0 = not in top 20)
const GRID = [
  [0, 14, 11, 9, 12, 17, 0],
  [15, 9, 6, 5, 7, 10, 16],
  [12, 6, 3, 2, 4, 8, 13],
  [10, 5, 2, 1, 3, 6, 11],
  [13, 7, 4, 2, 5, 9, 14],
  [18, 11, 8, 6, 9, 12, 0],
  [0, 0, 15, 12, 16, 0, 0],
];

type Rec = {
  id: string;
  title: string;
  signal: string;
  why: string;
  impact: "High" | "Medium";
  fix: { kind: "go"; to: string; label: string } | { kind: "kg"; label: string };
};
const RECS: Rec[] = [
  { id: "faq", title: "Answer the questions AI engines are asked", signal: "SCOUT_AI_CITATION_COUNT", why: "Competitors with FAQs on their profile and site are cited 2.4× more often in AI answers for “custom cakes kingston ny”.", impact: "High", fix: { kind: "kg", label: "Add 4 FAQs to the Knowledge Graph" } },
  { id: "reply", title: "Reply to negative reviews within 2 days", signal: "SCOUT_NEGATIVE_REVIEWS_RESPONDED_TO_FRACTION", why: "You reply to 42% of reviews; the top two competitors reply to 77–91%. Response rate is a Google local ranking input.", impact: "High", fix: { kind: "go", to: "reviews", label: "Open the reply queue" } },
  { id: "velocity", title: "Lift review velocity", signal: "SCOUT_NEW_REVIEWS_PER_MONTH", why: "You average 6 new reviews a month vs 19 for the market leader.", impact: "High", fix: { kind: "go", to: "requests", label: "Send review requests" } },
  { id: "holiday", title: "Publish holiday hours before Dec 20", signal: "SCOUT_AGE_OF_LAST_BUSINESS_HOURS_UPDATE_BY_OWNER_DAYS", why: "Hours last updated by the owner 131 days ago. Fresh hours are a strong freshness signal in December.", impact: "Medium", fix: { kind: "go", to: "listings", label: "Edit holiday hours" } },
  { id: "page", title: "Give each service its own page", signal: "SCOUT_HAS_LOCAL_LANDING_PAGE", why: "No landing page ranks for “weekend brunch kingston”; Uptown Oven ranks #1 with a dedicated brunch page and LocalBusiness schema.", impact: "Medium", fix: { kind: "go", to: "pages", label: "Plan it in Pages" } },
  { id: "posts", title: "Post weekly on Google", signal: "SCOUT_MOST_RECENT_POST_AGE_DAYS", why: "Last Google post 38 days ago; active competitors post 4–6 times a month.", impact: "Medium", fix: { kind: "go", to: "posts", label: "Compose a post" } },
];

const FAQS = [
  { question: "Do you make custom celebration cakes?", answer: "Yes. Order custom birthday, wedding and celebration cakes at least 72 hours ahead online or at the counter." },
  { question: "Can I order ahead for pickup or delivery?", answer: "Yes. Order online for in-store pickup, curbside pickup or same-day delivery in Kingston." },
  { question: "Do you take brunch reservations?", answer: "Yes. Weekend brunch tables can be booked online." },
  { question: "What are your holiday hours?", answer: "We post holiday hours on Google and our website each season. We're closed on Christmas Day." },
];
// ------------------------------------------------

const cell = (r: number) => (r === 0 ? "c-none" : r <= 3 ? "c-top" : r <= 7 ? "c-mid" : r <= 12 ? "c-low" : "c-bad");

export default function Scout() {
  const { go, entity, reloadEntity } = useDemo();
  const [kw, setKw] = React.useState(0);
  const [done, setDone] = React.useState<Record<string, string>>({});
  const [confirmFaq, setConfirmFaq] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const sorted = [...COMPETITORS].sort((a, b) => a.rank[kw] - b.rank[kw]);
  const you = COMPETITORS[0];
  const existingFaqs = (entity?.frequentlyAskedQuestions || []) as { question: string; answer: string }[];

  async function applyFaq() {
    setBusy(true);
    const merged = [...existingFaqs, ...FAQS.filter((f) => !existingFaqs.some((e) => e.question === f.question))];
    const r = await yext("entity.update", { fields: { frequentlyAskedQuestions: merged } });
    setBusy(false);
    setConfirmFaq(false);
    setDone((d) => ({ ...d, faq: r.ok ? `Saved ${merged.length} FAQs to AndyBK (live write).` : `Failed: ${r.error}` }));
    if (r.ok) reloadEntity();
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Scout</h1>
          <p className="lede">Where you rank against nearby competitors on Google and in AI answers, and the fixes that move you up.</p>
        </div>
        <Source kind="sample" />
      </header>

      <Banner tone="warn">
        <b>Sample data.</b> Scout isn't set up on this test account (Brand Scout onboarding returns <code>unconfigured</code>), so the numbers and competitors below are invented. Every block names the Yext MCP tool that returns the real data. The <b>fixes</b> at the bottom are real: they write to the Knowledge Graph or open the live sections of this demo.
      </Banner>

      <div className="stats">
        <Stat kind="sample" label="AI visibility" value="30%" sub="share of AI answers that mention you · leader 66%" />
        <Stat kind="sample" label="Avg Google rank" value={(you.rank.reduce((a, b) => a + b, 0) / you.rank.length).toFixed(1)} sub="across 4 tracked keywords" />
        <Stat kind="sample" label="Head-to-head win rate" value="41%" sub="vs 4 tracked competitors" />
        <Stat kind="sample" label="Review reply rate" value="42%" sub="market median 68%" />
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Competitor rankings</h2>
          <div className="seg">
            {KEYWORDS.map((k, i) => <button key={k} className={i === kw ? "on" : ""} onClick={() => setKw(i)}>{k}</button>)}
          </div>
        </div>
        <div className="rank">
          {sorted.map((c) => (
            <div key={c.name} className={`rank-row ${c.you ? "you" : ""}`}>
              <span className="rank-n">#{c.rank[kw]}</span>
              <span className="rank-name">{c.name}</span>
              <span className="bar"><span style={{ width: `${c.ai[kw]}%` }} /></span>
              <span className="rank-ai">{c.ai[kw]}% AI</span>
              <span className="muted small">{c.rating}★ · {c.reviews}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Rank = Google local pack position. Bar = share of AI answers (ChatGPT, Gemini, Perplexity, AI Overviews) naming the business. MCP: <code>scout__GetMetricsByBrandName</code>, <code>scout__GetHeadToHeadWinRates</code>.</p>
      </section>

      <div className="grid2">
        <section className="card">
          <div className="card-head"><h2>AI search visibility</h2></div>
          {ENGINES.map((e) => (
            <div key={e.name} className="eng">
              <div className="row"><span>{e.name}</span><span className="muted small">you {e.you}% · leader {e.leader}%</span></div>
              <div className="bar2"><span className="lead" style={{ width: `${e.leader}%` }} /><span className="me" style={{ width: `${e.you}%` }} /></div>
            </div>
          ))}
          <p className="muted small">MCP: <code>scout__GetAIBrandSentimentDetails</code>, <code>scout__GetAICitationsExport</code> (which pages the AI cited), <code>scout__GetBooleanMetricOverTime</code>.</p>
        </section>

        <section className="card">
          <div className="card-head"><h2>Local grid · “bakery near me”</h2></div>
          <div className="grid7" role="img" aria-label="7 by 7 grid of Google rank around the store">
            {GRID.flat().map((r, i) => <span key={i} className={cell(r)}>{r || "–"}</span>)}
          </div>
          <div className="legend-row small"><span className="c-top">1–3</span><span className="c-mid">4–7</span><span className="c-low">8–12</span><span className="c-bad">13–20</span><span className="c-none">not ranked</span></div>
          <p className="muted small">Each cell is a search from that point, about 0.5 mi apart. MCP: <code>scout__GetHexPerformance</code>, <code>scout__GetWinRatesByH3</code>, <code>scout__GetMapPins</code>.</p>
        </section>
      </div>

      <section className="card accent">
        <div className="card-head"><h2>From recommendation to fix</h2><span className="muted small">recommendations: sample · fixes: live</span></div>
        <div className="recs">
          {RECS.map((r) => (
            <article key={r.id} className="rec">
              <div className="row"><b>{r.title}</b><span className={`pill ${r.impact === "High" ? "t-err" : "t-warn"}`}>{r.impact}</span></div>
              <p className="small">{r.why}</p>
              <p className="muted small">Signal <code>{r.signal}</code></p>
              {r.fix.kind === "go" ? (
                <button className="btn btn-sm" onClick={() => go(r.fix.kind === "go" ? r.fix.to : "")}>{r.fix.label}</button>
              ) : confirmFaq ? (
                <div className="confirm">
                  <p className="small">This writes these FAQs to AndyBK's <code>frequentlyAskedQuestions</code> field{existingFaqs.length ? `, keeping its ${existingFaqs.length} existing ones` : ""}:</p>
                  <ul className="small">{FAQS.map((f) => <li key={f.question}>{f.question}</li>)}</ul>
                  <button className="btn btn-secondary btn-sm" onClick={() => setConfirmFaq(false)}>Cancel</button>{" "}
                  <button className="btn btn-sm" disabled={busy} onClick={applyFaq}>{busy ? "Saving…" : "Write to Knowledge Graph"}</button>
                </div>
              ) : (
                <button className="btn btn-sm" onClick={() => setConfirmFaq(true)}>{r.fix.label}</button>
              )}
              {done[r.id] && <p className="small ok-text">{done[r.id]}</p>}
            </article>
          ))}
        </div>
        <p className="muted small">Live, Scout raises these as Action Center items (for example <code>PAGES__SCOUT_OPPORTUNITY</code>, <code>KG__ENRICHMENT_OPERATION</code>) that an agent or a person approves, and the approved change runs through the same APIs used here.</p>
      </section>

      <HowTo
        title="Recreate Scout with real data"
        notes={<>Turn Scout on first: Brand Scout needs a client configuration (brand, competitors, keywords, prompts). Until then every Scout tool returns empty results, as it does on this account.</>}
        rest={[
          { label: "Prospect scan of a salon not yet on Yext (sales motion)", method: "POST", path: "/scout/prospectScans", note: "Scout Prospecting API, useful for a reseller pitching new salons. Body per the Scout > Prospecting reference." },
          { label: "Read the scan's results and evidence", method: "GET", path: "/scout/prospectScans/{prospectScan}/fetchResults" },
          { label: "Apply a fix: FAQs", method: "PUT", path: "/entities/AndyBK", body: { frequentlyAskedQuestions: [{ question: "Do you make custom celebration cakes?", answer: "Yes…" }] } },
          { label: "Apply a fix: description with service + city", method: "PUT", path: "/entities/AndyBK", body: { description: "Neighborhood bakery in Kingston, NY…" } },
        ]}
        mcp={[
          { tool: "brand_scout_onboarding__GetOnboardingStatus", args: { parent: "accounts/4945323" }, note: "Today returns phase: unconfigured, next step create_client." },
          { tool: "scout__GetPublishedPromptConfiguration", note: "The AI prompts Scout asks engines (e.g. “best custom cakes in Kingston”)." },
          { tool: "scout__GetMetricsByBrandName", note: "You vs competitors on any SCOUT_* metric." },
          { tool: "scout__GetHeadToHeadWinRates", note: "Win / loss / tie where you both appear." },
          { tool: "scout__QueryBrandScoutMetrics", note: "AI visibility, sentiment and citation counts over time." },
          { tool: "scout__GetSignalMetricMapping", note: "Which signals drive which outcome; feeds the recommendation list." },
          { tool: "actions__ListPendingActions", args: { parent: "accounts/4945323", job_types: ["SCOUT__RECOMMENDATION"] }, note: "Recommendations already turned into approvable actions." },
        ]}
        prompt="Using Scout, compare One83 Mane with its top 4 competitors for 'hair salon near me' and 'balayage [city]' on Google rank and AI visibility. List the three changes most likely to lift our win rate, and which Yext API call makes each change."
      />
    </div>
  );
}
