# Meevo Marketing: demo salon portal on Yext

This repo is the **Meevo Marketing** partner portal for the demo salon Velvet Fern Salon & Spa (entity AndyBK in the Andy's Bakery test account), served at the site root on Yext Pages. It covers the five things Nick asked for (Listings, Reviews end to end, Review requests, Scout, Pages), plus a Home dashboard and Social. Each section makes real Management API calls through Pages serverless functions, and has a **Build it yourself** panel showing the same feature as REST calls (with cURL) and as Yext MCP tool calls.

## What's in the repo

```
src/templates/index.tsx                 static template → / (index.html)
src/components/demo/*                   React app (App shell, Overview, Listings, Reviews, Review requests, Posts, Scout, Pages, Meevo theme)
src/functions/http/api/yext.ts          → /api/yext   allowlisted proxy to the Management API (holds the key)
src/functions/http/api/agent.ts         → /api/agent  review-request agent + reply drafting fallback
```

Everything runs on Yext: PagesJS for the site, Pages serverless functions for the API calls and the review-request agent, and the Management API for data. Styles live in `src/components/demo/demo.css` (Meevo brand tokens from meevo.com).

```
npm install
npm run dev     # local, reads .env
npm run build   # what Yext runs; also refreshes sites-config/ci.json
```

## Environment variables

Set these in **Site Settings → Environment Variables**, then redeploy. Don't use the `YEXT_PUBLIC_` prefix, so they stay server-side.

| Name | Required | Value |
|---|---|---|
| `YEXT_API_KEY` | yes | A Management API key for the Andy's Bakery account (Developer Console app with Entities, Listings, Reviews, Review Generation, Social and Workflow Rules read/write) |
| `YEXT_ACCOUNT_ID` | no | Defaults to `me`. Andy's Bakery is `5554655` (uid 4945323) if you use a parent-account key |
| `YEXT_ENTITY_ID` | no | Defaults to `AndyBK` |
| `DEMO_PASSCODE` | recommended | If set, every write needs this passcode (enter it under **Settings** in the demo). The site is public, so set this |

For local dev, put the same names in `.env` (not committed) and run `npm run dev`.

## Demo data and live data

The portal opens in **demo data** mode: every section runs on built-in Andy's Bakery data (`src/components/demo/mock.ts`), and every action works end to end (save hours, reply to and approve reviews, create workflow rules, send review requests, publish posts, apply Scout fixes). Nothing is sent to Yext, but the **API calls** drawer shows the exact REST request each action would send.

To run against the real account, add `YEXT_API_KEY` to the site's environment variables, redeploy, then choose **Live Yext** in the API calls drawer.

## What each section calls in live mode

| Section | Reads | Writes |
|---|---|---|
| Overview | entity, reviews, listings, posts | none |
| Business info | entity | `PUT /entities/AndyBK` with only the changed fields: name, address, phone, email, website, hours and holiday hours, links, social, products, services, payments |
| Listings | all publisher listings | `PUT /entities/AndyBK` hours and holiday hours. The entity is marked closed and publishers are opted out, so nothing reaches Google, Apple or Yelp |
| Reviews | reviews, workflow rules | `POST /reviews` (simulates a new review), `generateComment`, `POST /reviews/{id}/comments`, `POST /workflowRules` |
| Review requests | invites, uploaded CSV/JSON | `POST /reviewinvites`, only after the agent's plan is approved and the "test contacts" box is ticked. The sample file uses example.com addresses |
| Posts | posts | `generatePostText`, `POST /posts` (expected to be rejected while listings are opted out) |
| Scout | **sample data** (Scout is unconfigured on this account) | FAQ fix writes `frequentlyAskedQuestions` to the entity |
| Pages | entity (preview + JSON-LD) | none |

The **API calls** button (top right) shows every request: method, URL with the key redacted, status, latency and body.

## Things to check on first deploy

- **Workflow rule `filterCriteria`**: the API takes a string but the docs don't show its syntax. Create one rule in the Yext UI, look at it in the Reviews section (it lists rules), and copy the format into the demo's filter fields.
- **Env var access in functions**: `yext.ts` reads `YEXT_API_KEY` the way the Pages environment-variable docs show, with a `Deno.env` fallback. If the key isn't found after deploy, check the function logs in the Deploys → Functions tab.
- **`generateComment`** may need a Reviews AI entitlement. If it fails, the portal falls back to a template reply from `/api/agent` and labels the draft.
- **Approval state** for the demo's own queue (reviews, social) is kept in the browser. *Settings → Reset demo approval state* clears it. Native approvals come from the Workflow Rules created in the Reviews section.

## Demo script (about 15 minutes)

1. **Overview**: hero numbers, then open the API calls drawer to show they're real.
2. **Listings**: add a Dec 31 short-hours closure, save, show the `PUT` in the drawer, then the publisher statuses and the Listings Accuracy call.
3. **Reviews**: create a 2★ review, run autopilot (5★ replies post, the 2★ goes to the queue), edit and approve it. Then create the two native workflow rules.
4. **Review requests**: load the sample file and run the agent. It skips the opt-out, the 40-day-old visit, the bad email, the duplicate and the complaint. Untick everyone (or swap in your own address) before sending.
5. **Scout**: the sample banner, rankings, AI visibility, local grid. Apply the FAQ fix, which is a live write.
6. **Pages**: the FAQ now shows in the preview and the JSON-LD. Then walk through the three levels and the salon page plan.
