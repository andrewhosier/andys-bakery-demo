import * as React from "react";
import { yext } from "./api";
import { HowTo, Stat, Hint } from "./ui";
import { useDemo } from "./context";

// ---------------- SAMPLE DATA ----------------
// Scout is not configured on the test account (Brand Scout onboarding
// status: "unconfigured"), so everything in this file is invented for the demo.
// Competitor names are fictional. Each block notes the MCP tool that returns the real thing.

const KEYWORDS = ["hair salon near me", "balayage kingston ny", "best nail salon kingston", "day spa kingston"];
const COMPETITORS = [
  { name: "Velvet Fern Salon & Spa", you: true, rank: [4, 2, 6, 9], ai: [38, 61, 22, 12], rating: 4.6, reviews: 214, replyRate: 0.42, perMonth: 6, postAge: 38, replyDays: 9.5, accuracy: 0.86, serpWin: [44, 71, 31, 18] },
  { name: "Rondout Hair Studio", rank: [1, 5, 2, 3], ai: [71, 33, 64, 40], rating: 4.8, reviews: 512, replyRate: 0.91, perMonth: 19, postAge: 4, replyDays: 1.2, accuracy: 0.98, serpWin: [] as number[] },
  { name: "Stockade Beauty Bar", rank: [2, 1, 4, 6], ai: [55, 70, 31, 18], rating: 4.7, reviews: 388, replyRate: 0.77, perMonth: 14, postAge: 7, replyDays: 2.1, accuracy: 0.95, serpWin: [] as number[] },
  { name: "Hudson Glow Spa", rank: [3, 7, 1, 11], ai: [49, 12, 58, 9], rating: 4.5, reviews: 301, replyRate: 0.35, perMonth: 11, postAge: 12, replyDays: 6.0, accuracy: 0.91, serpWin: [] as number[] },
  { name: "Uptown Shears", rank: [6, 9, 8, 1], ai: [20, 8, 15, 66], rating: 4.4, reviews: 176, replyRate: 0.6, perMonth: 9, postAge: 5, replyDays: 3.4, accuracy: 0.97, serpWin: [] as number[] },
];
const ENGINES = [
  { name: "ChatGPT", you: 31, leader: 68 },
  { name: "Google AI Overviews", you: 44, leader: 72 },
  { name: "Gemini", you: 27, leader: 59 },
  { name: "Perplexity", you: 19, leader: 63 },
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
  { id: "faq", title: "Answer the questions AI engines are asked", signal: "SCOUT_AI_CITATION_COUNT", why: "Competitors with FAQs on their profile and site are cited 2.4× more often in AI answers for “balayage kingston ny”.", impact: "High", fix: { kind: "kg", label: "Add 4 FAQs to the Knowledge Graph" } },
  { id: "reply", title: "Reply to negative reviews within 2 days", signal: "SCOUT_NEGATIVE_REVIEWS_RESPONDED_TO_FRACTION", why: "You reply to 42% of reviews; the top two competitors reply to 77–91%. Response rate is a Google local ranking input.", impact: "High", fix: { kind: "go", to: "reviews", label: "Open the reply queue" } },
  { id: "velocity", title: "Lift review velocity", signal: "SCOUT_NEW_REVIEWS_PER_MONTH", why: "You average 6 new reviews a month vs 19 for the market leader.", impact: "High", fix: { kind: "go", to: "requests", label: "Send review requests" } },
  { id: "holiday", title: "Publish holiday hours before Dec 20", signal: "SCOUT_AGE_OF_LAST_BUSINESS_HOURS_UPDATE_BY_OWNER_DAYS", why: "Hours last updated by the owner 131 days ago. Fresh hours are a strong freshness signal in December.", impact: "Medium", fix: { kind: "go", to: "business", label: "Edit holiday hours" } },
  { id: "page", title: "Give each service its own page", signal: "SCOUT_HAS_LOCAL_LANDING_PAGE", why: "No landing page ranks for “day spa kingston”; Uptown Shears ranks #1 with a dedicated spa page and LocalBusiness schema.", impact: "Medium", fix: { kind: "go", to: "pages", label: "Plan it in Pages" } },
  { id: "posts", title: "Post weekly on Google", signal: "SCOUT_MOST_RECENT_POST_AGE_DAYS", why: "Last Google post 38 days ago; active competitors post 4–6 times a month.", impact: "Medium", fix: { kind: "go", to: "posts", label: "Compose a post" } },
];

