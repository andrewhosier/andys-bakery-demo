import * as React from "react";
import { yext } from "./api";
import { HowTo, Hint } from "./ui";
import { useDemo } from "./context";

// ---------------- SAMPLE DATA ----------------
// Scout is not configured on the test account, so everything here is invented for the demo.
// The layout follows Yext Scout (Home, Google Performance, AI Performance, Action Center),
// cut down to one salon: no brand / location filters, plain-English summaries, one list of fixes.
// Competitor names are fictional.

const PERIOD = "Nov 16 – Dec 15";
const KEYWORDS = ["hair salon near me", "balayage kingston ny", "best nail salon kingston", "day spa kingston"];

const COMPETITORS = [
  { name: "Velvet Fern Salon & Spa", you: true, rank: [4, 2, 6, 9], rating: 4.6, reviews: 214, perMonth: 6, postAge: 38, replyDays: 9.5, accuracy: 0.86 },
  { name: "Rondout Hair Studio", rank: [1, 5, 2, 3], rating: 4.8, reviews: 512, perMonth: 19, postAge: 4, replyDays: 1.2, accuracy: 0.98 },
  { name: "Stockade Beauty Bar", rank: [2, 1, 4, 6], rating: 4.7, reviews: 388, perMonth: 14, postAge: 7, replyDays: 2.1, accuracy: 0.95 },
  { name: "Hudson Glow Spa", rank: [3, 7, 1, 11], rating: 4.5, reviews: 301, perMonth: 11, postAge: 12, replyDays: 6.0, accuracy: 0.91 },
  { name: "Uptown Shears", rank: [6, 9, 8, 1], rating: 4.4, reviews: 176, perMonth: 9, postAge: 5, replyDays: 3.4, accuracy: 0.97 },
];
type Biz = (typeof COMPETITORS)[number];

const WIN = {
  overall: { now: 51, delta: -6, trend: [58, 57, 55, 54, 52, 51] },
  google: { now: 60, delta: 3, trend: [55, 56, 57, 58, 59, 60] },
  ai: { now: 42, delta: -11, trend: [55, 52, 49, 47, 44, 42] },
};

// Head-to-head where you and the competitor both appear (Google + AI)
const H2H = [
  { name: "Rondout Hair Studio", w: 5, l: 14, t: 1 },
  { name: "Stockade Beauty Bar", w: 8, l: 11, t: 1 },
  { name: "Hudson Glow Spa", w: 11, l: 8, t: 1 },
  { name: "Uptown Shears", w: 14, l: 5, t: 1 },
];

const GOOGLE = {
  searches: 96,
  dist: [
    { label: "Top 3", n: 1 },
    { label: "4–10", n: 3 },
    { label: "11–20", n: 0 },
    { label: ">20", n: 0 },
  ],
  byKeyword: [
    { win: 44, delta: -8 },
    { win: 71, delta: 12 },
    { win: 31, delta: -4 },
    { win: 18, delta: 2 },
  ],
};

const AI = {
  searches: 1240,
  questions: 6,
  models: 5,
  dist: [
    { label: "Top 3", n: 4 },
    { label: "4–10", n: 0 },
    { label: "Not named", n: 2 },
  ],
  sentiment: { positive: 212, neutral: 74, negative: 11 },
  citations: [
    { label: "Listings (Google, Yelp, Apple…)", n: 318, owned: true },
    { label: "Your website", n: 41, owned: true },
    { label: "Third-party sites + competitors", n: 196 },
    { label: "Reviews & social", n: 64 },
    { label: "News, forums, other", n: 22 },
  ],
  byModel: [
    { name: "ChatGPT", id: "SEARCH_GPT", win: 28, delta: -14, citations: 141, sentiment: "Positive" },
    { name: "Claude", id: "ANTHROPIC_CLAUDE", win: 39, delta: -3, citations: 88, sentiment: "Positive" },
    { name: "Gemini", id: "GEMINI", win: 35, delta: -9, citations: 102, sentiment: "Neutral" },
    { name: "Google AI Overviews", id: "GOOGLE_AI_OVERVIEW", win: 63, delta: 6, citations: 176, sentiment: "Positive" },
    { name: "Perplexity", id: "PERPLEXITY", win: 47, delta: 8, citations: 134, sentiment: "Positive" },
  ],
  prompts: [
    { q: "What's the best hair salon in Kingston, NY?", you: 3, first: "Rondout Hair Studio" },
    { q: "Where can I get balayage in Kingston?", you: 1, first: "Velvet Fern Salon & Spa" },
    { q: "Best place for a manicure and pedicure near Kingston NY", you: 0, first: "Hudson Glow Spa" },
    { q: "Day spa in the Hudson Valley for a gift card", you: 0, first: "Uptown Shears" },
    { q: "Salon in Kingston that does bridal hair", you: 2, first: "Stockade Beauty Bar" },
    { q: "Is Velvet Fern Salon & Spa good?", you: 1, first: "Velvet Fern Salon & Spa" },
  ],
};

