// Demo data layer. In demo mode every op is answered here instead of by Yext,
// and the API log shows the exact REST request the live portal would send.
// State lives in memory for the session, so actions (save hours, post a reply,
// send invites, publish a post) change what the next read returns.

import type { Trace } from "./api";

const V = "20260101";
const ACCOUNT = "5554655";
const ENTITY = "AndyBK";
const BASE = `https://api.yextapis.com/v2/accounts/${ACCOUNT}`;

const daysAgo = (n: number, h = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(h, 12, 0, 0);
  return d.getTime();
};
const iso = (ms: number) => new Date(ms).toISOString();

const PHOTOS = [
  "https://a.mktgcdn.com/p/E3DqPQqyRlfn4Cg0sgIJv5EYvlMAJoSQpzm2aBWw3ZI/1200x833.jpg",
  "https://a.mktgcdn.com/p/FfhftlBeqdz6ZpI8n83Xfruz2waZx9rjllMFaEWRyD4/619x929.jpg",
  "https://a.mktgcdn.com/p/b9GwzykFE4MoIJOM_5WHLK-hvyThS_KO2FIPHHw04T4/1200x800.jpg",
  "https://a.mktgcdn.com/p/FQIn--m5mDN0_kYDN3vZynrQ3jfA1dGoiaHvRVd7jqc/1200x800.jpg",
  "https://a.mktgcdn.com/p/7y7vr73uDpNgJfmhfTx7zYTVUn7WD1grz-bkFzL63sk/563x1000.jpg",
];
const LOGO = "https://a.mktgcdn.com/p/oCH_caxkrIw2bFhnwpcukJvmCGqN58hlEoSLoxdzoyM/800x800.png";
const SITE = "https://www.velvetfernsalon.com";
const day = (s: string, e: string) => ({ openIntervals: [{ start: s, end: e }] });