const FAQS = [
  { question: "Do you offer balayage and color correction?", answer: "Yes. Our color specialists offer balayage, highlights and color correction. Book a free consultation online first." },
  { question: "Do you take walk-ins?", answer: "We welcome walk-ins for nails and brows when a technician is free. Hair services are by appointment." },
  { question: "Do you do bridal hair and makeup?", answer: "Yes. We offer bridal trials and on-site wedding-day styling for the whole party." },
  { question: "What are your holiday hours?", answer: "We post holiday hours on Google and our website each season. We're closed on Christmas Day." },
];
type Biz = (typeof COMPETITORS)[number];
// Google ranking signals Scout tracks per business (Analytics API / metric view scoutSearchResults)
const SIGNALS: { label: string; v: (c: Biz) => number; fmt: (n: number) => string; better: "high" | "low" }[] = [
  { label: "Rating", v: (c) => c.rating, fmt: (n) => `${n}★`, better: "high" },
  { label: "Reviews", v: (c) => c.reviews, fmt: (n) => String(n), better: "high" },
  { label: "New reviews / month", v: (c) => c.perMonth, fmt: (n) => String(n), better: "high" },
  { label: "Avg reply time", v: (c) => c.replyDays, fmt: (n) => `${n} days`, better: "low" },
  { label: "Last Google post", v: (c) => c.postAge, fmt: (n) => `${n} days ago`, better: "low" },
  { label: "Listing accuracy", v: (c) => c.accuracy, fmt: (n) => `${Math.round(n * 100)}%`, better: "high" },
];
// ------------------------------------------------


