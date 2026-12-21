import * as React from "react";
import { agent, yext, resp } from "./api";
import { Banner, HowTo, Source, Stars, Stat, useAsync, fmtDate, Hint } from "./ui";
import { useDemo } from "./context";
import { logoFor } from "./logos";

type Review = {
  id: number;
  rating: number;
  content?: string;
  authorName?: string;
  publisherId?: string;
  publisherDate?: number;
  reviewDate?: string;
  comments?: { id: number; content: string; authorRole?: string }[];
};
type Stage = "new" | "draft" | "pending" | "posting" | "posted" | "failed";
type Flow = { stage: Stage; draft: string; engine?: string; note?: string; approvedBy?: string };

const KEY = "demo.reviewFlow";
function loadFlows(): Record<string, Flow> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}
function saveFlows(f: Record<string, Flow>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(f));
  } catch {
    /* storage unavailable */
  }
}

export async function loadReviews(): Promise<Review[]> {
  const r = await yext("reviews.list");
  if (!r.ok) throw new Error(r.error || "Reviews call failed");
  return ((resp(r)?.reviews || []) as any[]).map((x) => ({
    ...x,
    id: Number(x.id ?? x.reviewId),
    publisherId: x.publisherId || x.publisher || "FIRSTPARTY",
    publisherDate: x.publisherDate ?? (x.reviewDate ? Date.parse(x.reviewDate) : undefined),
    comments: x.comments || (x.reviewResponse ? [{ id: 0, content: x.reviewResponse.content, authorRole: "BUSINESS_OWNER" }] : []),
  }));
}
export const hasOwnerReply = (r: Review) => (r.comments || []).some((c) => !c.authorRole || c.authorRole === "BUSINESS_OWNER");

const STAGE_LABEL: Record<Stage, string> = { new: "Needs reply", draft: "Draft", pending: "Awaiting approval", posting: "Posting…", posted: "Posted", failed: "Failed" };

