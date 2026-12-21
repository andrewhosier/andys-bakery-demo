/**
 * /api/agent: the review-request agent, running as a Yext Pages serverless function.
 *
 * Tasks:
 *   plan-invites  Takes visit rows parsed from an uploaded file and decides who gets a
 *                 review request, on which channel, with a personalised title.
 *   draft-reply   Template reply, used only when Yext's own generateComment is unavailable.
 *
 * Nothing is sent from here. The plan goes back to the browser for a person to approve,
 * and only then does the page call /api/yext op "invites.create" (POST /reviewinvites).
 * In production the same function would be triggered by the booking system's
 * "appointment completed" webhook instead of a file upload.
 */

type Row = Record<string, string>;
type Decision = { row: number; firstName: string; lastName: string; contact: string; channel: "EMAIL" | "SMS" | "NONE"; send: boolean; reason: string; title: string };

function json(statusCode: number, body: unknown) {
  return { statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COMPLAINT = /\b(unhappy|complain|complaint|refund|late|wrong|rude|angry|issue|problem|manager to call|upset|cold|burnt|stale)\b/i;

function phone(v: string): string | null {
  const d = v.replace(/[^\d+]/g, "");
  if (/^\+\d{10,15}$/.test(d)) return d;
  if (/^\d{10}$/.test(d)) return "+1" + d;
  if (/^1\d{10}$/.test(d)) return "+" + d;
  return null;
}
function pick(r: Row, ...names: string[]): string {
  for (const n of names) {
    const k = Object.keys(r).find((x) => x.toLowerCase().replace(/[^a-z]/g, "") === n);
    if (k && r[k]) return String(r[k]).trim();
  }
  return "";
}

function plan(rows: Row[], today: Date): Decision[] {
  const seen = new Set<string>();
  return rows.map((r, i) => {
    const full = pick(r, "name", "customer", "customername");
    const firstName = pick(r, "firstname", "first") || full.split(" ")[0] || "";
    const lastName = pick(r, "lastname", "last", "surname") || full.split(" ").slice(1).join(" ");
    const email = pick(r, "email", "emailaddress");
    const ph = phone(pick(r, "phone", "mobile", "phonenumber", "cell"));
    const optOut = /^(y|yes|true|1)$/i.test(pick(r, "optout", "donotcontact", "unsubscribed"));
    const notes = pick(r, "notes", "note", "comments");
    const visit = pick(r, "visitdate", "date", "appointmentdate", "lastvisit");
    const service = pick(r, "service", "item", "order", "purchase");
    const staff = pick(r, "staff", "stylist", "server", "provider", "employee");
    const contact = EMAIL.test(email) ? email : ph || "";
    const channel: Decision["channel"] = EMAIL.test(email) ? "EMAIL" : ph ? "SMS" : "NONE";
    const key = contact.toLowerCase();
    const visitDate = visit ? new Date(visit + (visit.length === 10 ? "T12:00:00" : "")) : null;
    const ageDays = visitDate && !isNaN(visitDate.getTime()) ? Math.floor((today.getTime() - visitDate.getTime()) / 86400000) : null;

    let send = true;
    let reason = ageDays !== null ? `Visited ${ageDays === 0 ? "today" : ageDays === 1 ? "yesterday" : `${ageDays} days ago`}, valid ${channel === "EMAIL" ? "email" : "mobile"}` : "Valid contact";
    if (!firstName) { send = false; reason = "No first name"; }
    else if (optOut) { send = false; reason = "Opted out of contact"; }
    else if (channel === "NONE") { send = false; reason = email ? `“${email}” isn't a valid email` : "No email or mobile"; }
    else if (notes && COMPLAINT.test(notes)) { send = false; reason = "Open complaint in notes: route to the manager, don't ask for a review"; }
    else if (ageDays !== null && ageDays > 14) { send = false; reason = `Visit was ${ageDays} days ago (limit 14)`; }
    else if (ageDays !== null && ageDays < 0) { send = false; reason = "Visit date is in the future"; }
    else if (seen.has(key)) { send = false; reason = "Already getting a request from this file (one per person)"; }
    if (send) seen.add(key);

    const title = service ? `How was your ${service.toLowerCase()}${staff ? ` with ${staff}` : ""}?` : "How was your visit?";
    return { row: i + 1, firstName, lastName, contact, channel, send, reason, title };
  });
}

// deno-lint-ignore no-explicit-any
export default async function agent(request: any) {
  if (request.method && request.method !== "POST") return json(405, { error: "POST only" });
  // deno-lint-ignore no-explicit-any
  let p: any;
  try { p = JSON.parse(request.body || "{}"); } catch { return json(400, { error: "Body must be JSON" }); }

  if (p.task === "plan-invites") {
    const rows: Row[] = Array.isArray(p.rows) ? p.rows.slice(0, 200) : [];
    if (!rows.length) return json(400, { error: "No rows" });
    return json(200, { engine: "Pages function · review-request rules", plan: plan(rows, new Date()) });
  }

  if (p.task === "draft-reply") {
    const rating = Number(p.rating) || 0;
    const author = String(p.authorName || "there").split(" ")[0];
    const business = String(p.businessName || "Velvet Fern Salon & Spa");
    const text = rating >= 4
      ? `Thank you so much, ${author}! We're thrilled you enjoyed your visit to ${business} and can't wait to see you again soon.`
      : rating === 3
        ? `Thanks for the honest feedback, ${author}. We're always working to improve, and we'd love to hear what would make your next visit a five-star one. Please ask for the manager next time you're in.`
        : `${author}, we're very sorry your visit fell short. This isn't the experience we want for anyone at ${business}. Please reach out to our manager so we can make it right.`;
    return json(200, { engine: "template", content: text });
  }

  return json(400, { error: "Unknown task" });
}