type Rec = {
  id: string;
  group: "Quick wins" | "High impact";
  title: string;
  why: string;
  fix: { kind: "go"; to: string; label: string } | { kind: "kg"; label: string };
};
const RECS: Rec[] = [
  { id: "faq", group: "Quick wins", title: "Answer the questions AI is asked about you", why: "AI answers for “nail salon” and “day spa” don't name you. Competitors with FAQs on their profile are cited about twice as often.", fix: { kind: "kg", label: "Add 4 FAQs" } },
  { id: "holiday", group: "Quick wins", title: "Publish holiday hours", why: "Your hours were last updated 131 days ago. Fresh hours help you rank in December.", fix: { kind: "go", to: "business", label: "Edit holiday hours" } },
  { id: "posts", group: "Quick wins", title: "Post on Google this week", why: "Your last Google post was 38 days ago; the salons above you post weekly.", fix: { kind: "go", to: "posts", label: "Write a post" } },
  { id: "reply", group: "High impact", title: "Reply to 5 reviews waiting for you", why: "You reply in 9.5 days on average; Rondout Hair Studio replies in about a day.", fix: { kind: "go", to: "reviews", label: "Open the reply queue" } },
  { id: "velocity", group: "High impact", title: "Ask recent clients for a review", why: "You get 6 new reviews a month; the #1 salon gets 19.", fix: { kind: "go", to: "requests", label: "Send review requests" } },
  { id: "page", group: "High impact", title: "Add a spa services page", why: "You rank #9 for “day spa kingston”. The #1 result has a page just for spa services.", fix: { kind: "go", to: "pages", label: "Plan it in Pages" } },
];

export const FAQS = [
  { question: "Do you offer balayage and color correction?", answer: "Yes. Our color specialists offer balayage, highlights and color correction. Book a free consultation online first." },
  { question: "Do you take walk-ins?", answer: "We welcome walk-ins for nails and brows when a technician is free. Hair services are by appointment." },
  { question: "Do you do bridal hair and makeup?", answer: "Yes. We offer bridal trials and on-site wedding-day styling for the whole party." },
  { question: "Do you sell spa gift cards?", answer: "Yes. Gift cards for any service or amount are available online and at the front desk." },
];

const SIGNALS: { label: string; v: (c: Biz) => number; fmt: (n: number) => string; better: "high" | "low" }[] = [
  { label: "Rating", v: (c) => c.rating, fmt: (n) => `${n}★`, better: "high" },
  { label: "Reviews", v: (c) => c.reviews, fmt: (n) => String(n), better: "high" },
  { label: "New reviews / month", v: (c) => c.perMonth, fmt: (n) => String(n), better: "high" },
  { label: "Avg reply time", v: (c) => c.replyDays, fmt: (n) => `${n} days`, better: "low" },
  { label: "Last Google post", v: (c) => c.postAge, fmt: (n) => `${n} days ago`, better: "low" },
  { label: "Listing accuracy", v: (c) => c.accuracy, fmt: (n) => `${Math.round(n * 100)}%`, better: "high" },
];
// ------------------------------------------------