export default function Reviews() {
  const { entity } = useDemo();
  const reviews = useAsync(loadReviews, []);
  const rules = useAsync(async () => {
    const r = await yext("rules.list");
    if (!r.ok) throw new Error(r.error || "Workflow rules call failed");
    const body = resp(r);
    return (body?.workflowRules || body?.rules || (Array.isArray(body) ? body : [])) as any[];
  }, []);
  const [flows, setFlows] = React.useState<Record<string, Flow>>({});
  const [autoPositive, setAutoPositive] = React.useState(true);
  const [approver, setApprover] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState("all");
  const [banner, setBanner] = React.useState<{ tone: "ok" | "err" | "info"; text: string } | null>(null);

  React.useEffect(() => setFlows(loadFlows()), []);
  const update = (id: number, patch: Partial<Flow>) =>
    setFlows((prev) => {
      const next = { ...prev, [id]: { ...(prev[id] || { stage: "new", draft: "" }), ...patch } as Flow };
      saveFlows(next);
      return next;
    });

  const list = reviews.value || [];
  const stageOf = (r: Review): Stage => (hasOwnerReply(r) ? "posted" : flows[r.id]?.stage || "new");
  const avg = list.length ? list.reduce((s, r) => s + (r.rating || 0), 0) / list.length : 0;
  const replied = list.filter(hasOwnerReply).length;

  async function draft(r: Review) {
    update(r.id, { stage: "draft", draft: "", note: "Drafting…" });
    const g = await yext("review.generateComment", { reviewId: r.id });
    let text = resp<any>(g)?.content as string | undefined;
    let engine = "Yext generateComment";
    if (!g.ok || !text) {
      const a = await agent<{ content: string }>("draft-reply", { rating: r.rating, authorName: r.authorName, content: r.content, businessName: entity?.name });
      text = a.content;
      engine = `agent: ${a.engine || "fallback"}`;
    }
    update(r.id, { stage: "draft", draft: text || "", engine, note: undefined });
    return text || "";
  }

  async function post(r: Review, text: string) {
    update(r.id, { stage: "posting" });
    const res = await yext("review.comment", { reviewId: r.id, content: text });
    if (res.ok) {
      update(r.id, { stage: "posted", note: res.status === 202 ? "Accepted, publishing asynchronously" : undefined });
      setBanner({ tone: "ok", text: `Reply posted to ${r.authorName || "reviewer"} (HTTP ${res.status}).` });
      setTimeout(reviews.reload, 1500);
    } else {
      update(r.id, { stage: "failed", note: res.error });
      setBanner({ tone: "err", text: res.error || "Posting failed" });
    }
  }

  async function runAutopilot() {
    setBusy("autopilot");
    let auto = 0;
    let queued = 0;
    for (const r of list) {
      if (stageOf(r) !== "new") continue;
      const text = await draft(r);
      if (autoPositive && r.rating >= 4 && text) {
        await post(r, text);
        auto++;
      } else {
        update(r.id, { stage: "pending" });
        queued++;
      }
    }
    setBusy(null);
    setBanner({ tone: "info", text: `Autopilot ran: ${auto} positive repl${auto === 1 ? "y" : "ies"} posted automatically, ${queued} sent for approval.` });
  }

  // ---- simulate a new review ----
  const [nr, setNr] = React.useState({ authorName: "Demo Guest", rating: 2, content: "Waited 25 minutes past my appointment time and my toner came out brassy." });
  async function createReview() {
    setBusy("create");
    const r = await yext("review.create", nr);
    setBusy(null);
    if (r.ok) {
      setBanner({ tone: "ok", text: "New first-party review created. It can take a minute to appear in the list." });
      setTimeout(reviews.reload, 2500);
    } else setBanner({ tone: "err", text: r.error || "Could not create review" });
  }

  // ---- native Yext workflow rules ----
  // filterCriteria is CEL on reviewresponse.review.*; ratings must be decimals (4.0, not 4).
  const [posMin, setPosMin] = React.useState(4);
  const [negMax, setNegMax] = React.useState(3);
  const cel = (op: ">=" | "<=", n: number) => `reviewresponse.review.rating ${op} ${n.toFixed(1)}`;
  async function createRules() {
    setBusy("rules");
    const a = await yext("rules.create", {
      displayName: `Auto-reply to ${posMin}–5★ reviews`,
      ruleType: "GENERATIVE_REVIEW_RESPONSE",
      ruleApplication: "NEW_REVIEWS",
      filterCriteria: cel(">=", posMin),
      autoPublishGenerativeResponse: true,
    });
    const b = await yext("rules.create", {
      displayName: `Approve replies to 1–${negMax}★ reviews`,
      ruleType: "GENERATIVE_REVIEW_RESPONSE",
      ruleApplication: "NEW_REVIEWS",
      filterCriteria: cel("<=", negMax),
      autoPublishGenerativeResponse: false,
      assignee: approver || undefined,
      dueHours: 24,
    });
    setBusy(null);
    setBanner(a.ok && b.ok ? { tone: "ok", text: "Both workflow rules created in Yext. Yext now drafts a reply to every new review: positive ones publish, the rest wait for approval in Yext." } : { tone: "err", text: `Rule creation: ${a.ok ? "positive ok" : a.error}; ${b.ok ? "negative ok" : b.error}` });
    rules.reload();
  }
  async function deleteRule(name: string) {
    setBusy(`del-${name}`);
    const r = await yext("rules.delete", { ruleId: name });
    setBusy(null);
    if (!r.ok) setBanner({ tone: "err", text: r.error || "Could not delete the rule" });
    rules.reload();
  }

  const queue = list.filter((r) => stageOf(r) === "pending");
  const FILTERS: [string, string, (r: Review) => boolean][] = [
    ["all", "All", () => true],
    ["needs", "Needs response", (r) => !hasOwnerReply(r)],
    ["5", "5 star", (r) => r.rating === 5],
    ["4", "4 star", (r) => r.rating === 4],
    ["low", "Low rating (1–3)", (r) => r.rating <= 3],
  ];
  const shown = list.filter((FILTERS.find((f) => f[0] === filter) || FILTERS[0])[2]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Reviews</h1>
          <p className="lede">A review comes in, a reply is drafted, someone approves it, and it posts. Positive reviews can skip the approval step.</p>
        </div>
      </header>

      <div className="stats">
        <Stat hint="rev.total" label="Reviews" value={reviews.loading ? "…" : list.length} />
        <Stat hint="rev.avg" label="Average rating" value={reviews.loading ? "…" : avg.toFixed(1)} sub={<Stars n={avg} />} />
        <Stat hint="rev.awaiting" label="Awaiting reply" value={reviews.loading ? "…" : list.length - replied} />
        <Stat hint="rev.queue" label="In approval queue" value={queue.length} />
      </div>

      {banner && <Banner tone={banner.tone}>{banner.text}</Banner>}
      {reviews.error && <Banner tone="err">{reviews.error}</Banner>}

      <div className="grid2">
        <section className="card">
          <div className="card-head"><h2>1 · A new review comes in</h2><Hint id="rev.new" /></div>
          <p className="muted small">Creates a real first-party review on AndyBK through <code>POST /reviews</code>. Use it to trigger the flow on stage.</p>
          <div className="form">
            <label>Name<input id="nr-name" value={nr.authorName} onChange={(e) => setNr({ ...nr, authorName: e.target.value })} /></label>
            <label>Rating
              <select id="nr-rating" value={nr.rating} onChange={(e) => setNr({ ...nr, rating: Number(e.target.value) })}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>)}
              </select>
            </label>
            <label className="full">Review<textarea id="nr-content" rows={3} value={nr.content} onChange={(e) => setNr({ ...nr, content: e.target.value })} /></label>
          </div>
          <button className="btn" disabled={busy === "create"} onClick={createReview}>{busy === "create" ? "Creating…" : "Create review"}</button>
        </section>

        <section className="card">
          <div className="card-head"><h2>2 · Response policy</h2><Hint id="rev.policy" /></div>
          <label className="chk"><input id="auto-pos" type="checkbox" checked={autoPositive} onChange={(e) => setAutoPositive(e.target.checked)} /> Auto-post AI replies to 4–5★ reviews</label>
          <p className="muted small">1–3★ replies always wait for a person. Autopilot drafts with Yext's <code>generateComment</code>, falling back to the demo agent. Or make it native in Yext with workflow rules, below.</p>
          <button className="btn" disabled={busy === "autopilot" || reviews.loading} onClick={runAutopilot}>{busy === "autopilot" ? "Running…" : "Run autopilot on new reviews"}</button>
          <hr />
          <div className="row-left"><h3>Make it native in Yext</h3><Hint id="rev.rules" /></div>
          <p className="muted small">The same policy as two Review Workflow Rules, so Yext itself drafts a reply to every new review: positive ones publish, the rest become approval tasks in Yext.</p>
          <div className="form">
            <label>Auto-publish from
              <select id="pos-min" value={posMin} onChange={(e) => setPosMin(Number(e.target.value))}>{[3, 4, 5].map((n) => <option key={n} value={n}>{n}★ and up</option>)}</select>
            </label>
            <label>Approval up to
              <select id="neg-max" value={negMax} onChange={(e) => setNegMax(Number(e.target.value))}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}★ and below</option>)}</select>
            </label>
            <label className="full">Approver email<input id="approver" type="email" placeholder="manager@salon.com" value={approver} onChange={(e) => setApprover(e.target.value)} /></label>
          </div>
          <p className="muted small">Filters sent: <code>{cel(">=", posMin)}</code> and <code>{cel("<=", negMax)}</code></p>
          <button className="btn btn-secondary" disabled={busy === "rules"} onClick={createRules}>{busy === "rules" ? "Creating…" : "Create both workflow rules"}</button>
          <div className="rules">
            {rules.loading && <span className="muted small">Loading rules…</span>}
            {rules.error && <span className="muted small">Rules: {rules.error}</span>}
            {(rules.value || []).map((ru: any) => (
              <div key={ru.name || ru.displayName} className="rule">
                <div className="row">
                  <span><b>{ru.displayName}</b> <span className="pill">{ru.ruleType}</span> {ru.enabled === false && <span className="pill t-muted">off</span>}</span>
                  <button className="btn btn-text btn-sm" disabled={busy === `del-${ru.name}`} onClick={() => deleteRule(ru.name)}>{busy === `del-${ru.name}` ? "Deleting…" : "Delete"}</button>
                </div>
                <div className="muted small"><code>{ru.domainConfiguration?.filterCriteria || "all reviews"}</code> · auto-publish {String(!!ru.domainConfiguration?.autoPublishGenerativeResponse)}{ru.assignee ? ` · approver ${ru.assignee}` : ""}</div>
              </div>
            ))}
            {!rules.loading && !rules.error && !(rules.value || []).length && <span className="muted small">No workflow rules yet.</span>}
          </div>
        </section>
      </div>

      {queue.length > 0 && (
        <section className="card accent">
          <div className="card-head"><h2>3 · Approval queue</h2><Hint id="rev.approval" /><span className="pill">{queue.length}</span></div>
          {queue.map((r) => (
            <div key={r.id} className="approve">
              <div><Stars n={r.rating} /> <b>{r.authorName}</b>: “{r.content}”</div>
              <textarea id={`q-${r.id}`} rows={3} value={flows[r.id]?.draft || ""} onChange={(e) => update(r.id, { draft: e.target.value })} />
              <div className="row">
                <span className="muted small">Drafted by {flows[r.id]?.engine}</span>
                <span>
                  <button className="btn btn-secondary btn-sm" onClick={() => update(r.id, { stage: "draft" })}>Send back</button>{" "}
                  <button className="btn btn-sm" onClick={() => post(r, flows[r.id]?.draft || "")}>Approve &amp; post</button>
                </span>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h2>Inbox</h2><Hint id="rev.inbox" />
          <button className="btn btn-secondary btn-sm" onClick={reviews.reload}><span className="material-icons">refresh</span> Refresh</button>
        </div>
        <div className="pills">
          {FILTERS.map(([id, label]) => <button key={id} className={`pill-btn ${filter === id ? "on dark" : ""}`} onClick={() => setFilter(id)}>{label}</button>)}
        </div>
        {reviews.loading && <p className="muted">Loading reviews…</p>}
        <div className="reviews">
          {shown.map((r) => {
            const st = stageOf(r);
            const f = flows[r.id];
            const reply = (r.comments || []).find((c) => !c.authorRole || c.authorRole === "BUSINESS_OWNER");
            return (
              <article key={r.id} className={`review s-${st}`}>
                <div className="row">
                  <span className="who">
                    <span className="avatar sm">{(r.authorName || "?")[0]}</span>
                    <span><b>{r.authorName || "Anonymous"}</b> <span className="pub-logo xs" dangerouslySetInnerHTML={{ __html: logoFor(r.publisherId) }} /> <span className="muted small">{({ FIRSTPARTY: "First Party", GOOGLEMYBUSINESS: "Google", FACEBOOK: "Facebook", YELP: "Yelp" } as Record<string, string>)[r.publisherId || ""] || r.publisherId} · {fmtDate(r.publisherDate || r.reviewDate)}</span><br /><Stars n={r.rating} /></span>
                  </span>
                  <span className={`pill st-${st}`}>{STAGE_LABEL[st]}</span>
                </div>
                <p className="review-text">“{r.content}”</p>
                {reply && <div className="reply"><b>Owner reply</b> {reply.content}</div>}
                {!reply && (st === "draft" || st === "failed") && (
                  <>
                    <textarea id={`d-${r.id}`} rows={3} value={f?.draft || ""} placeholder={f?.note || ""} onChange={(e) => update(r.id, { draft: e.target.value })} />
                    {f?.note && st === "failed" && <Banner tone="err">{f.note}</Banner>}
                    <div className="row">
                      <span className="muted small">{f?.engine ? `Drafted by ${f.engine}` : f?.note}</span>
                      <span>
                        <button className="btn btn-secondary btn-sm" onClick={() => draft(r)}>Redraft</button>{" "}
                        <button className="btn btn-sm" disabled={!f?.draft} onClick={() => update(r.id, { stage: "pending" })}>Submit for approval</button>
                      </span>
                    </div>
                  </>
                )}
                {!reply && st === "new" && (
                  <span className="row-left">
                    <button className="btn btn-sm" onClick={() => update(r.id, { stage: "draft", draft: "" })}><span className="material-icons">reply</span> Respond</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => draft(r)}><span className="material-icons">auto_awesome</span> AI Suggest</button>
                  </span>
                )}
                {st === "posted" && !reply && <p className="muted small">Reply sent{f?.note ? ` · ${f.note}` : ""}. Refresh to see it.</p>}
              </article>
            );
          })}
        </div>
      </section>

      <HowTo
        notes={<>Two ways to run the same policy. In the Meevo app: poll <code>GET /reviews</code>, draft with <code>generateComment</code>, keep the approval queue in Meevo's database (this demo uses the browser) and post with <code>comments</code>. Or natively in Yext: two workflow rules make Yext draft every new review itself. <code>filterCriteria</code> is a CEL expression on <code>reviewresponse.review</code>, and ratings must be decimals (<code>4.0</code>); a whole number like <code>4</code> is saved as <code>0.0</code>.</>}
        rest={[
          { label: "New review arrives (or simulate one)", method: "POST", path: "/reviews", body: { entityId: "AndyBK", authorName: "Demo Guest", rating: 2, content: "…", status: "LIVE" } },
          { label: "List first-party reviews awaiting a reply", method: "GET", path: "/reviews?publisherIds=FIRSTPARTY&awaitingResponse=REVIEW" },
          { label: "AI-draft a reply", method: "POST", path: "/reviews/{reviewId}/generateComment" },
          { label: "Post the approved reply", method: "POST", path: "/reviews/{reviewId}/comments", body: { content: "Thanks so much…", visibility: "PUBLIC" } },
          { label: "Native auto-reply rule (4–5★)", method: "POST", path: "/workflowRules", body: { displayName: "Auto-reply to 4–5★ reviews", enabled: true, ruleType: "GENERATIVE_REVIEW_RESPONSE", domainConfiguration: { ruleApplication: "NEW_REVIEWS", filterCriteria: "reviewresponse.review.rating >= 4.0", autoPublishGenerativeResponse: true } } },
          { label: "Native approval rule (1–3★)", method: "POST", path: "/workflowRules", body: { displayName: "Approve replies to 1–3★ reviews", enabled: true, ruleType: "GENERATIVE_REVIEW_RESPONSE", assignee: "manager@salon.com", domainConfiguration: { ruleApplication: "NEW_REVIEWS", filterCriteria: "reviewresponse.review.rating <= 3.0", autoPublishGenerativeResponse: false }, dueDate: { value: 24, unit: "HOUR" } } },
          { label: "List or remove rules", method: "GET", path: "/workflowRules", note: "DELETE /workflowRules/{workflowRuleId} removes one." },
        ]}
        mcp={[
          { tool: "reviews__listReviews", args: { account_id: 4945323, awaiting_response: true, max_rating: 3 }, note: "Respect canRespond on each review before offering a reply." },
          { tool: "reviews__listReviewThemes", args: { account_id: 4945323 }, note: "Themes give the drafting agent context (e.g. 'running late' trending)." },
          { tool: "reviews__getReview", args: { account_id: 4945323, review_id: 1774919600, response_attempt_name: "" }, note: "Confirms the reply published (detail.publishedResponse)." },
          { tool: "actions__ListPendingActions", args: { parent: "accounts/4945323", action_types: ["REVIEWS__GENERATED_REVIEW_RESPONSE"] }, note: "Approval tasks the native rules create in Yext." },
        ]}
        prompt="List Velvet Fern Salon & Spa reviews that still need a reply. Draft a reply to each one in our brand voice, using the review themes for context, and show me the 1–3 star drafts for approval first."
      />
    </div>
  );
}
