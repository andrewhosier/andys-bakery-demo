import * as React from "react";
import { agent } from "./api";
import { Banner, HowTo, SsoGap, Hint } from "./ui";
import { useDemo } from "./context";

type Decision = { row: number; firstName: string; lastName: string; contact: string; channel: string; send: boolean; reason: string; title: string };

// Minimal CSV parser: quoted fields, commas and newlines inside quotes.
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  const [head, ...body] = rows;
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || "").trim()])));
}

function isoDaysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Sample file: every contact is the demo owner's own email or mobile, so test sends only reach them.
const SAMPLE = [
  "first_name,last_name,email,phone,visit_date,service,staff,opt_out,notes",
  `Maya,Lopez,ahosier@yext.com,,${isoDaysAgo(1)},Balayage,Jess,no,`,
  `Sam,Okafor,,9177243325,${isoDaysAgo(2)},Blowout,Priya,no,`,
  `Jo,Reed,ahosier@yext.com,,${isoDaysAgo(3)},Gel manicure,,yes,`,
  `Lee,Chen,,9177243325,${isoDaysAgo(40)},Haircut,Jess,no,`,
  `Ana,Silva,,,${isoDaysAgo(2)},Pedicure,,no,`,
  `Maya,Lopez,ahosier@yext.com,,${isoDaysAgo(1)},Brow tint,,no,`,
  `Tom,Hart,,9177243325,${isoDaysAgo(1)},Bridal trial,Jess,no,"Unhappy - color too warm, manager to call"`,
].join("\n");

