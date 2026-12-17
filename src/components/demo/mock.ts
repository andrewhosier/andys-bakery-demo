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
  "https://a.mktgcdn.com/p/NRQeojrK58r0OjnC9q97lSRG-K3Yv_-C1pleqgKWKhg/422x388.png",
  "https://a.mktgcdn.com/p/2D_IAsR3-9g7yqTwmq--jdwmjeFnb5jaJ4S_o5NmbEs/390x358.png",
  "https://a.mktgcdn.com/p/2dgzscHBNCJupHodJYmmDsPko0sfoOjBNxEBec4_dzQ/372x364.png",
  "https://a.mktgcdn.com/p/Ba7qJI_gbChTnc9rsBM9CzzhXo6fKJcAtCRgCAmfEts/359x385.png",
  "https://a.mktgcdn.com/p/aq6sU4ndCSMIGT721WpfErhd7Rn4Fn8JG18i2nXqUjY/357x365.png",
];
const day = (s: string, e: string) => ({ openIntervals: [{ start: s, end: e }] });

function seed() {
  const y = new Date().getFullYear();
  return {
    entity: {
      name: "Andy's Bakery",
      address: { line1: "1 Rodney Street", city: "Kingston", region: "NY", postalCode: "12401", countryCode: "US" },
      addressHidden: false,
      closed: false,
      description:
        "Andy's Bakery is a neighborhood bakery in Kingston, NY, baking fresh bread, croissants, pies, cupcakes and custom celebration cakes every morning. Order ahead for pickup or delivery, book a table for weekend brunch, and join our rewards program to earn treats on every visit.",
      mainPhone: "+19177249988",
      emails: ["andy@andybakery.com"],
      websiteUrl: { url: "http://www.andybakery.com" },
      menuUrl: { url: "http://www.andybakery.com/menu" },
      orderUrl: { url: "http://www.andybakery.com/order" },
      reservationUrl: { url: "http://www.andybakery.com/reservation" },
      facebookPageUrl: "https://www.facebook.com/andysartisanbread/",
      instagramHandle: "andybakery",
      logo: { image: { url: "https://a.mktgcdn.com/p/FCbOVbvXoyeo1JDzv2A5u9d3XwhiyhO2nLBP8ZYm4fw/316x316.png" } },
      photoGallery: PHOTOS.map((url) => ({ image: { url } })),
      categories: { yext: ["1161", "1081"] },
      paymentOptions: ["VISA", "MASTERCARD", "APPLEPAY", "CASH"],
      products: ["Bread", "Cakes", "Buns"],
      services: [],
      priceRange: "ONE",
      yextDisplayCoordinate: { latitude: 41.909479, longitude: -74.0047268 },
      reviewGenerationUrl: "https://www.leavefeedback.app/tp/MlDb3Xm",
      hours: {
        monday: day("07:00", "18:00"),
        tuesday: day("07:00", "18:00"),
        wednesday: day("07:00", "18:00"),
        thursday: day("07:00", "18:00"),
        friday: day("07:00", "19:00"),
        saturday: day("08:00", "19:00"),
        sunday: day("08:00", "15:00"),
        holidayHours: [{ date: `${y}-12-25`, isClosed: true }],
      },
      frequentlyAskedQuestions: [] as { question: string; answer: string }[],
      meta: { id: ENTITY, uid: "2079187464", accountId: ACCOUNT, timestamp: iso(daysAgo(1, 9)), entityType: "location" },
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
      { id: 1693326995, rating: 5, authorName: "Peter G", content: "Love this shop!!!!", publisherId: "FIRSTPARTY", publisherDate: daysAgo(2, 16) },
      { id: 1693326708, rating: 1, authorName: "Petunia D", content: "Service wasn't the best; the wizard dropped a cake on my head.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(2, 15) },
      { id: 1693326339, rating: 3, authorName: "Kate S", content: "Was ok, but I'd like more bread options", publisherId: "GOOGLEMYBUSINESS", publisherDate: daysAgo(3, 11) },
      { id: 1693326117, rating: 5, authorName: "John N", content: "Amazing Bakery, great buns!", publisherId: "GOOGLEMYBUSINESS", publisherDate: daysAgo(4, 9) },
      { id: 1693325001, rating: 4, authorName: "Rosa M", content: "Best sourdough in Kingston. A little pricey but worth it.", publisherId: "YELP", publisherDate: daysAgo(6, 12), comments: [{ id: 91, authorRole: "BUSINESS_OWNER", content: "Thanks Rosa! Our sourdough takes 36 hours, so we're glad you think it's worth it." }] },
      { id: 1693325002, rating: 5, authorName: "Dev P", content: "Ordered a custom birthday cake and it was perfect. Kids loved it.", publisherId: "FACEBOOK", publisherDate: daysAgo(9, 18), comments: [{ id: 92, authorRole: "BUSINESS_OWNER", content: "Happy birthday to your little one, Dev! Thanks for choosing us." }] },
      { id: 1693325003, rating: 2, authorName: "Mark T", content: "Waited 20 minutes for a coffee on Saturday morning.", publisherId: "GOOGLEMYBUSINESS", publisherDate: daysAgo(12, 10), comments: [{ id: 93, authorRole: "BUSINESS_OWNER", content: "Sorry Mark, Saturday mornings got busier than we planned for. We've added a second barista." }] },
      { id: 1693325004, rating: 5, authorName: "Lena K", content: "The almond croissants are unreal.", publisherId: "FIRSTPARTY", publisherDate: daysAgo(15, 8), comments: [{ id: 94, authorRole: "BUSINESS_OWNER", content: "Thank you Lena! They're a weekend favourite." }] },
    ] as any[],
    rules: [] as any[],
    invites: [
      { invitationUid: "inv-1", firstName: "Chris", lastName: "Wall", contact: "chris.wall@example.com", status: "REVIEWED", sent: iso(daysAgo(5)) },
      { invitationUid: "inv-2", firstName: "Nina", lastName: "Ortiz", contact: "+18455550110", status: "CLICKED", sent: iso(daysAgo(4)) },
      { invitationUid: "inv-3", firstName: "Ben", lastName: "Sato", contact: "ben.sato@example.com", status: "OPENED", sent: iso(daysAgo(3)) },
    ] as any[],
    posts: [
      { postId: "p1", publishers: ["FIRSTPARTY"], text: "Fresh from the oven and ready to make your day! Our bread is baked every morning with the finest ingredients. Perfectly crusty on the outside, soft on the inside.", photoUrls: [PHOTOS[0]], postDate: iso(daysAgo(3, 14)), entityPosts: [{ status: { status: "POST_SUCCEEDED" } }] },
      { postId: "p2", publishers: ["GOOGLEMYBUSINESS"], text: "Craving something sweet? Swing by Andy's Bakery for the freshest, most delicious baked goods in town. From pastries to artisan bread, we've got something for everyone.", photoUrls: [PHOTOS[1]], postDate: iso(daysAgo(8, 13)), entityPosts: [{ status: { status: "POST_SUCCEEDED" } }] },
      { postId: "p3", publishers: ["INSTAGRAM"], text: "Rise and shine, bread lovers! There's nothing quite like the aroma of freshly baked bread to start your day off right.", photoUrls: [PHOTOS[2]], postDate: iso(daysAgo(12, 9)), entityPosts: [{ status: { status: "POST_SUCCEEDED" } }] },
      { postId: "p4", publishers: ["FACEBOOK"], text: "Holiday pie orders are open! Apple, pecan and pumpkin, ready for pickup from Dec 22.", photoUrls: [PHOTOS[3]], postDate: iso(daysAgo(16, 11)), entityPosts: [{ status: { status: "POST_SUCCEEDED" } }] },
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
  const topic = /\b(croissant|bread|sourdough|bun|cake|pie|coffee|brunch|cupcake)s?\b/i.exec(content)?.[0]?.toLowerCase();
  if (rating >= 4) return `Thank you so much, ${first}! We're thrilled you enjoyed ${topic ? `the ${topic}` : "your visit"}. See you again soon at ${business}.`;
  if (rating === 3) return `Thanks for the honest feedback, ${first}. ${topic ? `We hear you on the ${topic}, and ` : ""}we're always working to improve. Ask for Andy next time you're in and tell us what would make it five stars.`;
  return `${first}, we're so sorry about your visit. That's not the experience we want anyone to have at ${business}. Please email andy@andybakery.com so we can make it right.`;
}

function postText(prompt: string, tone: string) {
  const p = prompt.replace(/\s+/g, " ").trim().replace(/\.$/, "");
  const open = tone === "playful" ? "Psst, bread lovers!" : tone === "professional" ? "An update from Andy's Bakery:" : tone === "luxurious" ? "Something special is waiting at Andy's Bakery." : "Hello, Kingston!";
  return `${open} ${p}. Come see us at 1 Rodney Street, or order ahead at andybakery.com.`;
}

function handle(op: string, p: any): Out {
  const E = S.entity;
  switch (op) {
    case "entity.get":
      return { status: 200, response: E, call: { method: "GET", path: `/entities/${ENTITY}` } };
    case "entity.update": {
      Object.assign(E, p.fields || {});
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
    case "genSettings.get":
      return { status: 200, response: { maxContactFrequencyDays: 30, maxDailyEmails: 100 }, call: { method: "GET", path: "/reviews/settings/generation" } };
    case "invites.list":
      return { status: 200, response: { reviewInvites: [...S.invites].reverse() }, call: { method: "GET", path: "/reviewinvites", query: { limit: "50" } } };
    case "invites.create": {
      const body = (p.invites || []).map((i: any) => ({ entity: { id: ENTITY }, ...i }));
      body.forEach((b: any, k: number) => S.invites.push({ invitationUid: `inv-${Date.now()}-${k}`, firstName: b.firstName, lastName: b.lastName, contact: b.contact, status: "SENT", sent: new Date().toISOString() }));
      return { status: 200, response: { invitations: body.length }, call: { method: "POST", path: "/reviewinvites", body } };
    }
    case "posts.list":
      return { status: 200, response: { posts: S.posts }, call: { method: "GET", path: "/posts", query: { entityIds: ENTITY, limit: "50" } } };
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
