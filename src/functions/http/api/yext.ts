/**
 * /api/yext — server-side proxy to the Yext Management API.
 *
 * The browser never sees the API key. It POSTs { op, params } and this
 * function maps the op to ONE allowlisted REST call, runs it, and returns
 * the result plus a "trace" (method, URL with the key redacted, status,
 * latency, request body) so the demo can show the real call on screen.
 *
 * Environment variables (Site Settings > Environment Variables, no YEXT_PUBLIC_ prefix):
 *   YEXT_API_KEY     required  Management API key for the demo salon's account (Andy's Bakery test account)
 *   YEXT_ACCOUNT_ID  optional  defaults to "me" (the key's own account)
 *   YEXT_ENTITY_ID   optional  defaults to "AndyBK"
 *   YEXT_API_HOST    optional  defaults to "https://api.yextapis.com"
 *   DEMO_PASSCODE    optional  if set, every write op must send header x-demo-passcode
 */

declare const YEXT_API_KEY: string;
declare const YEXT_ACCOUNT_ID: string;
declare const YEXT_ENTITY_ID: string;
declare const YEXT_API_HOST: string;
declare const DEMO_PASSCODE: string;

// Pages substitutes private env vars at build time; Deno.env is a fallback
// for local `yext pages generate` / `npm run dev`.
function denoEnv(name: string): string {
  try {
    // deno-lint-ignore no-explicit-any
    return ((globalThis as any).Deno?.env?.get(name) as string) || "";
  } catch {
    return "";
  }
}
function apiKey(): string {
  try { if (typeof YEXT_API_KEY !== "undefined" && YEXT_API_KEY) return YEXT_API_KEY; } catch { /* not defined */ }
  return denoEnv("YEXT_API_KEY");
}
function accountId(): string {
  try { if (typeof YEXT_ACCOUNT_ID !== "undefined" && YEXT_ACCOUNT_ID) return YEXT_ACCOUNT_ID; } catch { /* not defined */ }
  return denoEnv("YEXT_ACCOUNT_ID") || "me";
}
function entityId(): string {
  try { if (typeof YEXT_ENTITY_ID !== "undefined" && YEXT_ENTITY_ID) return YEXT_ENTITY_ID; } catch { /* not defined */ }
  return denoEnv("YEXT_ENTITY_ID") || "AndyBK";
}
function apiHost(): string {
  try { if (typeof YEXT_API_HOST !== "undefined" && YEXT_API_HOST) return YEXT_API_HOST; } catch { /* not defined */ }
  return denoEnv("YEXT_API_HOST") || "https://api.yextapis.com";
}
function passcode(): string {
  try { if (typeof DEMO_PASSCODE !== "undefined" && DEMO_PASSCODE) return DEMO_PASSCODE; } catch { /* not defined */ }
  return denoEnv("DEMO_PASSCODE");
}

const V = "20260101";

// Knowledge Graph fields the demo is allowed to write. Anything else is dropped.
const EDITABLE_FIELDS = [
  "name",
  "address",
  "addressHidden",
  "closed",
  "mainPhone",
  "alternatePhone",
  "emails",
  "websiteUrl",
  "menuUrl",
  "orderUrl",
  "reservationUrl",
  "facebookPageUrl",
  "instagramHandle",
  "twitterHandle",
  "paymentOptions",
  "hours",
  "additionalHoursText",
  "description",
  "featuredMessage",
  "keywords",
  "services",
  "frequentlyAskedQuestions",
  "products",
];

type Json = Record<string, unknown>;
type Call = { method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; path: string; query?: Record<string, string | undefined>; body?: unknown; write?: boolean };

function str(v: unknown, max = 5000): string {
  return String(v ?? "").slice(0, max);
}
function num(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error("Expected a number");
  return n;
}
function id(v: unknown): string {
  const s = str(v, 64);
  if (!/^[A-Za-z0-9_\-]+$/.test(s)) throw new Error("Invalid id");
  return s;
}

