import * as React from "react";
import { Banner, Source, Stars, Stat, useAsync, fmtDate } from "./ui";
import { useDemo } from "./context";
import { loadAllListings } from "./Listings";
import { loadReviews, hasOwnerReply } from "./Reviews";
import { PostRow, loadPosts } from "./Social";

const PROFILE_FIELDS = ["name", "description", "mainPhone", "hours", "websiteUrl", "photoGallery", "logo", "categories", "paymentOptions", "frequentlyAskedQuestions", "services", "instagramHandle", "facebookPageUrl", "menuUrl", "orderUrl", "reservationUrl"];

const ASKS = [
  { n: 1, title: "Listings", text: "Update hours or add a holiday closure, and watch it go out", to: "listings", state: "Live write to the Knowledge Graph · publisher sync shown, not pushed" },
  { n: 2, title: "Reviews end to end", text: "Review comes in → reply drafted → approved → posted", to: "reviews", state: "Live" },
  { n: 3, title: "Review requests", text: "How Review Generation sends an ask after a visit", to: "requests", state: "Live · upload + agent + approval" },
  { n: 4, title: "Scout", text: "Competitor rankings, AI visibility, recommendation → fix", to: "scout", state: "Sample data · fixes are live" },
  { n: 5, title: "Pages", text: "How far Pages goes with Scout, and what we'd build", to: "pages", state: "Live preview from the Knowledge Graph" },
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
          <p className="lede">Manage your listings, reviews and social for {entity?.name || "Andy's Bakery"}. Every number here comes live from Yext.</p>
          <div className="meta-row small muted">
            <span>Account <b>{config?.accountId ?? "…"}</b></span>
            <span>Entity <b>{config?.entityId ?? "…"}</b></span>
            <span>Profile updated <b>{fmtDate(entity?.meta?.timestamp) || "…"}</b></span>
          </div>
        </div>
        <button className="btn" onClick={() => go("posts")}><span className="material-icons">add</span> Create Post</button>
      </header>

      {config && !config.hasKey && <Banner tone="err">The site has no <code>YEXT_API_KEY</code>. Add it in Site Settings → Environment Variables and redeploy; see the README.</Banner>}
      {entityError && <Banner tone="err">Couldn't load the entity: {entityError}</Banner>}

      <div className="stats big">
        <Stat label="Average rating" value={reviews.loading ? "…" : avg.toFixed(1)} sub={<><Stars n={avg} /> {rv.length} reviews</>} />
        <Stat label="Reviews awaiting reply" value={reviews.loading ? "…" : awaiting} sub={<button className="link" onClick={() => go("reviews")}>Open inbox</button>} />
        <Stat label="Listings live" value={listings.loading ? "…" : `${live}/${ls.length}`} sub={entity?.closed ? "entity marked closed (test)" : "publishers syncing"} />
        <Stat label="Profile completeness" value={entity ? `${Math.round((filled / PROFILE_FIELDS.length) * 100)}%` : "…"} sub={`${filled} of ${PROFILE_FIELDS.length} key fields`} />
        <Stat label="Next holiday hours" value={nextHol ? new Date(nextHol.date + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "None set"} sub={nextHol ? (nextHol.isClosed ? "closed" : "short hours") : <button className="link" onClick={() => go("listings")}>Add one</button>} />
        <Stat label="Social posts" value={posts.loading ? "…" : (posts.value || []).length} sub={<button className="link" onClick={() => go("posts")}>Compose</button>} />
        <Stat kind="sample" label="AI visibility (Scout)" value="30%" sub="sample · leader 66%" />
      </div>

      <section className="card">
        <div className="card-head"><h2>Demo walkthrough</h2><Source kind="mixed" /></div>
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
          <div className="card-head"><h2>Latest reviews</h2></div>
          <ul className="list">
            {rv.slice(0, 4).map((r) => (
              <li key={r.id}><Stars n={r.rating} /> <b>{r.authorName}</b> <span className="muted small">{fmtDate(r.publisherDate)}</span><p className="small">{r.content}</p></li>
            ))}
            {!reviews.loading && !rv.length && <li className="muted">No reviews yet.</li>}
          </ul>
        </section>
        <section className="card">
          <div className="card-head"><h2>Recent posts</h2><button className="btn btn-text btn-sm" onClick={() => go("posts")}>View all</button></div>
          <ul className="list">
            {(posts.value || []).slice(0, 3).map((p: any) => <PostRow key={p.id || p.postId} p={p} />)}
            {!posts.loading && !(posts.value || []).length && <li className="muted">No posts yet.</li>}
          </ul>
        </section>
      </div>
      <div className="grid1">
        <section className="card">
          <div className="card-head"><h2>How this portal talks to Yext</h2></div>
          <ol className="arch small">
            <li><b>Browser</b> (this page, a PagesJS static template) calls <code>/api/yext</code> with an operation name, never a key.</li>
            <li><b>Pages serverless function</b> maps the operation to one allowlisted Management API call, adds the key from a private environment variable, and returns the result with a trace.</li>
            <li><b>Yext Management API</b> does the work: Knowledge Graph, Listings, Reviews, Review Generation, Social.</li>
            <li><b>Yext MCP</b> gives an agent the same account for reads, analysis and Action Center approvals. Each section shows the matching tool calls.</li>
          </ol>
          <p className="muted small">Open <b>API calls</b> (top right) at any time to see each real request, its status and latency.</p>
        </section>
      </div>
    </div>
  );
}