type Tab = "overview" | "google" | "ai";

function Delta({ n }: { n: number }) {
  return <span className={`delta ${n >= 0 ? "up" : "down"}`}>{n >= 0 ? "+" : ""}{n}%</span>;
}

function Spark({ data }: { data: number[] }) {
  const w = 220, h = 44, min = Math.min(...data) - 8, max = Math.max(...data) + 8;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / (max - min)) * h}`).join(" ");
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <polygon points={`0,${h} ${pts} ${w},${h}`} className="spark-fill" />
      <polyline points={pts} className="spark-line" />
    </svg>
  );
}

function WinCard({ title, hint, d, text }: { title: string; hint: string; d: { now: number; delta: number; trend: number[] }; text: React.ReactNode }) {
  return (
    <section className="card win">
      <div className="card-head"><h3>{title}</h3><Hint id={hint} /></div>
      <div className="win-n">{d.now}%<Delta n={d.delta} /></div>
      <Spark data={d.trend} />
      <p className="small muted">{text}</p>
    </section>
  );
}

function Dist({ rows, label }: { rows: { label: string; n: number }[]; label: string }) {
  const total = rows.reduce((a, r) => a + r.n, 0) || 1;
  return (
    <div className="dist" aria-label={label}>
      <div className="dist-bar">
        {rows.map((r, i) => r.n > 0 && <span key={r.label} className={`d${i}`} style={{ width: `${(r.n / total) * 100}%` }} />)}
      </div>
      <div className="dist-legend small">
        {rows.map((r, i) => (
          <span key={r.label}><i className={`d${i}`} />{r.label} <b>{Math.round((r.n / total) * 100)}%</b> <span className="muted">({r.n})</span></span>
        ))}
      </div>
    </div>
  );
}

export default function Scout() {
  const { go, entity, reloadEntity } = useDemo();
  const [tab, setTab] = React.useState<Tab>("overview");
  const [kw, setKw] = React.useState(0);
  const [done, setDone] = React.useState<Record<string, string>>({});
  const [dismissed, setDismissed] = React.useState<string[]>([]);
  const [confirmFaq, setConfirmFaq] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const you = COMPETITORS[0];
  const sorted = [...COMPETITORS].sort((a, b) => a.rank[kw] - b.rank[kw]);
  const leader = sorted[0];
  const existingFaqs = (entity?.frequentlyAskedQuestions || []) as { question: string; answer: string }[];
  const mentions = AI.sentiment.positive + AI.sentiment.neutral + AI.sentiment.negative;
  const citeTotal = AI.citations.reduce((a, c) => a + c.n, 0);

  async function applyFaq() {
    setBusy(true);
    const merged = [...existingFaqs, ...FAQS.filter((f) => !existingFaqs.some((e) => e.question === f.question))];
    const r = await yext("entity.update", { fields: { frequentlyAskedQuestions: merged } });
    setBusy(false);
    setConfirmFaq(false);
    setDone((d) => ({ ...d, faq: r.ok ? `Saved ${merged.length} FAQs to the Knowledge Graph. Listings, Pages and AI engines read them from there.` : `Failed: ${r.error}` }));
    if (r.ok) reloadEntity();
  }

  const recs = RECS.filter((r) => !dismissed.includes(r.id));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Scout</h1>
          <p className="lede">How often Velvet Fern beats nearby salons on Google and in AI answers, and what to do next.</p>
        </div>
        <div className="seg" role="tablist">
          {(["overview", "google", "ai"] as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
              {t === "overview" ? "Overview" : t === "google" ? "Google search" : "AI answers"}
            </button>
          ))}
        </div>
      </header>

      {tab === "overview" && (
        <>
          <section className="card scout-sum">
            <div className="card-head"><span className="pill t-ok">AI summary</span><span className="small muted">{PERIOD}</span><Hint id="scout.summary" /></div>
            <p className="sum-lead">This month Scout ran <b>{GOOGLE.searches} Google searches</b> and <b>{AI.searches.toLocaleString()} AI searches</b> for 4 keywords and found 4 salons you compete with. You beat them <b>{WIN.overall.now}%</b> of the time, down {Math.abs(WIN.overall.delta)} points. Google is improving; AI answers are slipping, mostly in ChatGPT.</p>
          </section>

          <div className="grid3">
            <WinCard title="Overall win rate" hint="scout.overall" d={WIN.overall} text={<>You outrank competitors in {WIN.overall.now}% of searches where you both appear.</>} />
            <WinCard title="Google win rate" hint="scout.googlewin" d={WIN.google} text={<>In Google results, you outrank competitors {WIN.google.now}% of the time.</>} />
            <WinCard title="AI win rate" hint="scout.aiwin" d={WIN.ai} text={<>Across 5 AI models, you outrank competitors {WIN.ai.now}% of the time.</>} />
          </div>

          <section className="card">
            <div className="card-head"><h2>Who you're up against</h2><Hint id="scout.h2h" /></div>
            <p className="small muted">Head-to-head record where you and each salon both appear. Sorted by who beats you most.</p>
            <table className="h2h">
              <thead><tr><th>#</th><th>Competitor</th><th>Wins</th><th>Losses</th><th>Ties</th><th>Your win rate</th><th></th></tr></thead>
              <tbody>
                {[...H2H].sort((a, b) => a.w / (a.w + a.l + a.t) - b.w / (b.w + b.l + b.t)).map((c, i) => {
                  const rate = Math.round((c.w / (c.w + c.l + c.t)) * 100);
                  return (
                    <tr key={c.name}>
                      <td>{i + 1}</td>
                      <td><b>{c.name}</b></td>
                      <td>{c.w}</td><td>{c.l}</td><td>{c.t}</td>
                      <td><span className="h2h-bar"><span style={{ width: `${rate}%` }} /></span> {rate}%</td>
                      <td><span className={`pill ${rate >= 50 ? "t-ok" : "t-err"}`}>{rate >= 50 ? "Winning" : "Losing"}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="card accent">
            <div className="card-head"><h2>Do these next</h2><Hint id="scout.recs" /></div>
            <p className="small muted">Each fix is ready to go. Quick wins take a minute; high-impact ones move your win rate most.</p>
            {(["Quick wins", "High impact"] as const).map((g) => {
              const list = recs.filter((r) => r.group === g);
              if (!list.length) return null;
              return (
                <div key={g} className="rec-group">
                  <h3 className="rec-h">{g} <span className="pill">{list.length}</span></h3>
                  <div className="recs">
                    {list.map((r) => (
                      <article key={r.id} className="rec">
                        <b>{r.title}</b>
                        <p className="small">{r.why}</p>
                        {r.fix.kind === "go" ? (
                          <div className="rec-actions">
                            <button className="btn btn-text btn-sm" onClick={() => setDismissed((d) => [...d, r.id])}>Dismiss</button>
                            <button className="btn btn-sm" onClick={() => go(r.fix.kind === "go" ? r.fix.to : "")}>{r.fix.label}</button>
                          </div>
                        ) : confirmFaq ? (
                          <div className="confirm">
                            <p className="small">This adds these FAQs to the salon's Knowledge Graph profile{existingFaqs.length ? `, keeping its ${existingFaqs.length} existing ones` : ""}:</p>
                            <ul className="small">{FAQS.map((f) => <li key={f.question}>{f.question}</li>)}</ul>
                            <button className="btn btn-secondary btn-sm" onClick={() => setConfirmFaq(false)}>Cancel</button>{" "}
                            <button className="btn btn-sm" disabled={busy} onClick={applyFaq}>{busy ? "Saving…" : "Save to Knowledge Graph"}</button>
                          </div>
                        ) : (
                          <div className="rec-actions">
                            <button className="btn btn-text btn-sm" onClick={() => setDismissed((d) => [...d, r.id])}>Dismiss</button>
                            <button className="btn btn-sm" onClick={() => setConfirmFaq(true)}>{r.fix.label}</button>
                          </div>
                        )}
                        {done[r.id] && <p className="small ok-text">{done[r.id]}</p>}
                      </article>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        </>
      )}

      {tab === "google" && (
        <>
          <section className="card scout-sum">
            <div className="card-head"><span className="small muted">{PERIOD}</span><Hint id="scout.googlesum" /></div>
            <p className="sum-lead">Scout searched Google for <b>4 keywords</b> from around the salon, <b>{GOOGLE.searches} searches</b> in all.</p>
          </section>

          <div className="grid2">
            <WinCard title="Google win rate" hint="scout.googlewin" d={WIN.google} text={<>You ranked above competitors in {WIN.google.now}% of Google searches.</>} />
            <section className="card">
              <div className="card-head"><h3>Where you rank</h3><Hint id="scout.rankdist" /></div>
              <Dist rows={GOOGLE.dist} label="Google rank distribution across keywords" />
              <p className="small muted">Your rank on each tracked keyword. Only 1 of 4 puts you in Google's top 3.</p>
            </section>
          </div>

          <section className="card">
            <div className="card-head"><h2>By keyword</h2><Hint id="scout.keywords" /></div>
            <div className="kw-cards">
              {KEYWORDS.map((k, i) => {
                const top = [...COMPETITORS].filter((c) => !c.you).sort((a, b) => a.rank[i] - b.rank[i])[0];
                return (
                  <button key={k} className={`kw-card ${kw === i ? "on" : ""}`} onClick={() => setKw(i)}>
                    <span className="kw-name">{k}</span>
                    <span className="kw-stats">
                      <span><span className="small muted">Win rate</span><b>{GOOGLE.byKeyword[i].win}%</b><Delta n={GOOGLE.byKeyword[i].delta} /></span>
                      <span><span className="small muted">Your rank</span><b>#{you.rank[i]}</b></span>
                    </span>
                    <span className="small muted">Top competitor · {top.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2>Google results · “{KEYWORDS[kw]}”</h2><Hint id="scout.serp" /></div>
            <div className="grid2 tight">
              <div className="pack">
                <div className="pack-head small muted">Google local results · tracked salons</div>
                {sorted.filter((c, i) => i < 3 || c.you).map((c) => (
                  <div key={c.name} className={`pack-row ${c.you ? "you" : ""} ${c.rank[kw] > 3 ? "out" : ""}`}>
                    <span className="pack-pin">{c.rank[kw]}</span>
                    <span className="pack-name">{c.name}<span className="small muted">{c.rating}★ ({c.reviews}){c.rank[kw] <= 3 ? " · in the 3-pack" : c.you ? " · not in the 3-pack" : ""}</span></span>
                  </div>
                ))}
              </div>
              <table className="sig">
                <thead><tr><th>What Google weighs</th><th>You</th><th>#1{leader.you ? " (you)" : ` · ${leader.name}`}</th></tr></thead>
                <tbody>
                  {SIGNALS.map((g) => {
                    const behind = g.better === "high" ? g.v(you) < g.v(leader) : g.v(you) > g.v(leader);
                    return (
                      <tr key={g.label}>
                        <td>{g.label}</td>
                        <td className={behind ? "err-text" : ""}>{g.fmt(g.v(you))}</td>
                        <td>{g.fmt(g.v(leader))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="small muted">Red means the #1 salon is ahead of you on that signal. Each one has a fix in <a href="#" onClick={(e) => { e.preventDefault(); setTab("overview"); }}>Do these next</a>.</p>
          </section>
        </>
      )}

      {tab === "ai" && (
        <>
          <section className="card scout-sum">
            <div className="card-head"><span className="small muted">{PERIOD}</span><Hint id="scout.aisum" /></div>
            <p className="sum-lead">Scout asked <b>{AI.models} AI models</b> <b>{AI.questions} questions</b> a local client might ask, <b>{AI.searches.toLocaleString()} AI searches</b> in all.</p>
          </section>

          <div className="grid2">
            <WinCard title="AI win rate" hint="scout.aiwin" d={WIN.ai} text={<>You were ranked above competitors in {WIN.ai.now}% of AI answers.</>} />
            <section className="card">
              <div className="card-head"><h3>Where AI ranks you</h3><Hint id="scout.airank" /></div>
              <Dist rows={AI.dist} label="AI rank distribution across questions" />
              <p className="small muted">Your position in the answer to each of the 6 questions. You're top 3 when named, but 2 answers leave you out.</p>
            </section>
          </div>

          <div className="grid2">
            <section className="card">
              <div className="card-head"><h3>How AI describes you</h3><Hint id="scout.sentiment" /></div>
              <div className="sent">
                {(["positive", "neutral", "negative"] as const).map((s) => (
                  <div key={s} className={`sent-row ${s}`}>
                    <span className="sent-label">{s[0].toUpperCase() + s.slice(1)}</span>
                    <span className="sent-bar"><span style={{ width: `${(AI.sentiment[s] / mentions) * 100}%` }} /></span>
                    <span><b>{Math.round((AI.sentiment[s] / mentions) * 100)}%</b> <span className="small muted">{AI.sentiment[s]} mentions</span></span>
                  </div>
                ))}
              </div>
              <p className="small muted">Mostly praised for color work and a calm studio. The negative mentions are about weekend wait times.</p>
            </section>
            <section className="card">
              <div className="card-head"><h3>Where AI gets its facts</h3><Hint id="scout.citations" /></div>
              {AI.citations.map((c) => (
                <div key={c.label} className="cite-row">
                  <span>{c.label}{c.owned && <span className="pill t-ok">You control</span>}</span>
                  <span className="sent-bar"><span style={{ width: `${(c.n / citeTotal) * 100}%` }} /></span>
                  <span><b>{Math.round((c.n / citeTotal) * 100)}%</b></span>
                </div>
              ))}
              <p className="small muted">Over half of what AI cites comes from your listings and website, which Yext keeps up to date.</p>
            </section>
          </div>

          <section className="card">
            <div className="card-head"><h2>By AI model</h2><Hint id="scout.models" /></div>
            <div className="model-cards">
              {AI.byModel.map((m) => (
                <div key={m.id} className="model-card">
                  <b>{m.name}</b>
                  <span className="model-n">{m.win}%<Delta n={m.delta} /></span>
                  <span className="small muted">win rate</span>
                  <span className="small">{m.citations} citations · {m.sentiment}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2>What clients ask AI</h2><Hint id="scout.prompts" /></div>
            <table className="h2h">
              <thead><tr><th>Question (tracked keyword)</th><th>You</th><th>Named first</th></tr></thead>
              <tbody>
                {AI.prompts.map((p) => (
                  <tr key={p.q}>
                    <td>{p.q}</td>
                    <td>{p.you ? <span className={`pill ${p.you === 1 ? "t-ok" : "t-warn"}`}>#{p.you}</span> : <span className="pill t-err">Not named</span>}</td>
                    <td className={p.first === you.name ? "ok-text" : ""}>{p.first}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="small muted">You're not named for nails or spa questions. Adding FAQs and a spa services page are the fixes for this.</p>
          </section>
        </>
      )}

      <HowTo
        title="Recreate Scout with real data"
        notes={<>Scout needs a configuration first (the business, competitors and keywords). After that, every number on this page comes from the Analytics API or the MCP analytics tools; each card's API note says which. Every MCP query here has been validated against the account's metric views. Ranks are bucketed and percentages worked out in the page. The fixes write through the normal Knowledge Graph, Reviews, Social and Pages APIs.</>}
        rest={[
          { label: "Win rates (Overview)", method: "POST", path: "/analytics/reports", note: "For a trend line, run once per period with startDate / endDate.", body: { metrics: ["SCOUT_OVERALL_HEAD_TO_HEAD_WIN_RATE", "SCOUT_SERP_WIN_RATE", "SCOUT_AI_WIN_RATE"], filters: { startDate: "2026-11-16", endDate: "2026-12-15", entityIds: ["AndyBK"] } } },
          { label: "Head-to-head record", method: "POST", path: "/analytics/reports", body: { metrics: ["SCOUT_OVERALL_HEAD_TO_HEAD_WIN_COUNT", "SCOUT_OVERALL_HEAD_TO_HEAD_LOST_COUNT", "SCOUT_OVERALL_HEAD_TO_HEAD_TIE_COUNT"], filters: { startDate: "2026-11-16", endDate: "2026-12-15", entityIds: ["AndyBK"] } } },
          { label: "Google rank and signals by keyword", method: "POST", path: "/analytics/reports", body: { metrics: ["SCOUT_GOOGLE_RANK", "SCOUT_RATING", "SCOUT_REVIEW_COUNT", "SCOUT_NEW_REVIEWS_PER_MONTH"], filters: { startDate: "2026-11-16", endDate: "2026-12-15", keyword: ["hair salon near me"] } } },
          { label: "AI rank and head-to-head", method: "POST", path: "/analytics/reports", body: { metrics: ["SCOUT_AI_RANK_SCORE", "SCOUT_AI_HEAD_TO_HEAD_WIN_RATE"], filters: { startDate: "2026-11-16", endDate: "2026-12-15", entityIds: ["AndyBK"] } } },
          { label: "What this account can report on", method: "GET", path: "/analytics/catalog", note: "Lists the metrics and dimensions the account can query. AI sentiment, citations and search counts aren't in the Scout Data Dictionary for this API; use the MCP queries for those." },
          { label: "Large reports: check status", method: "GET", path: "/analytics/standardreports/{reportId}", note: "Add async=true to the report call, then poll this." },
          { label: "Fix: add FAQs", method: "PUT", path: "/entities/AndyBK", body: { frequentlyAskedQuestions: [{ question: "Do you sell spa gift cards?", answer: "Yes…" }] } },
        ]}
        mcp={[
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutSerpWinRate", "scoutAiWinRate"], dimension_ids: ["week"], date_range: { period: "WEEKS", period_count: 6 } } }, note: "Metric view scoutMarketPerformance: Google and AI win rates by week." },
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutOverallHeadToHeadWinCountByLocation", "scoutOverallHeadToHeadLostCountByLocation", "scoutOverallHeadToHeadTieCountByLocation", "scoutOverallHeadToHeadWinRateByLocation"], dimension_ids: ["brandName"] } }, note: "Metric view scoutHeadToHeadByLocation: the competitor table." },
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutGoogleRank", "scoutRating", "scoutReviewCount", "scoutNewReviewsPerMonth", "scoutAvgReviewResponseDaysLast12Months", "scoutMostRecentPostAgeDays", "scoutListingsAccuracy"], dimension_ids: ["keyword", "businessName"] } }, note: "Metric view scoutSearchResults: Google results and signals." },
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutAiAnswerRankWithUnranked"], dimension_ids: ["keyword"], where: "isMe = TRUE" } }, note: "Metric view aiVisibility: your AI position per question." },
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutUniqueAiSearches", "scoutPositiveMentionCount", "scoutNeutralMentionCount", "scoutNegativeMentionCount"], dimension_ids: ["source"] } }, note: "Metric view aiAnswers: AI searches and sentiment by model." },
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutAiCitationCount"], dimension_ids: ["citationClassification", "isMyBrand"] } }, note: "Metric view aiCitations: where AI gets its facts." },
          { tool: "analytics__ListMetricViews", args: { account_id: 4945323 }, note: "All Scout views and their metrics." },
          { tool: "actions__ListPendingActions", args: { parent: "accounts/4945323" }, note: "Scout's recommended fixes, ready to approve (the Do these next list)." },
        ]}
        prompt="Using the Yext analytics tools, summarise Velvet Fern Salon & Spa's Scout results for the last month in three sentences for the salon owner: overall, Google and AI win rates and their change, the competitor beating us most, and the one fix to do first."
      />
    </div>
  );
}
