import * as React from "react";
import { yext, resp } from "./api";
import { Banner, HowTo, Source, Stat, useAsync, fmtDate, Hint } from "./ui";
import { useDemo } from "./context";
import { loadReviews } from "./Reviews";
import { logoFor } from "./logos";

export const PUBLISHERS = [
  { id: "FIRSTPARTY", name: "First Party" },
  { id: "GOOGLEMYBUSINESS", name: "Google" },
  { id: "FACEBOOK", name: "Facebook" },
  { id: "INSTAGRAM", name: "Instagram" },
  { id: "TIKTOK", name: "TikTok" },
  { id: "LINKEDIN", name: "LinkedIn" },
];
const pubName = (id: string) => PUBLISHERS.find((p) => p.id === id)?.name || id;

export type Post = { postId: string; publisher: string; text: string; photoUrls: string[]; status: string; date: string };

const STATUS: Record<string, [string, string]> = {
  POST_SUCCEEDED: ["Published", "ok"],
  POST_SCHEDULED: ["Scheduled", "warn"],
  POST_FAILED: ["Failed", "err"],
  POST_PROCESSING: ["Processing", "muted"],
  POST_AWAITING_APPROVAL: ["Awaiting approval", "warn"],
};

export async function loadPosts(): Promise<Post[]> {
  const r = await yext("posts.list");
  if (!r.ok) throw new Error(r.error || "Posts call failed");
  return ((resp(r)?.posts || []) as any[]).map((p) => ({
    postId: String(p.postId ?? p.id ?? ""),
    publisher: p.publishers?.[0] || p.publisher || "FIRSTPARTY",
    text: p.text || "",
    photoUrls: (p.photoUrls || []).filter((u: string) => String(u).startsWith("https://")),
    status: p.entityPosts?.[0]?.status?.status || p.status || "POST_SUCCEEDED",
    date: p.postDate || p.createdDate || "",
  }));
}

export function PostRow({ p }: { p: Post }) {
  const [label, tone] = STATUS[p.status] || [String(p.status || "").replace(/^POST_/, "").toLowerCase(), "muted"];
  return (
    <li className="post">
      <span className="pub-logo" dangerouslySetInnerHTML={{ __html: logoFor(p.publisher) }} />
      <div className="post-body">
        <div className="post-meta small">
          <b>{pubName(p.publisher)}</b> · <span className="muted">{fmtDate(p.date)}</span> · <span className={`chip t-${tone}`}><span className="dot" />{label}</span>
        </div>
        <p className="post-text">{p.text}</p>
      </div>
      {p.photoUrls[0] && <img className="post-thumb" src={p.photoUrls[0]} alt="" loading="lazy" />}
    </li>
  );
}

const IDEAS = [
  { label: "Holiday hours", prompt: "Let clients know our holiday hours and that we're closed on Christmas Day. Encourage booking holiday blowouts early." },
  { label: "New service", prompt: "Announce our new scalp-care facial, a 45-minute treatment available Thursday to Saturday." },
  { label: "Booking push", prompt: "Saturday color appointments are filling up for January. Invite people to book online." },
];

function pickText(r: any): string {
  const b = resp<any>(r) || {};
  return b.text || b.content || b.generatedText || b.postText || b.posts?.[0]?.text || b.results?.[0]?.text || b.generatedPosts?.[0]?.text || "";
}