function seed() {
  const y = new Date().getFullYear();
  return {
    entity: {
      name: "Velvet Fern Salon & Spa",
      address: { line1: "1 Rodney Street", city: "Kingston", region: "NY", postalCode: "12401", countryCode: "US" },
      addressHidden: false,
      closed: false,
      description:
        "Velvet Fern Salon & Spa is a full-service beauty salon in Kingston, NY. Our stylists specialize in balayage, color correction, precision cuts and blowouts, alongside manicures, pedicures, facials and brow and lash services. Book online, join our loyalty program, and treat yourself to a calm, plant-filled studio with Hudson Valley hospitality.",
      mainPhone: "+19177249988",
      emails: ["hello@velvetfernsalon.com"],
      websiteUrl: { url: SITE },
      menuUrl: { url: `${SITE}/services` },
      orderUrl: { url: `${SITE}/gift-cards` },
      reservationUrl: { url: `${SITE}/book` },
      facebookPageUrl: "https://www.facebook.com/velvetfernsalon",
      instagramHandle: "velvetfernsalon",
      twitterHandle: "velvetfernsalon",
      logo: { image: { url: LOGO } },
      photoGallery: PHOTOS.map((url) => ({ image: { url } })),
      categories: { yext: ["603", "2113", "613", "609"] },
      paymentOptions: ["VISA", "MASTERCARD", "AMERICANEXPRESS", "APPLEPAY", "CASH"],
      products: ["Professional hair care", "Skin care", "Gift cards"],
      services: ["Haircuts and styling", "Balayage and hair color", "Blowouts", "Manicures and pedicures", "Facials and brow and lash services"],
      priceRange: "TWO",
      yextDisplayCoordinate: { latitude: 41.909479, longitude: -74.0047268 },
      reviewGenerationUrl: "https://www.leavefeedback.app/tp/MlDb3Xm",
      hours: {
        monday: { isClosed: true },
        tuesday: day("09:00", "19:00"),
        wednesday: day("09:00", "19:00"),
        thursday: day("09:00", "20:00"),
        friday: day("09:00", "20:00"),
        saturday: day("08:00", "17:00"),
        sunday: day("10:00", "16:00"),
        holidayHours: [{ date: `${y}-12-25`, isClosed: true }],
      },
      frequentlyAskedQuestions: [] as { question: string; answer: string }[],
      meta: { id: ENTITY, uid: "2079187464", accountId: ACCOUNT, timestamp: iso(daysAgo(0, 10)), entityType: "location" },
    } as any,
    listings: [
      ["GOOGLEMYBUSINESS", "LIVE"], ["APPLE", "LIVE"], ["YELP", "LIVE"], ["FACEBOOK", "LIVE"], ["BING", "LIVE"],
      ["OPENAI", "LIVE"], ["WAZE", "LIVE"], ["FOURSQUARE", "LIVE"], ["TOMTOM", "LIVE"], ["HERE", "LIVE"],
      ["MAPQUEST", "LIVE"], ["NEXTDOOR", "LIVE"], ["TRIPADVISORREVIEWS", "WAITING_ON_PUBLISHER"], ["DOORDASH", "LIVE"],
      ["INSTACART", "WAITING_ON_CUSTOMER"], ["UBEREATS", "LIVE"], ["SNAPCHAT", "LIVE"], ["YAHOO", "LIVE"],
      ["BRAVE", "LIVE"], ["CHAMBEROFCOMMERCECOM", "LIVE"], ["HOURSCOM", "LIVE"], ["CYLEX", "LIVE"],
      ["MERCHANTCIRCLE", "LIVE"], ["BETTERBUSINESSBUREAU", "OPTED_OUT"],
    ].map(([publisherId, status]) => ({ publisherId, status, locationId: ENTITY, statusDetails: status === "WAITING_ON_CUSTOMER" ? [{ unavailableReasonType: "Approve the proposed match" }] : [] })) as any[],
    reviews: [
      { id: 1693326995, rating: 5, authorName: "Peter G", content: "Love this salon!!!! Jess nailed my balayage.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(2, 16) },
      { id: 1693326708, rating: 1, authorName: "Petunia D", content: "Waited 40 minutes past my appointment and nobody told me why.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(2, 15) },
      { id: 1693326339, rating: 3, authorName: "Kate S", content: "Cut was fine, but I'd like more evening appointments.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(3, 11) },
      { id: 1693326117, rating: 5, authorName: "John N", content: "Best gel manicure in Kingston, it lasted three weeks.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(4, 9) },
      { id: 1693325001, rating: 4, authorName: "Rosa M", content: "Beautiful color work. A little pricey but worth it.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(6, 12), comments: [{ id: 91, authorRole: "BUSINESS_OWNER", content: "Thanks Rosa! Custom color takes time, so we're glad you think it's worth it." }] },
      { id: 1693325002, rating: 5, authorName: "Dev P", content: "Booked the whole bridal party. Everyone looked incredible.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(9, 18), comments: [{ id: 92, authorRole: "BUSINESS_OWNER", content: "Congratulations, Dev! It was a joy to be part of the day." }] },
      { id: 1693325003, rating: 2, authorName: "Mark T", content: "Front desk double-booked my Saturday blowout.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(12, 10), comments: [{ id: 93, authorRole: "BUSINESS_OWNER", content: "Sorry Mark, that shouldn't happen. We've moved to online booking so it can't happen again." }] },
      { id: 1693325004, rating: 5, authorName: "Lena K", content: "The scalp facial is unreal. So relaxing.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(15, 8), comments: [{ id: 94, authorRole: "BUSINESS_OWNER", content: "Thank you Lena! It's quickly become a client favourite." }] },
    ] as any[],
    rules: [] as any[],
    invites: [
      { invitationUid: "inv-1", firstName: "Chris", lastName: "Wall", contact: "ahosier@yext.com", status: "REVIEWED", sent: iso(daysAgo(5)) },
      { invitationUid: "inv-2", firstName: "Nina", lastName: "Ortiz", contact: "+19177243325", status: "CLICKED", sent: iso(daysAgo(4)) },
      { invitationUid: "inv-3", firstName: "Ben", lastName: "Sato", contact: "ahosier@yext.com", status: "OPENED", sent: iso(daysAgo(3)) },
    ] as any[],
    posts: [
      { postId: "p1", publishers: ["FIRSTPARTY"], text: "Holiday glow-ups are booking fast! Reserve your blowout, gloss or gel manicure before December 24 and walk into every party feeling your best.", photoUrls: [PHOTOS[0]], postDate: iso(daysAgo(3, 14)), entityPosts: [{ status: { status: "POST_SUCCEEDED" } }] },
      { postId: "p2", publishers: ["GOOGLEMYBUSINESS"], text: "Thinking about going lighter for the new year? Our color team specializes in soft, low-maintenance balayage. Book a free consultation online.", photoUrls: [PHOTOS[1]], postDate: iso(daysAgo(8, 13)), entityPosts: [{ status: { status: "POST_SUCCEEDED" } }] },
      { postId: "p3", publishers: ["INSTAGRAM"], text: "Fresh set, fresh mood. Gel manicures that last up to three weeks, now with walk-in slots Thursday to Saturday.", photoUrls: [PHOTOS[2]], postDate: iso(daysAgo(12, 9)), entityPosts: [{ status: { status: "POST_SUCCEEDED" } }] },
      { postId: "p4", publishers: ["FACEBOOK"], text: "Gift cards are back for the holidays: give a facial, a blowout or a full day of pampering. Buy online and print at home.", photoUrls: [PHOTOS[3]], postDate: iso(daysAgo(16, 11)), entityPosts: [{ status: { status: "POST_SUCCEEDED" } }] },
    ] as any[],
  };
}

let S = seed();
export function resetDemo() {
  S = seed();
}

type Call = { method: string; path: string; query?: Record<string, string>; body?: unknown };
type Out = { status: number; response: unknown; call: Call };

function reply(rating: number, name: string, content: string, business: string) {
  const first = (name || "there").split(" ")[0];
  const topic = /\b(balayage|color|cut|haircut|blowout|manicure|pedicure|facial|brow|lash|toner|appointment)s?\b/i.exec(content)?.[0]?.toLowerCase();
  if (rating >= 4) return `Thank you so much, ${first}! We're thrilled you enjoyed ${topic ? `the ${topic}` : "your visit"}. See you again soon at ${business}.`;
  if (rating === 3) return `Thanks for the honest feedback, ${first}. ${topic ? `We hear you on the ${topic}, and ` : ""}we're always working to improve. Ask for our salon manager next time you're in and tell us what would make it five stars.`;
  return `${first}, we're so sorry about your visit. That's not the experience we want anyone to have at ${business}. Please email hello@velvetfernsalon.com so our manager can make it right.`;
}

function postText(prompt: string, tone: string) {
  const p = prompt.replace(/\s+/g, " ").trim().replace(/\.$/, "");
  const open = tone === "playful" ? "Psst, Kingston!" : tone === "professional" ? "An update from Velvet Fern Salon & Spa:" : tone === "luxurious" ? "Something special is waiting at Velvet Fern." : "Hello, Kingston!";
  return `${open} ${p}. Book online at velvetfernsalon.com or call (917) 724-9988.`;
}

function handle(op: string, p: any): Out {
  const E = S.entity;
  switch (op) {
    case "entity.get":
      return { status: 200, response: JSON.parse(JSON.stringify(E)), call: { method: "GET", path: `/entities/${ENTITY}` } };
    case "entity.update": {
      const f: any = { ...(p.fields || {}) };
      // Mirror Yext: US phone numbers are stored in E.164 (+1XXXXXXXXXX).
      for (const k of ["mainPhone", "alternatePhone"]) {
        const d = typeof f[k] === "string" ? f[k].replace(/\D/g, "") : "";
        if (d.length === 10) f[k] = "+1" + d;
        else if (d.length === 11 && d[0] === "1") f[k] = "+" + d;
      }
      Object.assign(E, f);
      E.meta = { ...E.meta, timestamp: new Date().toISOString() };
      return { status: 200, response: { id: ENTITY }, call: { method: "PUT", path: `/entities/${ENTITY}`, body: p.fields } };
    }
    case "listings.list":
      return { status: 200, response: { listings: S.listings }, call: { method: "GET", path: "/listings/listings", query: { locationIds: ENTITY, limit: "100" } } };
    case "reviews.list":
      return { status: 200, response: { reviews: [...S.reviews].sort((a, b) => b.publisherDate - a.publisherDate), count: S.reviews.length }, call: { method: "GET", path: "/reviews", query: { limit: "50" } } };
    case "review.create": {
      const r = { id: Date.now() % 1e10, rating: Number(p.rating) || 5, authorName: p.authorName || "Demo Guest", content: p.content || "", publisherId: "FIRSTPARTY", publisherDate: Date.now(), comments: [] };
      S.reviews.unshift(r);
      return { status: 201, response: { id: r.id }, call: { method: "POST", path: "/reviews", body: { entityId: ENTITY, authorName: r.authorName, rating: r.rating, content: r.content, status: "LIVE" } } };
    }
    case "review.generateComment": {
      const r = S.reviews.find((x) => String(x.id) === String(p.reviewId));
      return { status: 200, response: { content: r ? reply(r.rating, r.authorName, r.content, E.name) : "Thank you for your review!" }, call: { method: "POST", path: `/reviews/${p.reviewId}/generateComment` } };
    }
    case "review.comment": {
      const r = S.reviews.find((x) => String(x.id) === String(p.reviewId));
      if (r) r.comments = [...(r.comments || []), { id: Date.now(), authorRole: "BUSINESS_OWNER", content: p.content }];
      return { status: 201, response: { id: Date.now() }, call: { method: "POST", path: `/reviews/${p.reviewId}/comments`, body: { content: p.content, visibility: "PUBLIC" } } };
    }
    case "rules.list":
      return { status: 200, response: { workflowRules: S.rules }, call: { method: "GET", path: "/workflowRules" } };
    case "rules.create": {
      const body = { displayName: p.displayName, enabled: true, ruleType: p.ruleType, assignee: p.assignee, domainConfiguration: { filterCriteria: p.filterCriteria, ruleApplication: p.ruleApplication || "NEW_REVIEWS", autoPublishGenerativeResponse: !!p.autoPublishGenerativeResponse }, dueDate: p.dueHours ? { value: p.dueHours, unit: "HOUR" } : undefined };
      S.rules = [...S.rules.filter((r) => r.displayName !== body.displayName), { ...body, name: `accounts/${ACCOUNT}/workflowRules/${S.rules.length + 1}` }];
      return { status: 200, response: body, call: { method: "POST", path: "/workflowRules", body } };
    }
    case "rules.delete": {
      const id = String(p.ruleId).split("/").pop();
      S.rules = S.rules.filter((r) => String(r.name).split("/").pop() !== id);
      return { status: 200, response: {}, call: { method: "DELETE", path: `/workflowRules/${id}` } };
    }
    case "genSettings.get":
      return { status: 200, response: { privacyPolicy: "https://www.velvetfernsalon.com/privacy", maxEmailsPerDay: null, maxTextsPerDay: null, reviewQuarantineDays: 7 }, call: { method: "GET", path: "/reviews/settings/generation" } };
    case "invites.list":
      return { status: 200, response: { reviewInvites: [...S.invites].reverse() }, call: { method: "GET", path: "/reviewinvites", query: { limit: "50" } } };
    case "invites.create": {
      const body = (p.invites || []).map((i: any) => ({ entity: { id: ENTITY }, ...i }));
      const out = body.map((b: any, k: number) => ({ ...b, invitationUid: `inv-${Date.now()}-${k}`, type: String(b.contact).includes("@") ? "EMAIL" : "SMS", status: "PENDING" }));
      out.forEach((b: any) => S.invites.push({ ...b, status: "ACCEPTED", sent: new Date().toISOString() }));
      return { status: 201, response: out, call: { method: "POST", path: "/reviewinvites", body } };
    }
    case "posts.list":
      return { status: 200, response: { posts: S.posts }, call: { method: "GET", path: "/posts", query: { entityIds: ENTITY } } };
    case "posts.generate":
      return { status: 200, response: { text: postText(p.textPrompt || "", p.tone || "friendly") }, call: { method: "POST", path: "/posts/generatePostText", body: { textPrompt: p.textPrompt, entityIds: [ENTITY], publishers: p.publishers, tone: p.tone } } };
    case "posts.create": {
      const body = { entityIds: [ENTITY], publisher: p.publisher, text: p.text, photoUrls: p.photoUrls, clickthroughUrl: p.clickthroughUrl, topicType: p.topicType, postDate: p.postDate };
      const future = p.postDate && new Date(p.postDate).getTime() > Date.now();
      S.posts.unshift({ postId: `p${Date.now()}`, publishers: [p.publisher], text: p.text, photoUrls: p.photoUrls || [], postDate: p.postDate || new Date().toISOString(), entityPosts: [{ status: { status: future ? "POST_SCHEDULED" : "POST_SUCCEEDED" } }] });
      return { status: 200, response: { id: S.posts[0].postId }, call: { method: "POST", path: "/posts", body } };
    }
    case "social.eligibility":
      return { status: 200, response: { entities: ["GOOGLEMYBUSINESS", "FACEBOOK", "INSTAGRAM", "LINKEDIN", "TIKTOK"].map((publisher) => ({ publisher, status: "ELIGIBLE", entityId: ENTITY })) }, call: { method: "GET", path: "/social/eligibility", query: { entityIds: ENTITY } } };
    default:
      return { status: 400, response: { error: `Unknown op ${op}` }, call: { method: "POST", path: "/" } };
  }
}

export async function demoCall(op: string, params: Record<string, unknown>) {
  const t0 = Date.now();
  await new Promise((r) => setTimeout(r, 250 + Math.random() * 450));
  if (op === "config") return { ok: true, status: 200, data: { accountId: ACCOUNT, entityId: ENTITY, hasKey: true, passcodeRequired: false, demo: true } };
  const out = handle(op, params);
  const q = new URLSearchParams({ v: V, ...(out.call.query || {}) }).toString();
  const trace: Trace = { op, method: out.call.method, url: `${BASE}${out.call.path}?${q}&api_key=•••`, status: out.status, ms: Date.now() - t0, requestBody: out.call.body ?? null };
  const ok = out.status < 300;
  return { ok, status: out.status, data: { meta: { demo: true }, response: JSON.parse(JSON.stringify(out.response)) }, error: ok ? undefined : "Demo op failed", trace };
}
