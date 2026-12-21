import * as React from "react";
import { HowTo, Stars, Stat, useAsync, fmtDate, Hint } from "./ui";
import { useDemo } from "./context";
import { loadAllListings } from "./Listings";
import { loadReviews, hasOwnerReply } from "./Reviews";
import { PostRow, loadPosts } from "./Social";

const PROFILE_FIELDS = ["name", "description", "mainPhone", "hours", "websiteUrl", "photoGallery", "logo", "categories", "paymentOptions", "frequentlyAskedQuestions", "services", "instagramHandle", "facebookPageUrl", "menuUrl", "orderUrl", "reservationUrl"];

const ASKS = [
  { n: 1, title: "Business info and listings", text: "Update name, address, phone, website or hours, add a holiday closure, and watch it go out", to: "business", state: "Knowledge Graph update → Google, Apple, Yelp" },
  { n: 2, title: "Reviews end to end", text: "Review comes in → reply drafted → approved → posted", to: "reviews", state: "Inbox, AI draft, approval queue, workflow rules" },
  { n: 3, title: "Review requests", text: "Ask after a visit: Yext sends, or Meevo sends the review link", to: "requests", state: "Upload, agent, approve, send, track" },
  { n: 4, title: "Scout", text: "Win rates on Google and AI, competitors, recommendation → fix", to: "scout", state: "Win rates, competitors, one-click fixes" },
  { n: 5, title: "Pages + Scout", text: "Scout finds website gaps; Pages fixes them from the Knowledge Graph", to: "pages", state: "Signals, page fixes, availability, recommendation" },
];