export default function Social() {
  const { entity } = useDemo();
  const posts = useAsync(loadPosts, []);
  const elig = useAsync(async () => {
    const r = await yext("social.eligibility");
    return r.ok ? ((resp(r)?.entities || []) as any[]) : [];
  }, []);
  const best = useAsync(async () => (await loadReviews()).filter((r) => r.rating >= 5 && r.content).slice(0, 3), []);

  const [filter, setFilter] = React.useState("ALL");
  const [composing, setComposing] = React.useState(false);
  const [prompt, setPrompt] = React.useState(IDEAS[0].prompt);
  const [tone, setTone] = React.useState("friendly");
  const [text, setText] = React.useState("");
  const [publisher, setPublisher] = React.useState("FIRSTPARTY");
  const [photo, setPhoto] = React.useState("");
  const [when, setWhen] = React.useState("");
  const [stage, setStage] = React.useState<"compose" | "pending" | "posted">("compose");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<{ tone: "ok" | "err" | "info"; text: string } | null>(null);

  const gallery = ((entity?.photoGallery || []) as any[]).map((g) => String(g?.image?.url || "")).filter((u) => u.startsWith("https://"));
  const list = posts.value || [];
  const shown = filter === "ALL" ? list : list.filter((p) => p.publisher === filter);
  const eligible = (id: string) => id === "FIRSTPARTY" || (elig.value || []).some((e) => e.publisher === id && /ELIGIBLE|CONNECTED|ACTIVE/.test(String(e.status)));

  async function generate() {
    setBusy("gen");
    setMsg(null);
    const r = await yext("posts.generate", { textPrompt: prompt, publishers: [publisher], tone, postType: "announcement" });
    setBusy(null);
    const t = r.ok ? pickText(r) : "";
    if (t) setText(t);
    else {
      setText(`${prompt.replace(/\.$/, "")}. See you soon at ${entity?.name || "Velvet Fern Salon & Spa"}!`);
      setMsg({ tone: "info", text: r.ok ? "Yext returned no text, so this is a template draft." : `Yext AI unavailable (${r.error}), so this is a template draft.` });
    }
    setStage("compose");
  }

  async function publish() {
    setBusy("post");
    const r = await yext("posts.create", {
      publisher,
      text,
      clickthroughUrl: entity?.websiteUrl?.url,
      photoUrls: photo ? [photo] : undefined,
      topicType: publisher === "GOOGLEMYBUSINESS" ? "STANDARD" : undefined,
      postDate: when ? new Date(when).toISOString() : undefined,
    });
    setBusy(null);
    if (r.ok) {
      setStage("posted");
      setMsg({ tone: "ok", text: when ? `Scheduled for ${new Date(when).toLocaleString()}.` : `Published to ${pubName(publisher)}.` });
      posts.reload();
    } else setMsg({ tone: "err", text: `${r.error}${eligible(publisher) ? "" : ` · ${pubName(publisher)} isn't connected for this location, so Yext rejects posts to it.`}` });
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Posts</h1>
          <p className="lede">{posts.loading ? "Loading posts…" : `${list.length} posts for ${entity?.name || "Velvet Fern Salon & Spa"}`}. Draft with Yext AI, approve, then publish or schedule.</p>
        </div>
        <button className="btn" onClick={() => { setComposing(true); setStage("compose"); }}><span className="material-icons">add</span> Create Post</button>
      </header>

      {composing && (
        <div className="grid2">
          <section className="card">
            <div className="card-head"><h2>New post</h2><Hint id="post.compose" /><span className={`chip t-${stage === "posted" ? "ok" : stage === "pending" ? "warn" : "muted"}`}><span className="dot" />{stage === "compose" ? "Draft" : stage === "pending" ? "Awaiting approval" : "Posted"}</span></div>
            <div className="pills">
              {PUBLISHERS.map((p) => (
                <button key={p.id} className={`pill-btn ${publisher === p.id ? "on" : ""}`} onClick={() => setPublisher(p.id)} aria-pressed={publisher === p.id}>
                  <span className="pub-logo sm" dangerouslySetInnerHTML={{ __html: logoFor(p.id) }} />{p.name}
                </button>
              ))}
            </div>
            <div className="chips">
              {IDEAS.map((i) => <button key={i.label} className="chip-btn" onClick={() => setPrompt(i.prompt)}>{i.label}</button>)}
              {(best.value || []).map((r) => (
                <button key={r.id} className="chip-btn" onClick={() => setPrompt(`Share this 5-star review from ${r.authorName?.split(" ")[0] || "a customer"}: "${r.content}". Thank them and invite others to visit.`)}>
                  5★ from {r.authorName?.split(" ")[0]}
                </button>
              ))}
            </div>
            <div className="form">
              <label className="full">What's the post about?<textarea id="post-prompt" rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} /></label>
              <label>Tone
                <select id="post-tone" value={tone} onChange={(e) => setTone(e.target.value)}>
                  {["friendly", "professional", "playful", "luxurious"].map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label>Schedule (optional)<input id="post-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></label>
            </div>
            <button className="btn btn-secondary" disabled={busy === "gen"} onClick={generate}><span className="material-icons">auto_awesome</span> {busy === "gen" ? "Writing…" : "Write it with Yext AI"}</button>
            <label className="full top">Post text<textarea id="post-text" rows={5} value={text} onChange={(e) => { setText(e.target.value); setStage("compose"); }} /></label>
            {gallery.length > 0 && (
              <div className="photo-pick">
                <span className="small muted">Photo from the Knowledge Graph</span>
                <div>
                  <button className={`thumb-btn ${photo === "" ? "on" : ""}`} onClick={() => setPhoto("")}>None</button>
                  {gallery.map((u) => <button key={u} className={`thumb-btn ${photo === u ? "on" : ""}`} onClick={() => setPhoto(u)}><img src={u} alt="" /></button>)}
                </div>
              </div>
            )}
            <div className="row">
              {stage === "compose" && <button className="btn" disabled={!text} onClick={() => setStage("pending")}>Submit for approval</button>}
              {stage === "pending" && (
                <>
                  <button className="btn btn-secondary" onClick={() => setStage("compose")}>Send back</button>
                  <button className="btn" disabled={busy === "post"} onClick={publish}>{busy === "post" ? "Publishing…" : "Approve & publish"}</button>
                </>
              )}
              {stage === "posted" && <button className="btn btn-secondary" onClick={() => { setText(""); setStage("compose"); }}>New post</button>}
              <button className="btn btn-text" onClick={() => setComposing(false)}>Close</button>
            </div>
            {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
          </section>

          <section className="card">
            <div className="card-head"><h2>Preview</h2><Hint id="post.preview" /></div>
            <div className="gbp">
              <div className="gbp-head">
                <span className="pub-logo" dangerouslySetInnerHTML={{ __html: logoFor(publisher) }} />
                <div><b>{entity?.name || "Velvet Fern Salon & Spa"}</b><div className="muted small">{pubName(publisher)} · {when ? new Date(when).toLocaleDateString() : "now"}</div></div>
              </div>
              {photo && <img className="gbp-photo" src={photo} alt="" />}
              <p>{text || <span className="muted">Your post appears here.</span>}</p>
              {entity?.websiteUrl?.url && <span className="gbp-cta">Learn more</span>}
            </div>
            {!eligible(publisher) && !elig.loading && <Banner tone="warn">{pubName(publisher)} isn't connected for this location, so publishing there will be rejected. First Party always works.</Banner>}
          </section>
        </div>
      )}

      <div className="stats">
        <Stat hint="post.stats" label="Total posts" value={posts.loading ? "…" : list.length} />
        <Stat hint="post.stats" label="Published" value={posts.loading ? "…" : list.filter((p) => p.status === "POST_SUCCEEDED").length} />
        <Stat hint="post.stats" label="Scheduled" value={posts.loading ? "…" : list.filter((p) => p.status === "POST_SCHEDULED").length} />
        <Stat hint="post.stats" label="Failed" value={posts.loading ? "…" : list.filter((p) => p.status === "POST_FAILED").length} />
      </div>

      <section className="card flush">
        <div className="pills pad">
          <Hint id="post.list" />
          <button className={`pill-btn ${filter === "ALL" ? "on dark" : ""}`} onClick={() => setFilter("ALL")}>All posts</button>
          {PUBLISHERS.map((p) => (
            <button key={p.id} className={`pill-btn ${filter === p.id ? "on dark" : ""}`} onClick={() => setFilter(p.id)}>
              <span className="pub-logo sm" dangerouslySetInnerHTML={{ __html: logoFor(p.id) }} />{p.name}
            </button>
          ))}
        </div>
        {posts.error && <div className="pad"><Banner tone="err">{posts.error}</Banner></div>}
        <ul className="posts">
          {shown.map((p) => <PostRow key={p.postId} p={p} />)}
          {!posts.loading && !shown.length && <li className="muted pad">No posts {filter === "ALL" ? "yet" : `on ${pubName(filter)}`}.</li>}
        </ul>
      </section>

      <HowTo
        notes={<>The approval step here is the portal's own. In Yext, Autopilot can propose posts (Action Center <code>SOCIAL__AUTOPILOT_CREATE_POST</code>, including posts made from a great review) for someone to approve before they go out.</>}
        rest={[
          { label: "Which networks this location can post to", method: "GET", path: "/social/eligibility?entityIds=AndyBK&publishers=GOOGLEMYBUSINESS,FACEBOOK,INSTAGRAM" },
          { label: "Write post text with Yext AI", method: "POST", path: "/posts/generatePostText", body: { textPrompt: "Holiday hours, closed Christmas Day", entityIds: ["AndyBK"], publishers: ["GOOGLEMYBUSINESS"], tone: "friendly" } },
          { label: "Publish or schedule", method: "POST", path: "/posts", body: { entityIds: ["AndyBK"], publisher: "GOOGLEMYBUSINESS", text: "…", photoUrls: ["https://a.mktgcdn.com/…"], clickthroughUrl: "https://www.velvetfernsalon.com", topicType: "STANDARD", postDate: "2026-12-20T09:00:00-05:00" } },
          { label: "List posts and their status", method: "GET", path: "/posts?entityIds=AndyBK" },
        ]}
        mcp={[
          { tool: "actions__ListPendingActions", args: { parent: "accounts/4945323", action_types: ["SOCIAL__AUTOPILOT_CREATE_POST", "SOCIAL__SOCIAL_COMMENT"] }, note: "Proposed posts and incoming comments waiting on a person." },
          { tool: "reviews__listReviews", args: { account_id: 4945323, min_rating: 5 }, note: "Source material for review-to-post content." },
          { tool: "analytics__QueryMetrics", args: { account_id: 4945323, query: { metric_ids: ["scoutMostRecentPostAgeDays", "socialEntityPostCount"] } }, note: "Days since the last Google post (Scout) and posts per network, to decide when to post." },
        ]}
        prompt="Look at our 5-star reviews from this month and propose three Google posts that feature them, in a friendly tone. Don't publish; give me the drafts."
      />
    </div>
  );
}
