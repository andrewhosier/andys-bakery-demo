import * as React from "react";
import { agent, yext, resp } from "./api";
import { Banner, HowTo, useAsync, fmtDate, Hint } from "./ui";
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

// Sample file uses reserved example.com addresses so nothing real can be emailed.
const SAMPLE = [
  "first_name,last_name,email,phone,visit_date,service,staff,opt_out,notes",
  `Maya,Lopez,maya.lopez@example.com,,${isoDaysAgo(1)},Balayage,Jess,no,`,
  `Sam,Okafor,,(845) 555-0142,${isoDaysAgo(2)},Blowout,Priya,no,`,
  `Jo,Reed,jo.reed@example.com,,${isoDaysAgo(3)},Gel manicure,,yes,`,
  `Lee,Chen,lee.chen@example.com,,${isoDaysAgo(40)},Haircut,Jess,no,`,
  `Ana,Silva,ana@example,,${isoDaysAgo(2)},Pedicure,,no,`,
  `Maya,Lopez,maya.lopez@example.com,,${isoDaysAgo(1)},Brow tint,,no,`,
  `Tom,Hart,tom.hart@example.com,,${isoDaysAgo(1)},Bridal trial,Jess,no,"Unhappy - color too warm, manager to call"`,
].join("\n");

export default function ReviewGen() {
  const { entity } = useDemo();
  const [rows, setRows] = React.useState<Record<string, string>[]>([]);
  const [fileName, setFileName] = React.useState("");
  const [plan, setPlan] = React.useState<Decision[] | null>(null);
  const [engine, setEngine] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [confirmTest, setConfirmTest] = React.useState(false);
  const [msg, setMsg] = React.useState<{ tone: "ok" | "err" | "info"; text: string } | null>(null);
  const invites = useAsync(async () => {
    const r = await yext("invites.list");
    if (!r.ok) throw new Error(r.error || "Invites call failed");
    const b = resp(r);
    return (b?.reviewInvites || b?.invitations || []) as any[];
  }, []);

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

  async function send() {
    setBusy("send");
    const r = await yext("invites.create", {
      invites: toSend.map((d) => ({ firstName: d.firstName, lastName: d.lastName, contact: d.contact, title: d.title, transactionId: `demo-${Date.now()}-${d.row}` })),
    });
    setBusy(null);
    if (r.ok) {
      setMsg({ tone: "ok", text: `${toSend.length} invitation${toSend.length === 1 ? "" : "s"} accepted by Yext.` });
      invites.reload();
    } else setMsg({ tone: "err", text: r.error || "Invite call failed" });
  }

  return (
    <>
      <section className="card" id="review-generation">
        <div className="card-head">
          <h2>Review requests after a visit<Hint id="gen.upload" /></h2>
          <span className="muted small">Upload → agent decides → you approve → Yext sends</span>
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
            <div className="row-left small muted">Sending to Yext<Hint id="gen.send" /></div>
            <label className="chk"><input id="confirm-test" type="checkbox" checked={confirmTest} onChange={(e) => setConfirmTest(e.target.checked)} /> I've checked this list. Send these requests</label>
            <button className="btn" disabled={!confirmTest || !toSend.length || busy === "send"} onClick={send}>
              {busy === "send" ? "Sending…" : `Send ${toSend.length} review request${toSend.length === 1 ? "" : "s"}`}
            </button>
          </>
        )}
        {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}

        <div className="row-left small muted top">Recent invitations<Hint id="gen.recent" /></div>
        <details>
          <summary>Recent invitations in Yext ({invites.loading ? "…" : (invites.value || []).length})</summary>
          {invites.error && <p className="muted small">{invites.error}</p>}
          <ul className="list">
            {(invites.value || []).slice(0, 15).map((iv: any) => (
              <li key={iv.invitationUid || iv.id} className="row">
                <span>{iv.firstName} {iv.lastName} <span className="muted small">{iv.contact}</span></span>
                <span className="muted small">{iv.status} {fmtDate(iv.sent || iv.created)}</span>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <HowTo
        title="Build review generation yourself"
        notes={<>Your review link is <code>{entity?.reviewGenerationUrl || "reviewGenerationUrl on the entity"}</code>. For a salon, the cleanest trigger is the booking system's “appointment completed” webhook calling your agent, which then calls <code>POST /reviewinvites</code>. The upload here stands in for that feed.</>}
        rest={[
          { label: "Read send rules and templates", method: "GET", path: "/reviews/settings/generation" },
          { label: "Send invitations", method: "POST", path: "/reviewinvites", body: [{ entity: { id: "AndyBK" }, firstName: "Maya", lastName: "Lopez", contact: "maya@example.com", title: "How was your balayage with Jess?", transactionId: "pos-48213" }] },
          { label: "Track opens, clicks, reviews", method: "GET", path: "/reviewinvites?limit=50" },
        ]}
        mcp={[
          { tool: "reviews__getReviewInvitationCandidates", args: { account_id: 4945323, entity_id: 2079187464 }, note: "Confirms the entity can send, and returns Scout review benchmarks when Scout is on." },
          { tool: "consumer_feedback__listReviewInvitations", args: { business_id: 4945323, view: "SUMMARY" }, note: "Funnel: sent → opened → clicked → reviewed." },
          { tool: "actions__ListPendingActions", args: { parent: "accounts/4945323", action_types: ["REVIEWS__SEND_REVIEW_INVITATIONS"] }, note: "Autopilot can propose invitation batches for approval." },
        ]}
        prompt="Here is yesterday's appointment export. Decide who should get a review request (skip opt-outs, duplicates and anyone with an open complaint), write a personal title for each, and show me the list before anything is sent."
      />
    </>
  );
}