export default function Home() {
  const { entity, entityError, config, go } = useDemo();
  const reviews = useAsync(loadReviews, []);
  const listings = useAsync(loadAllListings, []);
  const posts = useAsync(() => loadPosts().catch(() => []), []);

  const rv = reviews.value || [];
  const avg = rv.length ? rv.reduce((s, r) => s + r.rating, 0) / rv.length : 0;
  const awaiting = rv.filter((r) => !hasOwnerReply(r)).length;
  const ls = listings.value || [];
  const live = ls.filter((l) => l.status === "LIVE").length;
  const filled = entity ? PROFILE_FIELDS.filter((f) => {
    const v = entity[f];
    return v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length);
  }).length : 0;
  const today = new Date();
  const nextHol = (entity?.hours?.holidayHours || []).filter((h: any) => new Date(h.date + "T23:59:00") >= today).sort((a: any, b: any) => a.date.localeCompare(b.date))[0];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="lede">Manage your listings, reviews and social for {entity?.name || "Velvet Fern Salon & Spa"}.</p>
          <div className="meta-row small muted">
            <span>Account <b>{config?.accountId ?? "…"}</b></span>
            <span>Entity <b>{config?.entityId ?? "…"}</b></span>
            <span>Profile updated <b>{fmtDate(entity?.meta?.timestamp) || "…"}</b></span>
          </div>
        </div>
      </header>


      <div className="stats big">
        <Stat hint="home.rating" label="Average rating" value={reviews.loading ? "…" : avg.toFixed(1)} sub={<><Stars n={avg} /> {rv.length} reviews</>} />
        <Stat hint="home.awaiting" label="Reviews awaiting reply" value={reviews.loading ? "…" : awaiting} sub={<button className="link" onClick={() => go("reviews")}>Open inbox</button>} />
        <Stat hint="home.listings" label="Listings live" value={listings.loading ? "…" : `${live}/${ls.length}`} sub="publishers in sync" />
        <Stat hint="home.completeness" label="Profile completeness" value={entity ? `${Math.round((filled / PROFILE_FIELDS.length) * 100)}%` : "…"} sub={`${filled} of ${PROFILE_FIELDS.length} key fields`} />
        <Stat hint="home.holiday" label="Next holiday hours" value={nextHol ? new Date(nextHol.date + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "None set"} sub={nextHol ? (nextHol.isClosed ? "closed" : "short hours") : <button className="link" onClick={() => go("business")}>Add one</button>} />
        <Stat hint="home.posts" label="Social posts" value={posts.loading ? "…" : (posts.value || []).length} sub={<button className="link" onClick={() => go("posts")}>Compose</button>} />
        <Stat hint="home.scout" label="AI win rate (Scout)" value="42%" sub="you outrank competitors in 42% of AI answers" />
      </div>

      <section className="card">
        <div className="card-head"><h2>Demo walkthrough</h2><Hint id="home.walkthrough" /></div>
        <ol className="asks">
          {ASKS.map((a) => (
            <li key={a.n}>
              <button onClick={() => go(a.to)}>
                <span className="ask-n">{a.n}</span>
                <span className="ask-body"><b>{a.title}</b><span>{a.text}</span><span className="muted small">{a.state}</span></span>
                <span className="ask-go" aria-hidden>→</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid2">
        <section className="card">
          <div className="card-head"><h2>Latest reviews</h2><Hint id="home.reviews" /></div>
          <ul className="list">
            {rv.slice(0, 4).map((r) => (
              <li key={r.id}><Stars n={r.rating} /> <b>{r.authorName}</b> <span className="muted small">{fmtDate(r.publisherDate)}</span><p className="small">{r.content}</p></li>
            ))}
            {!reviews.loading && !rv.length && <li className="muted">No reviews yet.</li>}
          </ul>
        </section>
        <section className="card">
          <div className="card-head"><h2>Recent posts</h2><Hint id="home.recentPosts" /><button className="btn btn-text btn-sm" onClick={() => go("posts")}>View all</button></div>
          <ul className="list">
            {(posts.value || []).slice(0, 3).map((p: any) => <PostRow key={p.id || p.postId} p={p} />)}
            {!posts.loading && !(posts.value || []).length && <li className="muted">No posts yet.</li>}
          </ul>
        </section>
      </div>
      <div className="grid1">
        <section className="card">
          <div className="card-head"><h2>How this portal talks to Yext</h2><Hint id="home.arch" /></div>
          <ol className="arch small">
            <li><b>Browser</b> (this page, a PagesJS static template) calls <code>/api/yext</code> with an operation name, never a key.</li>
            <li><b>Pages serverless function</b> maps the operation to one allowlisted Management API call, adds the key from a private environment variable, and returns the result with a trace.</li>
            <li><b>Yext Management API</b> does the work: Knowledge Graph, Listings, Reviews, Review Generation, Social.</li>
            <li><b>Yext MCP</b> gives an agent the same account for reads, analysis and Action Center approvals. Each section shows the matching tool calls.</li>
          </ol>
          <p className="muted small">Open <b>API calls</b> (top right) at any time to see each real request, its status and latency.</p>
        </section>
      </div>
      <HowTo
        title="Build the Overview yourself"
        notes={<>Every number on this page comes from four reads, fanned out in parallel when the page loads. In production, cache them for a few minutes or refresh them from webhooks (Reviews, Listings and Entities webhooks) so the dashboard stays current without polling. Each card's <b>API</b> button shows the exact call behind it.</>}
        rest={[
          { label: "Profile: completeness and next holiday", method: "GET", path: "/entities/AndyBK" },
          { label: "Reviews: average rating and awaiting reply", method: "GET", path: "/reviews?limit=50", note: "Page with pageToken for more than 50. Awaiting reply = no BUSINESS_OWNER comment." },
          { label: "Listings: live out of total", method: "GET", path: "/listings/listings?locationIds=AndyBK&limit=100" },
          { label: "Posts: count and recent posts", method: "GET", path: "/posts?entityIds=AndyBK" },
          { label: "Review trend", method: "POST", path: "/analytics/reports", note: "Analytics API. GET /analytics/catalog lists what this account can query.", body: { metrics: ["AVERAGE_RATING", "NEW_REVIEWS", "RESPONSE_RATE"], dimensions: ["WEEKS"], filters: { startDate: "2026-11-01", endDate: "2026-12-20", entityIds: ["AndyBK"] } } },
          { label: "Scout AI win rate", method: "POST", path: "/analytics/reports", body: { metrics: ["SCOUT_AI_WIN_RATE"], dimensions: ["WEEKS"], filters: { startDate: "2026-11-01", endDate: "2026-12-20", entityIds: ["AndyBK"] } } },
        ]}
        mcp={[
          { tool: "entities__getEntity", args: { path: { entityId: "AndyBK", externalBusinessId: "5554655" } } },
          { tool: "reviews__listReviews", args: { account_id: 4945323, awaiting_response: true } },
          { tool: "listings__listListings", args: { path: { externalBusinessId: "5554655" }, query: { limit: 100 } } },
          { tool: "analytics__QueryMetrics", note: "Profile views, searches and actions for trend cards." },
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutAiWinRate", "averageRating", "listingsLive"], date_range: { period: "WEEKS", period_count: 8 } } }, note: "Scout, reviews and listings metrics in one query." },
          { tool: "actions__ListGroupedActions", args: { parent: "accounts/4945323" }, note: "Everything waiting for approval, for a to-do card." },
        ]}
        prompt="Give me a one-screen summary for Velvet Fern Salon & Spa: average rating, reviews waiting for a reply, how many listings are live, the next holiday hours, and anything in Action Center that needs approval."
      />
    </div>
  );
}