export default function Scout() {
  const { go, entity, reloadEntity } = useDemo();
  const [kw, setKw] = React.useState(0);
  const [done, setDone] = React.useState<Record<string, string>>({});
  const [confirmFaq, setConfirmFaq] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const sorted = [...COMPETITORS].sort((a, b) => a.rank[kw] - b.rank[kw]);
  const you = COMPETITORS[0];
  const leader = sorted[0];
  const existingFaqs = (entity?.frequentlyAskedQuestions || []) as { question: string; answer: string }[];

  async function applyFaq() {
    setBusy(true);
    const merged = [...existingFaqs, ...FAQS.filter((f) => !existingFaqs.some((e) => e.question === f.question))];
    const r = await yext("entity.update", { fields: { frequentlyAskedQuestions: merged } });
    setBusy(false);
    setConfirmFaq(false);
    setDone((d) => ({ ...d, faq: r.ok ? `Saved ${merged.length} FAQs to the Knowledge Graph. They now show on the Pages preview.` : `Failed: ${r.error}` }));
    if (r.ok) reloadEntity();
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Scout</h1>
          <p className="lede">Where you rank against nearby competitors on Google and in AI answers, and the fixes that move you up.</p>
        </div>
      </header>


      <div className="stats">
        <Stat hint="scout.visibility" label="AI visibility" value="30%" sub="share of AI answers that mention you · leader 66%" />
        <Stat hint="scout.rank" label="Avg Google rank" value={(you.rank.reduce((a, b) => a + b, 0) / you.rank.length).toFixed(1)} sub="across 4 tracked keywords" />
        <Stat hint="scout.winrate" label="Head-to-head win rate" value="41%" sub="vs 4 tracked competitors" />
        <Stat hint="scout.reply" label="Review reply rate" value="42%" sub="market median 68%" />
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Competitor rankings</h2><Hint id="scout.rankings" />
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
          <div className="card-head"><h2>AI search visibility</h2><Hint id="scout.ai" /></div>
          {ENGINES.map((e) => (
            <div key={e.name} className="eng">
              <div className="row"><span>{e.name}</span><span className="muted small">you {e.you}% · leader {e.leader}%</span></div>
              <div className="bar2"><span className="lead" style={{ width: `${e.leader}%` }} /><span className="me" style={{ width: `${e.you}%` }} /></div>
            </div>
          ))}
          <p className="muted small">MCP: <code>scout__GetAIBrandSentimentDetails</code>, <code>scout__GetAICitationsExport</code> (which pages the AI cited), <code>scout__GetBooleanMetricOverTime</code>.</p>
        </section>

        <section className="card">
          <div className="card-head"><h2>Google search · “{KEYWORDS[kw]}”</h2><Hint id="scout.serp" /></div>
          <div className="pack">
            <div className="pack-head small muted">Google local results · tracked businesses</div>
            {sorted.filter((c, i) => i < 3 || c.you).map((c) => (
              <div key={c.name} className={`pack-row ${c.you ? "you" : ""} ${c.rank[kw] > 3 ? "out" : ""}`}>
                <span className="pack-pin">{c.rank[kw]}</span>
                <span className="pack-name">{c.name}<span className="small muted">{c.rating}★ ({c.reviews}){c.rank[kw] <= 3 ? " · in the 3-pack" : c.you ? ` · not in the 3-pack, behind ${sorted.filter((x) => x.rank[kw] < c.rank[kw]).length} tracked competitors` : ""}</span></span>
              </div>
            ))}
          </div>
          <table className="sig">
            <thead><tr><th>Google signal</th><th>You</th><th>#1 · {leader.name}</th></tr></thead>
            <tbody>
              {SIGNALS.map((g) => {
                const behind = g.better === "high" ? g.v(you) < g.v(leader) : g.v(you) > g.v(leader);
                return (
                  <tr key={g.label}>
                    <td>{g.label}</td>
                    <td className={behind && !leader.you ? "err-text" : ""}>{g.fmt(g.v(you))}</td>
                    <td>{g.fmt(g.v(leader))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted small">Search-results win rate for this keyword: <b>{you.serpWin[kw]}%</b> (how often you rank above a tracked competitor). Analytics API: <code>SCOUT_GOOGLE_RANK</code>, <code>SCOUT_SERP_WIN_RATE</code>; MCP metric view <code>scoutSearchResults</code>.</p>
        </section>
      </div>

      <section className="card accent">
        <div className="card-head"><h2>From recommendation to fix</h2><Hint id="scout.recs" /></div>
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
          { label: "Visibility, AI rank and Google rank over time", method: "POST", path: "/analytics/reports", body: { metrics: ["SCOUT_VISIBILITY_SCORE", "SCOUT_AI_RANK_SCORE", "SCOUT_GOOGLE_RANK"], dimensions: ["WEEKS"], filters: { startDate: "2026-11-01", endDate: "2026-12-20", entityIds: ["AndyBK"] } } },
          { label: "Head-to-head and market win rates", method: "POST", path: "/analytics/reports", body: { metrics: ["SCOUT_OVERALL_HEAD_TO_HEAD_WIN_RATE", "SCOUT_AI_WIN_RATE", "SCOUT_SERP_WIN_RATE"], dimensions: ["WEEKS"], filters: { startDate: "2026-11-01", endDate: "2026-12-20" } } },
          { label: "Large reports: check status", method: "GET", path: "/analytics/standardreports/{reportId}", note: "Add async=true to the report call, then poll this." },
          { label: "What this account can query", method: "GET", path: "/analytics/catalog", note: "Metric and dimension names; Scout metrics are listed in the Scout Data Dictionary." },
          { label: "Apply a fix: FAQs", method: "PUT", path: "/entities/AndyBK", body: { frequentlyAskedQuestions: [{ question: "Do you offer balayage?", answer: "Yes…" }] } },
          { label: "Apply a fix: description with service + city", method: "PUT", path: "/entities/AndyBK", body: { description: "Full-service beauty salon in Kingston, NY…" } },
        ]}
        mcp={[
          { tool: "brand_scout_onboarding__GetOnboardingStatus", args: { parent: "accounts/4945323" }, note: "Today returns phase: unconfigured, next step create_client." },
          { tool: "scout__GetPublishedPromptConfiguration", note: "The AI prompts Scout asks engines (e.g. “best balayage in Kingston”)." },
          { tool: "scout__GetMetricsByBrandName", note: "You vs competitors on any SCOUT_* metric." },
          { tool: "scout__GetHeadToHeadWinRates", note: "Win / loss / tie where you both appear." },
          { tool: "analytics__ListMetricViews", args: { account_id: 4945323 }, note: "Scout views: aiVisibility, aiAnswers, aiCitations, scoutSearchResults, scoutMarketPerformance, scoutHeadToHeadByLocation / ByHex." },
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutAiAnswerRank", "scoutGoogleRank", "scoutAiWinRate"], date_range: { period: "WEEKS", period_count: 8 } } } },
          { tool: "scout__GetSignalMetricMapping", note: "Which signals drive which outcome; feeds the recommendation list." },
          { tool: "actions__ListPendingActions", args: { parent: "accounts/4945323", job_types: ["SCOUT__RECOMMENDATION"] }, note: "Recommendations already turned into approvable actions." },
        ]}
        prompt="Using Scout, compare Velvet Fern Salon & Spa with its top 4 competitors for 'hair salon near me' and 'balayage [city]' on Google rank and AI visibility. List the three changes most likely to lift our win rate, and which Yext API call makes each change."
      />
    </div>
  );
}
