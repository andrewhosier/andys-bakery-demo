// "How it's built" notes for every card and number in the portal.
// Each entry says how the value is produced, the Management API call(s) behind it
// (paths are relative to https://api.yextapis.com/v2/accounts/{accountId}, all take ?v=YYYYMMDD),
// and the Yext MCP tool(s) an agent would use for the same thing.

export type HintSpec = {
  how: string;
  rest?: { m: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; p: string; n?: string }[];
  mcp?: { t: string; a?: string; n?: string }[];
};

const ENTITY = "AndyBK";
const ACCT = "4945323";
const ED = `"startDate": "2026-11-01", "endDate": "2026-12-20"`;

export const HINTS: Record<string, HintSpec> = {
  // ---------------- Overview ----------------
  "home.rating": {
    how: "Average of the rating field across all reviews for the entity, computed in the browser.",
    rest: [
      { m: "GET", p: "/reviews?limit=50", n: "Page with pageToken; average `rating`." },
      { m: "POST", p: "/analytics/reports", n: `{ "metrics": ["AVERAGE_RATING"], "dimensions": ["MONTHS"], "filters": { ${ED} } }`},
    ],
    mcp: [
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["averageRating", "newReviews"] } }`, n: "Metric view reviews." },
      { t: "reviews__listReviews", a: `{ account_id: ${ACCT} }` },
    ],
  },
  "home.awaiting": {
    how: "Reviews with no owner comment yet.",
    rest: [{ m: "GET", p: "/reviews?awaitingResponse=REVIEW", n: "Response count = reviews waiting for an owner reply." }],
    mcp: [{ t: "reviews__listReviews", a: `{ account_id: ${ACCT}, awaiting_response: true }` }],
  },
  "home.listings": {
    how: "Listings with status LIVE out of all publishers for the location.",
    rest: [{ m: "GET", p: `/listings/listings?locationIds=${ENTITY}&limit=100` }],
    mcp: [
      { t: "listings__listListings", a: `{ path: { externalBusinessId: "5554655" }, query: { limit: 100, statuses: "LIVE" } }` },
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["listingsLive"] } }`, n: "Metric view listingsHealth, for a trend." },
    ],
  },
  "home.completeness": {
    how: "How many of 16 key profile fields (description, hours, photos, links, FAQs…) have a value.",
    rest: [{ m: "GET", p: `/entities/${ENTITY}`, n: "Check each field for a non-empty value." }],
    mcp: [
      { t: "entities__getEntity", a: `{ path: { entityId: "${ENTITY}", externalBusinessId: "5554655" } }` },
      { t: "entities__getEntityTypeSchema", n: "Lists every field the location type supports." },
    ],
  },
  "home.holiday": {
    how: "The next date in hours.holidayHours on or after today.",
    rest: [{ m: "GET", p: `/entities/${ENTITY}?fields=hours` }],
    mcp: [{ t: "entities__getEntity", a: `{ path: { entityId: "${ENTITY}" }, query: { fields: "hours" } }` }],
  },
  "home.posts": {
    how: "Count of social posts for the entity.",
    rest: [{ m: "GET", p: `/posts?entityIds=${ENTITY}` }],
    mcp: [
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["socialEntityPostCount"] } }`, n: "Metric view socialPosts: counts by network and status." },
      { t: "actions__ListPendingActions", a: `{ parent: "accounts/${ACCT}", action_types: ["SOCIAL__AUTOPILOT_CREATE_POST"] }`, n: "Posts proposed for approval." },
    ],
  },
  "home.scout": {
    how: "How often the salon outranks nearby competitors in AI answers, from Scout. Sample until Scout scans this account.",
    rest: [
      { m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_AI_WIN_RATE"], "dimensions": ["WEEKS"], "filters": { ${ED}, "entityIds": ["${ENTITY}"] } }` },
      { m: "GET", p: "/analytics/catalog", n: "Confirms which Scout metrics this account can report on." },
    ],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiWinRate"] } }`, n: "Metric view scoutMarketPerformance." }],
  },

  "home.walkthrough": {
    how: "Static list of the five asks from Nick's email, linking to each section.",
    mcp: [{ t: "(none)", n: "Navigation only; each section has its own calls." }],
  },
  "home.reviews": {
    how: "Newest four reviews by review date.",
    rest: [{ m: "GET", p: "/reviews?limit=4", n: "Newest first by publisher date." }],
    mcp: [{ t: "reviews__listReviews", a: `{ account_id: ${ACCT}, page_size: 4 }` }],
  },
  "home.recentPosts": {
    how: "Newest three posts with publisher, status and first photo.",
    rest: [{ m: "GET", p: `/posts?entityIds=${ENTITY}`, n: "Newest first; status is entityPosts[0].status.status." }],
  },
  "home.arch": {
    how: "The browser calls a Pages serverless function; the function adds the API key and calls Yext.",
    rest: [{ m: "POST", p: "/api/yext  (this site)", n: "Body { op, params }. See src/functions/http/api/yext.ts." }],
    mcp: [{ t: "Yext MCP connector", n: "Same account, for agents: reads, analysis and Action Center approvals." }],
  },

  // ---------------- Business info ----------------
  "biz.basics": {
    how: "Name, description and closed status are fields on the location entity. Save sends only the changed fields.",
    rest: [
      { m: "GET", p: `/entities/${ENTITY}?fields=name,description,closed` },
      { m: "PUT", p: `/entities/${ENTITY}`, n: `{ "name": "…", "description": "…", "closed": false }` },
    ],
    mcp: [{ t: "entities__getEntity", a: `{ path: { entityId: "${ENTITY}" }, query: { fields: "name,description,closed" } }`, n: "Read only; writes go through REST." }],
  },
  "biz.contact": {
    how: "mainPhone, alternatePhone, emails[] and websiteUrl.url on the entity. Phones are stored in E.164 (+1…).",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "mainPhone": "+19177249988", "emails": ["hello@…"], "websiteUrl": { "url": "https://…" } }` }],
    mcp: [{ t: "entities__getEntity", a: `{ path: { entityId: "${ENTITY}" }, query: { fields: "mainPhone,emails,websiteUrl" } }` }],
  },
  "biz.address": {
    how: "The address object is replaced as a whole; addressHidden hides the street line on listings.",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "address": { "line1", "city", "region", "postalCode", "countryCode" }, "addressHidden": false }` }],
    mcp: [{ t: "listings__ListListingAccuracy", a: `{ business_id: ${ACCT}, entity_ids: ["${ENTITY}"], field_names: ["ADDRESS"] }`, n: "Check the new address landed per publisher." }],
  },
  "biz.hours": {
    how: "hours holds the seven days plus holidayHours[]; it is replaced as a whole, so send it complete.",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "hours": { "monday": { "openIntervals": [{ "start": "09:00", "end": "19:00" }] }, …, "holidayHours": [{ "date": "2026-12-25", "isClosed": true }] }, "additionalHoursText": "…" }` }],
    mcp: [
      { t: "entities__getEntity", a: `{ path: { entityId: "${ENTITY}" }, query: { fields: "hours,additionalHoursText" } }` },
      { t: "listings__ListListingAccuracy", a: `{ business_id: ${ACCT}, entity_ids: ["${ENTITY}"], field_names: ["HOURS"] }` },
    ],
  },
  "biz.links": {
    how: "menuUrl, orderUrl and reservationUrl are { url, displayUrl } objects; social fields are plain strings.",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "reservationUrl": { "url": "https://…/book" }, "instagramHandle": "velvetfernsalon", "facebookPageUrl": "https://…" }` }],
    mcp: [{ t: "entities__getEntity", a: `{ path: { entityId: "${ENTITY}" }, query: { fields: "menuUrl,orderUrl,reservationUrl,facebookPageUrl,instagramHandle,twitterHandle" } }` }],
  },
  "biz.offerings": {
    how: "products and services are string lists; paymentOptions uses Yext enum values (VISA, APPLEPAY, CASH…).",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "services": ["Balayage", …], "paymentOptions": ["VISA", "APPLEPAY"] }` }],
    mcp: [{ t: "entities__getEntityTypeSchema", n: "Lists allowed paymentOptions values." }],
  },
  "biz.preview": {
    how: "Drawn in the browser from the unsaved form, to show how the listing will read. No API call.",
    mcp: [{ t: "listings__listListings", a: `{ query: { limit: 100, locationIds: "${ENTITY}", publisherIds: "GOOGLEMYBUSINESS" } }`, n: "Links to the real Google listing once it is LIVE." }],
  },
  "biz.propagation": {
    how: "After a save, each LIVE publisher is shown updating. Live, confirm with listing status and accuracy (demo timing is simulated).",
    rest: [
      { m: "GET", p: `/listings/listings?locationIds=${ENTITY}&publisherIds=GOOGLEMYBUSINESS,APPLE,YELP` },
      { m: "GET", p: `/listings/accuracy?entityId=${ENTITY}`, n: "One entity per call; add publisherIds to narrow." },
    ],
    mcp: [{ t: "listings__ListListingAccuracy", a: `{ business_id: ${ACCT}, entity_ids: ["${ENTITY}"] }` }],
  },

  // ---------------- Listings ----------------
  "lst.total": { how: "All publishers returned for the location.", rest: [{ m: "GET", p: `/listings/listings?locationIds=${ENTITY}&limit=100` }], mcp: [{ t: "listings__listListings", a: `{ query: { limit: 100, locationIds: "${ENTITY}" } }` }] },
  "lst.synced": { how: "Listings with status LIVE.", rest: [{ m: "GET", p: `/listings/listings?locationIds=${ENTITY}&statuses=LIVE` }], mcp: [{ t: "listings__listListings", a: `{ query: { limit: 100, locationIds: "${ENTITY}", statuses: "LIVE" } }` }] },
  "lst.action": { how: "WAITING_ON_CUSTOMER plus UNAVAILABLE; statusDetails says what to do.", rest: [{ m: "GET", p: `/listings/listings?statuses=WAITING_ON_CUSTOMER,UNAVAILABLE` }], mcp: [{ t: "listings__listListings", a: `{ query: { limit: 100, locationIds: "${ENTITY}", statuses: "WAITING_ON_CUSTOMER,UNAVAILABLE" } }` }] },
  "lst.processing": { how: "WAITING_ON_PUBLISHER plus WAITING_ON_YEXT.", rest: [{ m: "GET", p: `/listings/listings?statuses=WAITING_ON_PUBLISHER,WAITING_ON_YEXT` }], mcp: [{ t: "listings__listListings", a: `{ query: { limit: 100, locationIds: "${ENTITY}", statuses: "WAITING_ON_PUBLISHER,WAITING_ON_YEXT" } }` }] },
  "lst.optedout": { how: "Publishers the location is not enrolled in.", rest: [{ m: "GET", p: `/listings/listings?statuses=OPTED_OUT` }, { m: "PUT", p: `/listings/listings/optin?locationIds=${ENTITY}&publisherIds=YELP`, n: "Listings: Opt In." }], mcp: [{ t: "listings__listListings", a: `{ query: { limit: 100, locationIds: "${ENTITY}", statuses: "OPTED_OUT" } }` }] },
  "lst.key": { how: "Status for Google, Apple, Yelp, Facebook, Bing and ChatGPT picked out of the full list.", rest: [{ m: "GET", p: `/listings/listings?locationIds=${ENTITY}&publisherIds=GOOGLEMYBUSINESS,APPLE,YELP,FACEBOOK,BING,OPENAI` }], mcp: [{ t: "listings__listPublishers", n: "Publisher names and capabilities." }, { t: "publisher_disruptions__ListPublisherDisruptions", n: "Known outages at a publisher." }] },
  "lst.table": { how: "Every publisher with status, reason and live URL.", rest: [{ m: "GET", p: `/listings/listings?locationIds=${ENTITY}`, n: "statusDetails[].unavailableReasonType explains UNAVAILABLE." }, { m: "GET", p: `/listings/duplicates?locationIds=${ENTITY}`, n: "Duplicates Yext can suppress." }], mcp: [{ t: "listings__listListings" }, { t: "listings__listDuplicates" }] },

  // ---------------- Reviews ----------------
  "rev.total": { how: "Count of reviews for the account.", rest: [{ m: "GET", p: "/reviews?limit=50", n: "Response includes count." }, { m: "POST", p: "/analytics/reports", n: `{ "metrics": ["NEW_REVIEWS"], "dimensions": ["MONTHS"] }` }], mcp: [{ t: "reviews__listReviews", a: `{ account_id: ${ACCT} }` }, { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["newReviews", "reviewResponseRate"] } }` }] },
  "rev.avg": { how: "Average rating across reviews.", rest: [{ m: "GET", p: "/reviews?limit=50" }, { m: "POST", p: "/analytics/reports", n: `{ "metrics": ["AVERAGE_RATING"], "dimensions": ["MONTHS"] }` }], mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["averageRating"] } }` }, { t: "reviews__listReviewThemes", n: "What people praise or complain about." }] },
  "rev.awaiting": { how: "Reviews with no owner reply.", rest: [{ m: "GET", p: "/reviews?publisherIds=FIRSTPARTY&awaitingResponse=REVIEW", n: "Only reviews still waiting for an owner reply." }], mcp: [{ t: "reviews__listReviews", a: `{ account_id: ${ACCT}, awaiting_response: true }` }] },
  "rev.queue": { how: "Drafts waiting for a person in this portal's own queue. With native workflow rules, Yext keeps the queue instead, as approval tasks.", rest: [{ m: "POST", p: "/reviews/{reviewId}/generateComment", n: "Where each draft comes from." }, { m: "GET", p: "/workflowRules", n: "Rules that create approval tasks in Yext." }], mcp: [{ t: "actions__ListPendingActions", a: `{ parent: "accounts/${ACCT}", action_types: ["REVIEWS__GENERATED_REVIEW_RESPONSE"] }`, n: "Approval tasks waiting in Yext." }] },
  "rev.new": { how: "Creates a first-party review on the entity, to trigger the flow on stage.", rest: [{ m: "POST", p: "/reviews", n: `{ "entityId": "${ENTITY}", "authorName": "…", "rating": 2, "content": "…", "status": "LIVE" }` }], mcp: [{ t: "reviews__getReview", n: "Read it back once created." }] },
  "rev.policy": { how: "Autopilot drafts every new review with Yext AI, posts 4–5★ replies and queues 1–3★. 'Make it native' creates the same policy as Yext workflow rules.", rest: [{ m: "GET", p: "/reviews?publisherIds=FIRSTPARTY&awaitingResponse=REVIEW", n: "New reviews to process." }, { m: "POST", p: "/reviews/{reviewId}/generateComment" }, { m: "POST", p: "/reviews/{reviewId}/comments", n: `{ "content": "…", "visibility": "PUBLIC" }` }], mcp: [{ t: "reviews__listReviews", a: `{ account_id: ${ACCT}, awaiting_response: true, min_rating: 4 }`, n: "Positive reviews to auto-reply." }] },
  "rev.rules": { how: "Two Review Workflow Rules: positive reviews get a Yext AI reply that publishes itself; the rest get a draft that waits for the approver in Yext. filterCriteria is CEL on reviewresponse.review, with decimal ratings (4.0).", rest: [{ m: "POST", p: "/workflowRules", n: `{ "displayName": "Auto-reply to 4–5★", "enabled": true, "ruleType": "GENERATIVE_REVIEW_RESPONSE", "domainConfiguration": { "ruleApplication": "NEW_REVIEWS", "filterCriteria": "reviewresponse.review.rating >= 4.0", "autoPublishGenerativeResponse": true } }` }, { m: "GET", p: "/workflowRules" }, { m: "DELETE", p: "/workflowRules/{workflowRuleId}" }], mcp: [{ t: "actions__ListPendingActions", a: `{ parent: "accounts/${ACCT}", action_types: ["REVIEWS__GENERATED_REVIEW_RESPONSE"] }`, n: "The approval tasks the rules create. Rules themselves are REST only." }] },
  "rev.approval": { how: "Approve & post sends the edited draft as the public owner reply.", rest: [{ m: "POST", p: "/reviews/{reviewId}/comments", n: `{ "content": "…", "visibility": "PUBLIC" }` }], mcp: [{ t: "reviews__getReview", a: `{ account_id: ${ACCT}, review_id: 1774919600, response_attempt_name: "" }`, n: "Check detail.publishedResponse after posting." }] },
  "rev.inbox": { how: "All reviews with publisher, rating, text and any owner reply. Respond writes a reply; AI Suggest drafts one.", rest: [{ m: "GET", p: "/reviews?limit=50" }, { m: "POST", p: "/reviews/{reviewId}/generateComment" }, { m: "POST", p: "/reviews/{reviewId}/comments" }], mcp: [{ t: "reviews__listReviews", n: "Check canRespond before offering a reply." }, { t: "reviews__getReview" }] },

  // ---------------- Review requests ----------------
  "gen.upload": { how: "The file is parsed in the browser, then the review-request agent (a Pages function) decides who to ask. In production Meevo's 'appointment completed' event replaces the upload.", rest: [{ m: "POST", p: "/api/agent  (this site)", n: `{ "task": "plan-invites", "rows": [...] }` }, { m: "GET", p: "/reviews/settings/generation", n: "Send limits to respect." }], mcp: [{ t: "reviews__getReviewInvitationCandidates", a: `{ account_id: ${ACCT}, entity_id: 2079187464 }`, n: "Read-only check of which entity to ask for." }] },
  "gen.send": { how: "Yext sends: approved rows go to Yext, which emails or texts them from your review-generation templates (needs a privacy policy in settings). Meevo sends: each message carries the salon's Yext review link and goes out from Meevo's own messaging.", rest: [{ m: "POST", p: "/reviewinvites", n: `[{ "entity": { "id": "${ENTITY}" }, "firstName": "…", "lastName": "…", "contact": "…", "title": "…" }]` }, { m: "GET", p: "/reviews/settings/generation", n: "privacyPolicy must be set, or every invite is REJECTED." }, { m: "GET", p: `/entities/${ENTITY}?fields=reviewGenerationUrl`, n: "The link for Meevo-sent messages." }], mcp: [{ t: "consumer_feedback__listReviewInvitations", a: `{ business_id: ${ACCT}, view: "RECORDS" }`, n: "Confirm what was sent. Sending itself is REST only." }] },
  "gen.recent": { how: "Invitations Yext has sent, with status (pending, accepted, opened, clicked, reviewed).", rest: [{ m: "GET", p: "/reviewinvites?limit=50" }], mcp: [{ t: "consumer_feedback__listReviewInvitations", a: `{ business_id: ${ACCT}, view: "RECORDS" }` }, { t: "consumer_feedback__listReviewInvitations", a: `{ business_id: ${ACCT}, view: "SUMMARY" }`, n: "Funnel totals." }] },

  // ---------------- Posts ----------------
  "post.stats": { how: "Counts by entityPosts[0].status.status: POST_SUCCEEDED, POST_SCHEDULED, POST_FAILED.", rest: [{ m: "GET", p: `/posts?entityIds=${ENTITY}` }] },
  "post.compose": { how: "Yext AI writes the text; the portal adds an approval step; then the post is created or scheduled.", rest: [{ m: "GET", p: `/social/eligibility?entityIds=${ENTITY}`, n: "Which networks this location can post to." }, { m: "POST", p: "/posts/generatePostText", n: `{ "textPrompt": "…", "entityIds": ["${ENTITY}"], "publishers": ["GOOGLEMYBUSINESS"], "tone": "friendly" }` }, { m: "POST", p: "/posts", n: `{ "entityIds": ["${ENTITY}"], "publisher": "INSTAGRAM", "text": "…", "photoUrls": [...], "postDate": "…" }` }], mcp: [{ t: "actions__ListPendingActions", a: `{ parent: "accounts/${ACCT}", action_types: ["SOCIAL__AUTOPILOT_CREATE_POST"] }` }, { t: "reviews__listReviews", a: `{ account_id: ${ACCT}, min_rating: 5 }`, n: "5★ reviews to turn into posts." }] },
  "post.preview": { how: "Drawn in the browser from the draft; photos come from the entity's photoGallery.", rest: [{ m: "GET", p: `/entities/${ENTITY}?fields=photoGallery,logo` }], mcp: [{ t: "entities__getEntity", a: `{ path: { entityId: "${ENTITY}" }, query: { fields: "photoGallery" } }` }] },
  "post.list": { how: "All posts with publisher, date, status and photo; filter pills filter by publisher.", rest: [{ m: "GET", p: `/posts?entityIds=${ENTITY}&publishers=INSTAGRAM`, n: "publishers filters by network; omit for all." }, { m: "GET", p: "/entityPosts/{entityPostId}/comments", n: "Comments on a post." }], mcp: [{ t: "actions__ListPendingActions", a: `{ parent: "accounts/${ACCT}", action_types: ["SOCIAL__SOCIAL_COMMENT"] }`, n: "Comments waiting for a reply." }] },

  // ---------------- Scout ----------------
  // All Scout numbers come from the Analytics API (POST /analytics/reports with SCOUT_* metrics)
  // or the MCP analytics tools (analytics__QueryMetrics on the Scout metric views).
  "scout.summary": {
    how: "One-paragraph read-out of the month, written by an agent from the numbers on this page.",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_OVERALL_HEAD_TO_HEAD_WIN_RATE", "SCOUT_SERP_WIN_RATE", "SCOUT_AI_WIN_RATE"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "entityIds": ["${ENTITY}"] } }`}],
    mcp: [
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutSerpWinRate", "scoutAiWinRate"] } }`, n: "Metric view scoutMarketPerformance." },
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutUniqueAiSearches"] } }`, n: "Metric view aiAnswers: AI search count." },
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutUniqueSearches"] } }`, n: "Metric view scoutSearchResults: Google search count." },
    ],
  },

  "scout.overall": {
    how: "How often you outrank competitors where you both appear, on Google and in AI answers combined. The metric has no week dimension, so each point on the trend line is one query with a date filter.",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_OVERALL_HEAD_TO_HEAD_WIN_RATE"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "entityIds": ["${ENTITY}"] } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutOverallHeadToHeadWinRateByLocation"], where: "date BETWEEN '2026-11-16' AND '2026-12-15'" } }`, n: "Run once per period for the trend line." }],
  },

  "scout.googlewin": {
    how: "Share of Google searches where you rank above a tracked competitor.",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_SERP_WIN_RATE"], "dimensions": ["WEEKS"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "entityIds": ["${ENTITY}"] } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutSerpWinRate"], dimension_ids: ["week"], date_range: { period: "WEEKS", period_count: 6 } } }`, n: "Metric view scoutMarketPerformance; one row per week." }],
  },

  "scout.aiwin": {
    how: "Share of AI answers where you're ranked above a tracked competitor.",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_AI_WIN_RATE"], "dimensions": ["WEEKS"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "entityIds": ["${ENTITY}"] } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiWinRate"], dimension_ids: ["week"], date_range: { period: "WEEKS", period_count: 6 } } }`, n: "Metric view scoutMarketPerformance; one row per week." }],
  },

  "scout.h2h": {
    how: "Wins, losses and ties against each competitor where you both appear.",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_OVERALL_HEAD_TO_HEAD_WIN_COUNT", "SCOUT_OVERALL_HEAD_TO_HEAD_LOST_COUNT", "SCOUT_OVERALL_HEAD_TO_HEAD_TIE_COUNT", "SCOUT_OVERALL_HEAD_TO_HEAD_WIN_RATE"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "entityIds": ["${ENTITY}"] } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutOverallHeadToHeadWinCountByLocation", "scoutOverallHeadToHeadLostCountByLocation", "scoutOverallHeadToHeadTieCountByLocation", "scoutOverallHeadToHeadWinRateByLocation"], dimension_ids: ["brandName"] } }`, n: "Metric view scoutHeadToHeadByLocation: one row per competitor." }],
  },

  "scout.recs": {
    how: "Scout's recommended fixes. Each button opens the section that makes the change, or writes it straight to the Knowledge Graph.",
    rest: [
      { m: "PUT", p: `/entities/${ENTITY}`, n: "FAQ fix: { frequentlyAskedQuestions: [{ question, answer }] }" },
      { m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_NEW_REVIEWS_PER_MONTH", "SCOUT_AGE_OF_LAST_BUSINESS_HOURS_UPDATE_BY_OWNER_DAYS", "SCOUT_HAS_LOCAL_LANDING_PAGE"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15" } }` },
    ],
    mcp: [{ t: "actions__ListPendingActions", a: `{ parent: "accounts/${ACCT}" }`, n: "Recommendations as approvable actions in Action Center." }, { t: "actions__ListGroupedActions", n: "Grouped the way Scout shows them." }],
  },
  "scout.googlesum": {
    how: "How many Google searches Scout ran, and for which keywords. Not in the Scout Data Dictionary for the Analytics API, so use MCP for this card.",
    rest: [],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutUniqueSearches"], dimension_ids: ["keyword"] } }`, n: "Metric view scoutSearchResults." }],
  },

  "scout.rankdist": {
    how: "Your Google rank on each keyword, bucketed in the page (top 3, 4–10, 11–20, over 20).",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_GOOGLE_RANK"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "entityIds": ["${ENTITY}"], "keyword": ["hair salon near me"] } }`}],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutGoogleRank"], dimension_ids: ["keyword", "businessName"] } }`, n: "Metric view scoutSearchResults: your rank and each competitor's, per keyword." }],
  },

  "scout.keywords": {
    how: "Win rate, your rank and the top competitor for each keyword. Click a card to see its Google results below.",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_SERP_WIN_RATE", "SCOUT_GOOGLE_RANK"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "entityIds": ["${ENTITY}"], "keyword": ["hair salon near me"] } }` }],
    mcp: [
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutSerpWinRate"], dimension_ids: ["keyword"] } }`, n: "Metric view scoutMarketPerformance." },
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutGoogleRank"], dimension_ids: ["keyword", "businessName"], order_by: "scoutGoogleRank" } }`, n: "Top competitor = lowest rank that isn't you." },
    ],
  },

  "scout.serp": {
    how: "Google local results for the selected keyword, and the profile signals you're behind on.",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_GOOGLE_RANK", "SCOUT_RATING", "SCOUT_REVIEW_COUNT", "SCOUT_NEW_REVIEWS_PER_MONTH", "SCOUT_AVG_REVIEW_RESPONSE_TIME_IN_DAYS_LAST_12_MONTHS", "SCOUT_MOST_RECENT_POST_AGE_DAYS", "SCOUT_LISTINGS_ACCURACY"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "keyword": ["hair salon near me"] } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutGoogleRank", "scoutRating", "scoutReviewCount", "scoutNewReviewsPerMonth", "scoutAvgReviewResponseDaysLast12Months", "scoutMostRecentPostAgeDays", "scoutListingsAccuracy"], dimension_ids: ["keyword", "businessName"], where: "keyword = 'hair salon near me'" } }`, n: "Metric view scoutSearchResults: one row per business." }],
  },

  "scout.aisum": {
    how: "How many AI searches Scout ran across models. Not in the Scout Data Dictionary for the Analytics API, so use MCP for this card.",
    rest: [],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutUniqueAiSearches"], dimension_ids: ["source"] } }`, n: "Metric view aiAnswers." }],
  },

  "scout.airank": {
    how: "Your position in the AI answer for each keyword, bucketed in the page. Unranked counts as 'not named'.",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_AI_RANK_SCORE"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "entityIds": ["${ENTITY}"], "keyword": ["hair salon near me"] } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiAnswerRankWithUnranked"], dimension_ids: ["keyword"], where: "isMe = TRUE" } }`, n: "Metric view aiVisibility; unranked results count as rank 11." }],
  },

  "scout.sentiment": {
    how: "Positive, neutral and negative mentions of the salon in AI answers. Not in the Scout Data Dictionary for the Analytics API, so use MCP for this card.",
    rest: [],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutPositiveMentionCount", "scoutNeutralMentionCount", "scoutNegativeMentionCount"] } }`, n: "Metric view aiAnswers." }, { t: "scout__GetBrandSentimentSnippetsExport", n: "The sentences behind each mention (the summary line under the bars)." }],
  },

  "scout.citations": {
    how: "Which kinds of sources AI cites when it answers about the salon. Not in the Scout Data Dictionary for the Analytics API, so use MCP for this card.",
    rest: [],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiCitationCount"], dimension_ids: ["citationClassification", "isMyBrand"] } }`, n: "Metric view aiCitations; isMyBrand marks sources you control." }, { t: "scout__GetAICitationsExport", n: "The cited pages themselves." }],
  },

  "scout.models": {
    how: "Win rate, citations and sentiment for each AI model. The per-model split uses the MCP source dimension.",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_AI_WIN_RATE"], "filters": { "startDate": "2026-11-16", "endDate": "2026-12-15", "entityIds": ["${ENTITY}"] } }`}],
    mcp: [
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiWinRate", "scoutAiCitationCount", "scoutPositiveMentionCount", "scoutNeutralMentionCount", "scoutNegativeMentionCount"], dimension_ids: ["source"] } }`, n: "source = SEARCH_GPT, ANTHROPIC_CLAUDE, GEMINI, GOOGLE_AI_OVERVIEW, PERPLEXITY…" },
    ],
  },

  "scout.prompts": {
    how: "Each row is a tracked keyword asked as a question. Your position comes from your AI rank; 'named first' is whoever holds rank 1. Not in the Scout Data Dictionary for the Analytics API, so use MCP for this card.",
    rest: [],
    mcp: [
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiAnswerRankWithUnranked"], dimension_ids: ["keyword"], where: "isMe = TRUE" } }`, n: "Your position per keyword (11 = not named)." },
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiLocationCount"], dimension_ids: ["keyword", "businessName"], where: "aiRank = 1" } }`, n: "Who is named first per keyword." },
    ],
  },


  // ---------------- Pages ----------------
  "pages.loop": { how: "Signal, recommendation, approval, Knowledge Graph write, page rebuild, measurement. Every step uses public endpoints.", rest: [{ m: "POST", p: "/analytics/reports", n: "Scout signal and, later, the win rate it moved." }, { m: "PUT", p: `/entities/${ENTITY}`, n: "The approved fix." }], mcp: [{ t: "actions__ListPendingActions", a: `{ parent: "accounts/${ACCT}", action_types: ["PAGES__SCOUT_OPPORTUNITY"] }`, n: "Scout's own page recommendations." }] },
  "pages.signals": { how: "Scout's website checks for the salon and the #1 competitor (sample data). Scout reads the website linked from the Google profile.", rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_HAS_LOCAL_LANDING_PAGE", "SCOUT_HAS_LOCAL_BUSINESS_SCHEMA", "SCOUT_HAS_CITY_AND_STATE_IN_TITLE", "SCOUT_IS_RESPONSIVE", "SCOUT_HTTP_REQUEST_LOAD_TIME_MILLISECONDS", "SCOUT_HAS_GMB_PHONE"], "filters": { ${ED}, "entityIds": ["${ENTITY}"] } }` }], mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutHasLocalLandingPage", "scoutHasLocalBusinessSchema", "scoutHasCityAndStateInTitle", "scoutIsResponsive", "scoutHttpRequestLoadTimeMilliseconds", "scoutHasGmbPhone"], dimension_ids: ["businessName"] } }`, n: "Metric view scoutSearchResults. Validated against the account." }] },
  "pages.recs": { how: "Each card shows the signal, why it matters, what it affects and the Knowledge Graph field it writes. Approve on the FAQ and featured-message cards is a real Knowledge Graph write.", rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "frequentlyAskedQuestions": [...] } or { "featuredMessage": { "description": "…", "url": "…" } }` }], mcp: [{ t: "actions__ListPendingActions", a: `{ parent: "accounts/${ACCT}", action_types: ["PAGES__SCOUT_OPPORTUNITY"] }` }, { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiAnswerRankWithUnranked"], dimension_ids: ["keyword"], where: "isMe = TRUE" } }`, n: "AI questions the salon isn't named in, for the FAQ card." }] },
  "pages.preview": { how: "Rendered from the live entity, as a Pages location template would (stream on the entity, rebuilt on change).", rest: [{ m: "GET", p: `/entities/${ENTITY}?fields=name,address,description,hours,frequentlyAskedQuestions` }], mcp: [{ t: "entities__getEntity" }] },
  "pages.schema": { how: "LocalBusiness/BeautySalon and FAQPage JSON-LD generated from entity fields.", rest: [{ m: "GET", p: `/entities/${ENTITY}` }], mcp: [{ t: "scout__GetLocationMetrics", n: "SCOUT_HAS_LOCAL_BUSINESS_SCHEMA confirms crawlers see it." }] },
  "pages.status": { how: "What Scout and Pages do together today, what's in beta, and what Yext is still exploring.", mcp: [{ t: "actions__ListPendingActions", a: `{ parent: "accounts/${ACCT}", action_types: ["PAGES__SCOUT_OPPORTUNITY", "PAGES__PAGE_ADDED", "PAGES__PAGE_REGENERATED", "PAGES__SITEMAP_GENERATION"] }`, n: "Page actions available to read today." }] },
};