const OPS: Record<string, (p: Json) => Call> = {
  // ---------- Knowledge Graph ----------
  "entity.get": () => ({ method: "GET", path: `/entities/${entityId()}` }),
  "entity.update": (p) => {
    const fields = (p.fields || {}) as Json;
    const body: Json = {};
    for (const k of EDITABLE_FIELDS) if (k in fields) body[k] = fields[k];
    if (!Object.keys(body).length) throw new Error("No editable fields supplied");
    return { method: "PUT", path: `/entities/${entityId()}`, body, write: true };
  },

  // ---------- Listings ----------
  "listings.list": (p) => ({
    method: "GET",
    path: `/listings/listings`,
    query: { locationIds: entityId(), limit: "100", pageToken: p.pageToken ? str(p.pageToken, 500) : undefined },
  }),

  // ---------- Reviews ----------
  // First-party reviews only, so the portal (and Autopilot) can never reply to a Google or Yelp review in this demo.
  "reviews.list": (p) => ({ method: "GET", path: `/reviews`, query: { limit: "50", publisherIds: "FIRSTPARTY", pageToken: p.pageToken ? str(p.pageToken, 500) : undefined } }),
  "review.get": (p) => ({ method: "GET", path: `/reviews/${id(p.reviewId)}` }),
  // Creates an External First Party review: used to simulate "a new review comes in".
  "review.create": (p) => ({
    method: "POST",
    path: `/reviews`,
    body: {
      entityId: entityId(),
      authorName: str(p.authorName, 80) || "Demo Guest",
      authorEmail: p.authorEmail ? str(p.authorEmail, 120) : undefined,
      rating: Math.min(5, Math.max(1, num(p.rating))),
      content: str(p.content, 2000),
      status: "LIVE",
    },
    write: true,
  }),
  "review.generateComment": (p) => ({ method: "POST", path: `/reviews/${id(p.reviewId)}/generateComment`, body: {} }),
  // Edit a first-party review (content, rating, author) or an owner reply in place.
  "review.update": (p) => ({
    method: "PUT",
    path: `/reviews/${id(p.reviewId)}`,
    // First Party reviews (collected by Yext) only accept status changes; External First Party reviews also accept content, rating and author.
    body: {
      content: p.content ? str(p.content, 2000) : undefined,
      rating: p.rating ? Math.min(5, Math.max(1, num(p.rating))) : undefined,
      authorName: p.authorName ? str(p.authorName, 80) : undefined,
      status: p.status && ["LIVE", "QUARANTINED", "REMOVED"].includes(String(p.status)) ? String(p.status) : undefined,
    },
    write: true,
  }),
  "review.commentUpdate": (p) => ({
    method: "PUT",
    path: `/reviews/${id(p.reviewId)}/comments/${id(p.commentId)}`,
    body: { content: str(p.content, 4000) },
    write: true,
  }),
  "review.comment": (p) => ({
    method: "POST",
    path: `/reviews/${id(p.reviewId)}/comments`,
    body: { content: str(p.content, 4000), visibility: "PUBLIC" },
    write: true,
  }),
  "rules.list": () => ({ method: "GET", path: `/workflowRules` }),
  // rule name looks like accounts/5554655/workflowRules/11549; the path takes the last part.
  "rules.delete": (p) => ({ method: "DELETE", path: `/workflowRules/${id(String(p.ruleId).split("/").pop())}`, write: true }),
  "rules.create": (p) => {
    const ruleType = str(p.ruleType, 40);
    if (!["REVIEW_RESPONSE", "AUTOMATIC_REVIEW_RESPONSE", "GENERATIVE_REVIEW_RESPONSE"].includes(ruleType)) throw new Error("Bad ruleType");
    const body: Json = {
      displayName: str(p.displayName, 120),
      enabled: p.enabled !== false,
      ruleType,
      domainConfiguration: {
        filterCriteria: p.filterCriteria ? str(p.filterCriteria, 1000) : undefined,
        ruleApplication: str(p.ruleApplication, 40) || "NEW_REVIEWS",
        autoPublishGenerativeResponse: !!p.autoPublishGenerativeResponse,
      },
    };
    if (p.assignee) body.assignee = str(p.assignee, 200);
    if (p.dueHours) body.dueDate = { value: num(p.dueHours), unit: "HOUR" };
    return { method: "POST", path: `/workflowRules`, body, write: true };
  },

  // ---------- Review generation ----------
  "genSettings.get": () => ({ method: "GET", path: `/reviews/settings/generation` }),
  "invites.list": () => ({ method: "GET", path: `/reviewinvites`, query: { limit: "50" } }),
  "invites.create": (p) => {
    const rows = Array.isArray(p.invites) ? p.invites.slice(0, 25) : [];
    if (!rows.length) throw new Error("No invites supplied");
    const body = rows.map((r: Json) => ({
      entity: { id: entityId() },
      firstName: str(r.firstName, 60),
      lastName: str(r.lastName, 60) || "-",
      contact: str(r.contact, 120),
      title: r.title ? str(r.title, 200) : undefined,
      transactionId: r.transactionId ? str(r.transactionId, 80) : undefined,
    }));
    return { method: "POST", path: `/reviewinvites`, body, write: true };
  },

  // ---------- Social ----------
  "posts.list": () => ({ method: "GET", path: `/posts`, query: { entityIds: entityId() } }),
  "social.eligibility": () => ({
    method: "GET",
    path: `/social/eligibility`,
    query: { entityIds: entityId(), publishers: "GOOGLEMYBUSINESS,FACEBOOK,INSTAGRAM,LINKEDIN,TIKTOK" },
  }),
  "posts.generate": (p) => ({
    method: "POST",
    path: `/posts/generatePostText`,
    body: {
      textPrompt: str(p.textPrompt, 1000),
      entityIds: [entityId()],
      publishers: Array.isArray(p.publishers) ? p.publishers.map((x: unknown) => str(x, 30)) : ["GOOGLEMYBUSINESS"],
      tone: p.tone ? str(p.tone, 40) : undefined,
      postType: p.postType ? str(p.postType, 40) : undefined,
    },
  }),
  // Edit a post's text and photo. Yext won't update entity posts that failed to publish.
  "posts.update": (p) => ({
    method: "PUT",
    path: `/posts/${id(p.postId)}`,
    body: { text: str(p.text, 3000), photoUrls: Array.isArray(p.photoUrls) ? p.photoUrls.slice(0, 1).map((u: unknown) => str(u, 500)) : undefined },
    write: true,
  }),
  "posts.create": (p) => ({
    method: "POST",
    path: `/posts`,
    body: {
      entityIds: [entityId()],
      publisher: str(p.publisher, 30) || "GOOGLEMYBUSINESS",
      text: str(p.text, 3000),
      clickthroughUrl: p.clickthroughUrl ? str(p.clickthroughUrl, 500) : undefined,
      photoUrls: Array.isArray(p.photoUrls) ? p.photoUrls.slice(0, 5).map((x: unknown) => str(x, 500)) : undefined,
      topicType: p.topicType ? str(p.topicType, 20) : undefined,
      postDate: p.postDate ? str(p.postDate, 40) : undefined,
    },
    write: true,
  }),
};