export default function ReviewGen() {
  const { entity } = useDemo();
  const [rows, setRows] = React.useState<Record<string, string>[]>([]);
  const [fileName, setFileName] = React.useState("");
  const [plan, setPlan] = React.useState<Decision[] | null>(null);
  const [engine, setEngine] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<{ tone: "ok" | "err" | "info"; text: string } | null>(null);
  // The salon's Yext review link, read from the Knowledge Graph (GET /entities/{id}?fields=reviewGenerationUrl).
  const link = (entity?.reviewGenerationUrl as string) || "";
  const salon = entity?.name || "Velvet Fern Salon & Spa";

  const sampleUrl = React.useMemo(() => {
    try {
      return URL.createObjectURL(new Blob([SAMPLE], { type: "text/csv" }));
    } catch {
      return "";
    }
  }, []);

  const loadText = (text: string, name: string) => {
    const parsed = name.endsWith(".json") ? JSON.parse(text) : parseCsv(text);
    setRows(Array.isArray(parsed) ? parsed.slice(0, 200) : []);
    setFileName(name);
    setPlan(null);
    setMsg(null);
  };
  const onFile = async (f?: File | null) => {
    if (!f) return;
    try {
      loadText(await f.text(), f.name);
    } catch (e) {
      setMsg({ tone: "err", text: `Could not read ${f.name}: ${(e as Error).message}` });
    }
  };

  async function runAgent() {
    setBusy("agent");
    const out = await agent<{ plan: Decision[]; note?: string }>("plan-invites", { rows, businessName: entity?.name || "Velvet Fern Salon & Spa" });
    setBusy(null);
    if (out.error || !out.plan) return setMsg({ tone: "err", text: out.error || "Agent returned no plan" });
    setPlan(out.plan);
    setEngine(out.engine || "");
    setMsg(out.note ? { tone: "info", text: out.note } : null);
  }

  const toSend = (plan || []).filter((d) => d.send && d.contact);
  const message = (d: Decision) =>
    d.channel === "SMS"
      ? `Hi ${d.firstName}, thanks for visiting ${salon}! ${d.title} We'd love a quick review: ${link || "[review link]"}`
      : `Hi ${d.firstName},\n\nThank you for visiting ${salon}. ${d.title} If you have a minute, we'd love to hear about it:\n${link || "[review link]"}\n\nThank you!`;

  const exportUrl = React.useMemo(() => {
    if (!toSend.length) return "";
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = ["first_name,last_name,channel,contact,subject,message", ...toSend.map((d) => [d.firstName, d.lastName, d.channel, d.contact, d.title, message(d)].map(esc).join(","))];
    try { return URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })); } catch { return ""; }
  }, [plan, link]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <section className="card" id="review-generation">
        <div className="card-head">
          <h2>Review requests after a visit<Hint id="gen.upload" /></h2>
          <span className="muted small">Upload → agent decides → you approve → Meevo sends with the Yext review link</span>
        </div>
        <div className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]); }}>
          <p><b>Drop a visits export here</b> (CSV or JSON from the POS or booking system), or</p>
          <input id="visits-file" type="file" accept=".csv,.json,text/csv,application/json" onChange={(e) => onFile(e.target.files?.[0])} />
          <p className="muted small">
            Columns it understands: first_name, last_name, email, phone, visit_date, service, staff, opt_out, notes.{" "}
            {sampleUrl && <a href={sampleUrl} download="sample-visits.csv">Download a sample file</a>}{" "}
            <button className="btn btn-secondary btn-sm" onClick={() => loadText(SAMPLE, "sample-visits.csv")}>Load sample</button>
          </p>
        </div>

        {rows.length > 0 && (
          <div className="row">
            <span><b>{rows.length}</b> rows from {fileName}</span>
            <button className="btn" disabled={busy === "agent"} onClick={runAgent}>{busy === "agent" ? "Agent working…" : "Run review-request agent"}</button>
          </div>
        )}

        {plan && (
          <>
            <p className="muted small">Decided by <b>{engine}</b>. Untick anyone you don't want to contact.</p>
            <div className="scroll">
              <table className="tbl stack">
                <thead><tr><th>Send</th><th>Customer</th><th>Contact</th><th>Request title</th><th>Why</th></tr></thead>
                <tbody>
                  {plan.map((d, i) => (
                    <tr key={d.row} className={d.send ? "" : "dim"}>
                      <td><input id={`send-${d.row}`} type="checkbox" checked={d.send} disabled={!d.contact} onChange={(e) => setPlan(plan.map((x, j) => (j === i ? { ...x, send: e.target.checked } : x)))} /></td>
                      <td>{d.firstName} {d.lastName}</td>
                      <td>{d.contact || "—"} <span className="muted small">{d.channel}</span></td>
                      <td>{d.title}</td>
                      <td className="muted small">{d.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row-left small muted">Ready to send<Hint id="gen.send" /></div>
            <p className="small">Each request goes out from Meevo's own texting and email, with the salon's Yext review link. Reviews left through the link come back to Yext as first-party reviews and show up on the Reviews page.</p>
            <ul className="list">
              {toSend.map((d) => (
                <li key={d.row}>
                  <div className="row"><b>{d.firstName} {d.lastName}</b><span className="muted small">{d.channel} · {d.contact}</span></div>
                  <pre className="msg small">{message(d)}</pre>
                </li>
              ))}
            </ul>
            {!link && <Banner tone="info">This location has no review link yet. Turn on first-party review collection in Yext to get one.</Banner>}
            {exportUrl && <a className="btn" href={exportUrl} download="review-requests.csv">Download {toSend.length} message{toSend.length === 1 ? "" : "s"} for Meevo to send</a>}
          </>
        )}
        {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}

      </section>

      <SsoGap items={[
        { name: "Yext-sent review invitations", detail: "Yext emails or texts the client from its own templates, with opt-out handling and send limits.", where: "Reviews › Review Generation › Send invitations" },
        { name: "Invitation templates and send settings", detail: "Email and SMS templates, sender details, delays and quotas.", where: "Reviews › Review Generation › Settings" },
        { name: "Invitation tracking", detail: "Sent, opened, clicked and reviewed for each invitation. Once invitations are sent from the embedded screen, the MCP can read these totals (consumer_feedback__listReviewInvitations).", where: "Reviews › Review Generation › Invitations" },
      ]} />

      <HowTo
        title="Build review requests yourself"
        notes={<>Your review link is <code>{link || "reviewGenerationUrl on the entity"}</code>. For a salon, the cleanest trigger is Meevo's own “appointment completed” event: the agent picks who to ask, and Meevo's messaging sends the text or email with the link. The upload here stands in for that feed.</>}
        rest={[
          { label: "Read the salon's review link", method: "GET", path: "/entities/AndyBK?fields=reviewGenerationUrl,firstPartyReviewPage" },
          { label: "See the reviews that come back", method: "GET", path: "/reviews?publisherIds=FIRSTPARTY" },
        ]}
        mcp={[
          { tool: "entities__getEntity", args: { path: { entityId: "AndyBK", externalBusinessId: "5554655" }, query: { fields: "reviewGenerationUrl,firstPartyReviewPage" } }, note: "The same review link, for an agent." },
          { tool: "reviews__getReviewInvitationCandidates", args: { account_id: 4945323, entity_id: 2079187464 }, note: "Read-only: which entity to ask for, with Scout review benchmarks when Scout is on." },
          { tool: "reviews__listReviews", args: { account_id: 4945323, min_rating: 1 }, note: "Reviews that arrived through the link." },
        ]}
        prompt="Here is yesterday's appointment export. Decide who should get a review request (skip opt-outs, duplicates and anyone with an open complaint), write a personal message for each with our review link, and show me the list before anything is sent."
      />
    </>
  );
}
