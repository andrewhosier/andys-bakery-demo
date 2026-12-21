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
    mcp: [{ t: "entities__getEntity", a: `{ query: { fields: "hours" } }` }],
  },
  "home.posts": {
    how: "Count of social posts for the entity.",
    rest: [{ m: "GET", p: `/posts?entityIds=${ENTITY}` }],
    mcp: [
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["socialEntityPostCount"] } }`, n: "Metric view socialPosts: counts by network and status." },
      { t: "actions__ListPendingActions", a: `{ action_types: ["SOCIAL__AUTOPILOT_CREATE_POST"] }`, n: "Posts proposed for approval." },
    ],
  },
  "home.scout": {
    how: "Scout Visibility Score for the location, from the Analytics API. Sample until Scout scans this account.",
    rest: [
      { m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_VISIBILITY_SCORE"], "dimensions": ["WEEKS"], "filters": { ${ED}, "entityIds": ["${ENTITY}"] } }` },
      { m: "GET", p: "/analytics/catalog", n: "Confirms which Scout metrics and dimensions this account can report on." },
    ],
    mcp: [
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiAnswerRank", "scoutSentimentScore"], date_range: { period: "WEEKS", period_count: 8 } } }`, n: "Metric view aiVisibility." },
      { t: "analytics__ListMetricViews", a: `{ account_id: ${ACCT} }`, n: "Lists the Scout views: aiVisibility, aiAnswers, aiCitations, scoutSearchResults, scoutMarketPerformance, scoutHeadToHead*." },
    ],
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
    mcp: [{ t: "entities__getEntity", a: `{ query: { fields: "name,description,closed" } }`, n: "Read only; writes go through REST." }],
  },
  "biz.contact": {
    how: "mainPhone, alternatePhone, emails[] and websiteUrl.url on the entity. Phones are stored in E.164 (+1…).",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "mainPhone": "+19177249988", "emails": ["hello@…"], "websiteUrl": { "url": "https://…" } }` }],
    mcp: [{ t: "entities__getEntity", a: `{ query: { fields: "mainPhone,emails,websiteUrl" } }` }],
  },
  "biz.address": {
    how: "The address object is replaced as a whole; addressHidden hides the street line on listings.",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "address": { "line1", "city", "region", "postalCode", "countryCode" }, "addressHidden": false }` }],
    mcp: [{ t: "listings__ListListingAccuracy", a: `{ field_names: ["ADDRESS"] }`, n: "Check the new address landed per publisher." }],
  },
  "biz.hours": {
    how: "hours holds the seven days plus holidayHours[]; it is replaced as a whole, so send it complete.",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "hours": { "monday": { "openIntervals": [{ "start": "09:00", "end": "19:00" }] }, …, "holidayHours": [{ "date": "2026-12-25", "isClosed": true }] }, "additionalHoursText": "…" }` }],
    mcp: [
      { t: "entities__getEntity", a: `{ query: { fields: "hours,additionalHoursText" } }` },
      { t: "listings__ListListingAccuracy", a: `{ field_names: ["HOURS"] }` },
    ],
  },
  "biz.links": {
    how: "menuUrl, orderUrl and reservationUrl are { url, displayUrl } objects; social fields are plain strings.",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "reservationUrl": { "url": "https://…/book" }, "instagramHandle": "velvetfernsalon", "facebookPageUrl": "https://…" }` }],
    mcp: [{ t: "entities__getEntity", a: `{ query: { fields: "menuUrl,orderUrl,reservationUrl,facebookPageUrl,instagramHandle,twitterHandle" } }` }],
  },
  "biz.offerings": {
    how: "products and services are string lists; paymentOptions uses Yext enum values (VISA, APPLEPAY, CASH…).",
    rest: [{ m: "PUT", p: `/entities/${ENTITY}`, n: `{ "services": ["Balayage", …], "paymentOptions": ["VISA", "APPLEPAY"] }` }],
    mcp: [{ t: "entities__getEntityTypeSchema", n: "Lists allowed paymentOptions values." }],
  },
  "biz.preview": {
    how: "Drawn in the browser from the unsaved form, to show how the listing will read. No API call.",
    mcp: [{ t: "listings__listListings", a: `{ query: { publisherIds: "GOOGLEMYBUSINESS" } }`, n: "Links to the real Google listing once it is LIVE." }],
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
  "lst.total": { how: "All publishers returned for the location.", rest: [{ m: "GET", p: `/listings/listings?locationIds=${ENTITY}&limit=100` }], mcp: [{ t: "listings__listListings", a: `{ query: { limit: 100 } }` }] },
  "lst.synced": { how: "Listings with status LIVE.", rest: [{ m: "GET", p: `/listings/listings?locationIds=${ENTITY}&statuses=LIVE` }], mcp: [{ t: "listings__listListings", a: `{ query: { statuses: "LIVE" } }` }] },
  "lst.action": { how: "WAITING_ON_CUSTOMER plus UNAVAILABLE; statusDetails says what to do.", rest: [{ m: "GET", p: `/listings/listings?statuses=WAITING_ON_CUSTOMER,UNAVAILABLE` }], mcp: [{ t: "listings__listListings", a: `{ query: { statuses: "WAITING_ON_CUSTOMER,UNAVAILABLE" } }` }] },
  "lst.processing": { how: "WAITING_ON_PUBLISHER plus WAITING_ON_YEXT.", rest: [{ m: "GET", p: `/listings/listings?statuses=WAITING_ON_PUBLISHER,WAITING_ON_YEXT` }], mcp: [{ t: "listings__listListings", a: `{ query: { statuses: "WAITING_ON_PUBLISHER,WAITING_ON_YEXT" } }` }] },
  "lst.optedout": { how: "Publishers the location is not enrolled in.", rest: [{ m: "GET", p: `/listings/listings?statuses=OPTED_OUT` }, { m: "PUT", p: `/listings/listings/optin?locationIds=${ENTITY}&publisherIds=YELP`, n: "Listings: Opt In." }], mcp: [{ t: "listings__listListings", a: `{ query: { statuses: "OPTED_OUT" } }` }] },
  "lst.key": { how: "Status for Google, Apple, Yelp, Facebook, Bing and ChatGPT picked out of the full list.", rest: [{ m: "GET", p: `/listings/listings?locationIds=${ENTITY}&publisherIds=GOOGLEMYBUSINESS,APPLE,YELP,FACEBOOK,BING,OPENAI` }], mcp: [{ t: "listings__listPublishers", n: "Publisher names and capabilities." }, { t: "publisher_disruptions__ListPublisherDisruptions", n: "Known outages at a publisher." }] },
  "lst.table": { how: "Every publisher with status, reason and live URL.", rest: [{ m: "GET", p: `/listings/listings?locationIds=${ENTITY}`, n: "statusDetails[].unavailableReasonType explains UNAVAILABLE." }, { m: "GET", p: `/listings/duplicates?locationIds=${ENTITY}`, n: "Duplicates Yext can suppress." }], mcp: [{ t: "listings__listListings" }, { t: "listings__listDuplicates" }] },

  // ---------------- Reviews ----------------
  "rev.total": { how: "Count of reviews for the account.", rest: [{ m: "GET", p: "/reviews?limit=50", n: "Response includes count." }, { m: "POST", p: "/analytics/reports", n: `{ "metrics": ["NEW_REVIEWS"], "dimensions": ["MONTHS"] }` }], mcp: [{ t: "reviews__listReviews", a: `{ account_id: ${ACCT} }` }, { t: "analytics__QueryMetrics", a: `{ query: { metric_ids: ["newReviews", "reviewResponseRate"] } }` }] },
  "rev.avg": { how: "Average rating across reviews.", rest: [{ m: "GET", p: "/reviews?limit=50" }, { m: "POST", p: "/analytics/reports", n: `{ "metrics": ["AVERAGE_RATING"], "dimensions": ["MONTHS"] }` }], mcp: [{ t: "analytics__QueryMetrics", a: `{ query: { metric_ids: ["averageRating"] } }` }, { t: "reviews__listReviewThemes", n: "What people praise or complain about." }] },
  "rev.awaiting": { how: "Reviews with no owner reply.", rest: [{ m: "GET", p: "/reviews?awaitingResponse=REVIEW", n: "Only reviews still waiting for an owner reply." }], mcp: [{ t: "reviews__listReviews", a: `{ awaiting_response: true }` }] },
  "rev.queue": { how: "Drafts submitted for approval in this portal. In Yext, approval tasks come from workflow rules.", rest: [{ m: "GET", p: "/workflowRules" }], mcp: [{ t: "actions__ListPendingActions", a: `{ action_types: ["REVIEWS__GENERATED_REVIEW_RESPONSE"] }` }] },
  "rev.new": { how: "Creates a first-party review on the entity, to trigger the flow on stage.", rest: [{ m: "POST", p: "/reviews", n: `{ "entityId": "${ENTITY}", "authorName": "…", "rating": 2, "content": "…", "status": "LIVE" }` }], mcp: [{ t: "reviews__getReview", n: "Read it back once created." }] },
  "rev.policy": { how: "Autopilot drafts every new review with Yext AI, posts 4–5★ replies and queues 1–3★. Native rules make Yext do this itself.", rest: [{ m: "POST", p: "/reviews/{reviewId}/generateComment" }, { m: "POST", p: "/workflowRules", n: `{ "ruleType": "GENERATIVE_REVIEW_RESPONSE", "domainConfiguration": { "filterCriteria": "…", "autoPublishGenerativeResponse": true } }` }, { m: "GET", p: "/workflowRules" }], mcp: [{ t: "actions__ListPendingActions", a: `{ action_types: ["REVIEWS__AUTOPILOT_REVIEW_RESPONSE"] }` }] },
  "rev.approval": { how: "Approve & post sends the edited draft as the public owner reply.", rest: [{ m: "POST", p: "/reviews/{reviewId}/comments", n: `{ "content": "…", "visibility": "PUBLIC" }` }], mcp: [{ t: "actions__GetActionDetails", n: "The proposed reply on a pending Action Center item." }] },
  "rev.inbox": { how: "All reviews with publisher, rating, text and any owner reply. Respond writes a reply; AI Suggest drafts one.", rest: [{ m: "GET", p: "/reviews?limit=50" }, { m: "POST", p: "/reviews/{reviewId}/generateComment" }, { m: "POST", p: "/reviews/{reviewId}/comments" }], mcp: [{ t: "reviews__listReviews", n: "Check canRespond before offering a reply." }, { t: "reviews__getReview" }] },

  // ---------------- Review requests ----------------
  "gen.upload": { how: "The file is parsed in the browser, then the review-request agent (a Pages function) decides who to ask.", rest: [{ m: "POST", p: "/api/agent  (this site)", n: `{ "task": "plan-invites", "rows": [...] }` }, { m: "GET", p: "/reviews/settings/generation", n: "Send limits and templates to respect." }], mcp: [{ t: "reviews__getReviewInvitationCandidates", a: `{ account_id: ${ACCT}, entity_id: 2079187464 }` }] },
  "gen.send": { how: "Approved rows go to Yext, which sends the email or SMS using your review-generation template.", rest: [{ m: "POST", p: "/reviewinvites", n: `[{ "entity": { "id": "${ENTITY}" }, "firstName": "…", "lastName": "…", "contact": "…", "title": "…" }]` }], mcp: [{ t: "actions__ListPendingActions", a: `{ action_types: ["REVIEWS__SEND_REVIEW_INVITATIONS"] }`, n: "Autopilot-proposed batches." }] },
  "gen.recent": { how: "Invitations already sent, with status (sent, opened, clicked, reviewed).", rest: [{ m: "GET", p: "/reviewinvites?limit=50" }], mcp: [{ t: "consumer_feedback__listReviewInvitations", a: `{ business_id: ${ACCT}, view: "RECORDS" }` }, { t: "consumer_feedback__listReviewInvitations", a: `{ view: "SUMMARY" }`, n: "Funnel totals." }] },

  // ---------------- Posts ----------------
  "post.stats": { how: "Counts by entityPosts[0].status.status: POST_SUCCEEDED, POST_SCHEDULED, POST_FAILED.", rest: [{ m: "GET", p: `/posts?entityIds=${ENTITY}` }] },
  "post.compose": { how: "Yext AI writes the text; the portal adds an approval step; then the post is created or scheduled.", rest: [{ m: "GET", p: `/social/eligibility?entityIds=${ENTITY}`, n: "Which networks this location can post to." }, { m: "POST", p: "/posts/generatePostText", n: `{ "textPrompt": "…", "entityIds": ["${ENTITY}"], "publishers": ["GOOGLEMYBUSINESS"], "tone": "friendly" }` }, { m: "POST", p: "/posts", n: `{ "entityIds": ["${ENTITY}"], "publisher": "INSTAGRAM", "text": "…", "photoUrls": [...], "postDate": "…" }` }], mcp: [{ t: "actions__ListPendingActions", a: `{ action_types: ["SOCIAL__AUTOPILOT_CREATE_POST"] }` }, { t: "reviews__listReviews", a: `{ min_rating: 5 }`, n: "5★ reviews to turn into posts." }] },
  "post.preview": { how: "Drawn in the browser from the draft; photos come from the entity's photoGallery.", rest: [{ m: "GET", p: `/entities/${ENTITY}?fields=photoGallery,logo` }], mcp: [{ t: "entities__getEntity", a: `{ query: { fields: "photoGallery" } }` }] },
  "post.list": { how: "All posts with publisher, date, status and photo; filter pills filter by publisher.", rest: [{ m: "GET", p: `/posts?entityIds=${ENTITY}`, n: "Filter by publisher client-side." }, { m: "GET", p: "/entityPosts/{entityPostId}/comments", n: "Comments on a post." }], mcp: [{ t: "actions__ListPendingActions", a: `{ action_types: ["SOCIAL__SOCIAL_COMMENT"] }`, n: "Comments waiting for a reply." }] },

  // ---------------- Scout ----------------
  // Scout data is read with the Analytics API (POST /analytics/reports, SCOUT_* metrics from the
  // Scout Data Dictionary) or, for agents, analytics__QueryMetrics on the Scout metric views.
  "scout.visibility": {
    how: "Scout Visibility Score: how visible the location is across Google and AI search (sample data on this account).",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_VISIBILITY_SCORE", "SCOUT_AI_RANK_SCORE"], "dimensions": ["WEEKS"], "filters": { ${ED}, "entityIds": ["${ENTITY}"] } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutAiAnswerRank", "scoutSentimentScore"], date_range: { period: "WEEKS", period_count: 8 } } }`, n: "Metric view aiVisibility." }],
  },
  "scout.rank": {
    how: "Average Google local-pack position across tracked keywords (sample data).",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_GOOGLE_RANK"], "dimensions": ["WEEKS"], "filters": { ${ED}, "entityIds": ["${ENTITY}"] } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ query: { metric_ids: ["scoutGoogleRank"] } }`, n: "Metric view scoutSearchResults." }],
  },
  "scout.winrate": {
    how: "How often you beat each competitor where you both appear (sample data).",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_OVERALL_HEAD_TO_HEAD_WIN_RATE", "SCOUT_AI_HEAD_TO_HEAD_WIN_RATE", "SCOUT_SERP_HEAD_TO_HEAD_WIN_RATE"], "dimensions": ["WEEKS"], "filters": { ${ED} } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ query: { metric_ids: ["scoutOverallHeadToHeadWinRateByLocation", "scoutAiHeadToHeadWinRateByLocation"] } }`, n: "Metric view scoutHeadToHeadByLocation." }, { t: "scout__GetHeadToHeadWinRates", n: "Broken out by competitor." }],
  },
  "scout.reply": {
    how: "Share of Google reviews with an owner reply, vs the market (sample data).",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_REVIEWS_RESPONDED_TO_FRACTION", "SCOUT_NEGATIVE_REVIEWS_RESPONDED_TO_FRACTION"], "dimensions": ["WEEKS"], "filters": { ${ED} } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ query: { metric_ids: ["scoutAvgReviewResponseDaysLast12Months", "scoutOwnerReviewResponsesPastMonth"] } }`, n: "Metric view scoutSearchResults." }, { t: "scout__GetMetricsByBrandName", n: "Same metric for each competitor." }],
  },
  "scout.rankings": {
    how: "You vs competitors per keyword: Google rank and AI rank (sample data).",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_GOOGLE_RANK", "SCOUT_AI_RANK_SCORE", "SCOUT_RATING", "SCOUT_REVIEW_COUNT"], "dimensions": ["WEEKS"], "filters": { ${ED}, "keyword": [...], "competitor": [...] } }`}, { m: "GET", p: "/analytics/catalog", n: "Lists the dimensions each Scout metric supports in this account." }],
    mcp: [{ t: "scout__GetMetricsByBrandName", n: "Any Scout metric for you and each competitor." }, { t: "scout__ListDimensionCatalog", n: "Keywords and competitors tracked." }],
  },
  "scout.ai": {
    how: "Visibility per AI engine against the leader (sample data).",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_AI_RANK_SCORE", "SCOUT_AI_WIN_RATE"], "dimensions": ["WEEKS"], "filters": { ${ED} } }` }],
    mcp: [{ t: "analytics__QueryMetrics", a: `{ query: { metric_ids: ["scoutPositiveMentionCount", "scoutNegativeMentionCount", "scoutAiCitationCount"] } }`, n: "Metric views aiAnswers and aiCitations." }, { t: "scout__GetAICitationsExport", n: "Which pages the AI cited." }],
  },
  "scout.serp": {
    how: "Google local results for the selected keyword: who holds the 3-pack, where you rank, and the profile signals behind it (sample data).",
    rest: [{ m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_GOOGLE_RANK", "SCOUT_SERP_WIN_RATE", "SCOUT_RATING", "SCOUT_REVIEW_COUNT", "SCOUT_NEW_REVIEWS_PER_MONTH"], "dimensions": ["WEEKS"], "filters": { ${ED}, "keyword": ["hair salon near me"] } }` }],
    mcp: [
      { t: "analytics__QueryMetrics", a: `{ account_id: ${ACCT}, query: { metric_ids: ["scoutGoogleRank", "scoutRating", "scoutReviewCount", "scoutNewReviewsPerMonth", "scoutAvgReviewResponseDaysLast12Months", "scoutMostRecentPostAgeDays", "scoutListingsAccuracy"] } }`, n: "Metric view scoutSearchResults: one row per business and keyword." },
      { t: "analytics__QueryMetrics", a: `{ query: { metric_ids: ["scoutSerpWinRate"] } }`, n: "Metric view scoutMarketPerformance." },
    ],
  },
  "scout.recs": {
    how: "Each recommendation ties to a Scout signal; the fix is a real API write or a jump to the section that makes it.",
    rest: [
      { m: "POST", p: "/analytics/reports", n: `{ "metrics": ["SCOUT_HAS_LOCAL_LANDING_PAGE", "SCOUT_NEW_REVIEWS_PER_MONTH", "SCOUT_AGE_OF_LAST_BUSINESS_HOURS_UPDATE_BY_OWNER_DAYS"], "dimensions": ["WEEKS"] }`},
      { m: "PUT", p: `/entities/${ENTITY}`, n: "FAQ fix: { frequentlyAskedQuestions: [{ question, answer }] }" },
    ],
    mcp: [{ t: "scout__GetSignalMetricMapping", n: "Signal → outcome." }, { t: "actions__ListPendingActions", a: `{ job_types: ["SCOUT__RECOMMENDATION"] }`, n: "Recommendations already turned into approvable actions." }],
  },

  // ---------------- Pages ----------------
  "pages.levels": { how: "Guidance: managed templates, agent-proposed pages, and custom PagesJS builds.", mcp: [{ t: "actions__ListPendingActions", a: `{ action_types: ["PAGES__SCOUT_OPPORTUNITY", "PAGES__PAGE_ADDED"] }` }] },
  "pages.preview": { how: "Rendered from the live entity, as a Pages location template would (stream on the entity, rebuilt on change).", rest: [{ m: "GET", p: `/entities/${ENTITY}?fields=name,address,description,hours,frequentlyAskedQuestions` }], mcp: [{ t: "entities__getEntity" }] },
  "pages.schema": { how: "LocalBusiness/BeautySalon and FAQPage JSON-LD generated from entity fields.", rest: [{ m: "GET", p: `/entities/${ENTITY}` }], mcp: [{ t: "scout__GetLocationMetrics", n: "SCOUT_HAS_LOCAL_BUSINESS_SCHEMA confirms crawlers see it." }] },
  "pages.plan": { how: "Each page type maps to Knowledge Graph fields or entity types, so adding a salon or service is data, not code.", rest: [{ m: "GET", p: "/entities?entityTypes=location,ce_service" }], mcp: [{ t: "entities__listEntities", a: `{ query: { entityTypes: "location" } }` }, { t: "templates__listTemplates" }] },
};