function json(statusCode: number, body: unknown) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(body),
  };
}

// deno-lint-ignore no-explicit-any
export default async function yext(request: any) {
  if (request.method && request.method !== "POST") return json(405, { error: "POST only" });

  let payload: Json;
  try {
    payload = JSON.parse(request.body || "{}");
  } catch {
    return json(400, { error: "Body must be JSON" });
  }
  const op = String(payload.op || "");
  if (op === "config") {
    return json(200, { data: { accountId: accountId(), entityId: entityId(), hasKey: !!apiKey(), passcodeRequired: !!passcode(), host: apiHost(), v: V } });
  }
  const build = OPS[op];
  if (!build) return json(400, { error: `Unknown op "${op}"` });

  let call: Call;
  try {
    call = build((payload.params || {}) as Json);
  } catch (e) {
    return json(400, { error: (e as Error).message });
  }

  if (call.write && passcode()) {
    const h = request.headers || {};
    const sent = h["x-demo-passcode"] || h["X-Demo-Passcode"];
    const value = Array.isArray(sent) ? sent[0] : sent;
    if (value !== passcode()) return json(401, { error: "This write needs the demo passcode (set it in the demo's settings)." });
  }

  const key = apiKey();
  if (!key) return json(500, { error: "YEXT_API_KEY is not set for this site. Add it under Site Settings > Environment Variables and redeploy." });

  const url = new URL(`${apiHost()}/v2/accounts/${encodeURIComponent(accountId())}${call.path}`);
  url.searchParams.set("v", V);
  for (const [k, v] of Object.entries(call.query || {})) if (v !== undefined && v !== "") url.searchParams.set(k, v);
  const shownUrl = url.toString();
  url.searchParams.set("api_key", key);

  const started = Date.now();
  let status = 0;
  let data: unknown = null;
  try {
    const res = await fetch(url.toString(), {
      method: call.method,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: call.body === undefined || call.method === "GET" ? undefined : JSON.stringify(call.body),
    });
    status = res.status;
    const text = await res.text();
    try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 2000) }; }
  } catch (e) {
    data = { error: (e as Error).message };
  }

  const trace = { op, method: call.method, url: shownUrl + "&api_key=•••", status, ms: Date.now() - started, requestBody: call.body ?? null };
  const ok = status >= 200 && status < 300;
  // deno-lint-ignore no-explicit-any
  const errMsg = ok ? undefined : ((data as any)?.meta?.errors?.[0]?.message || (data as any)?.error || `Yext returned ${status}`);
  return json(200, { ok, status, data, error: errMsg, trace });
}
