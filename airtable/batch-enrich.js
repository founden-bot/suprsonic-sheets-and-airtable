/**
 * Suprsonic Bulk Enrichment Script for Airtable Scripting Extension.
 *
 * Paste into Airtable -> Extensions -> Scripting.
 * Supports: YouTube/TikTok Transcripts, Video Download URLs, Web Scrape to Markdown,
 * Website Screenshots, Site Tech Stack Intel, and Email Verification.
 *
 * - Skips records where the output field is already populated (zero double-billing).
 * - Failed URLs / upstream errors charge 0 credits on Suprsonic.
 * - Get 25 free credits (no card) at https://suprsonic.ai/get-api-key?sent_by=airtable
 * - Or run up to 100 URLs in your browser with CSV export at https://suprsonic.ai/batch
 */

const WORKFLOWS = {
  "video-transcripts": {
    label: "YouTube / TikTok Transcripts (1 cr/row)",
    path: "/v1/video/info",
    buildBody: (v) => ({ url: v, captions: "original", caption_times: false }),
    extract: (d) => (d.captions && d.captions.text) || "No published captions",
  },
  "video-download": {
    label: "Video Download MP4 720p (3 cr/row)",
    path: "/v1/video/download",
    buildBody: (v) => ({ url: v, quality: "720", format: "mp4" }),
    extract: (d) => d.download_url || d.url || (d.job_id ? `Processing job: ${d.job_id}` : ""),
  },
  "web-scrape": {
    label: "Web Page to Markdown (1 cr/row)",
    path: "/v1/scrape",
    buildBody: (v) => ({ url: v, mode: "fast", output: "markdown", main_content_only: true }),
    extract: (d) => String(d.markdown || d.content || "").slice(0, 90000),
  },
  "website-screenshot": {
    label: "Website Screenshot PNG (1 cr/row)",
    path: "/v1/screenshots/capture",
    buildBody: (v) => ({ url: v, full_page: false }),
    extract: (d) => d.screenshot_url || d.url || "",
  },
  "site-intel": {
    label: "Site Tech Stack Intel (2 cr/row)",
    path: "/v1/sites/intel",
    buildBody: (v) => ({ domain: v.replace(/^https?:\/\//i, "").replace(/\/.*$/, ""), mode: "tech-stack" }),
    extract: (d) => Array.isArray(d.technologies) ? d.technologies.map((t) => (typeof t === "string" ? t : t.name)).filter(Boolean).join(", ") : "",
  },
  "email-verify": {
    label: "Email Verification (1 cr/row)",
    path: "/v1/emails/verify",
    buildBody: (v) => ({ email: v.toLowerCase() }),
    extract: (d) => d.status || (d.valid ? "valid" : "invalid"),
  },
};

const apiKey = (await input.textAsync("Suprsonic API Key (omk_... from suprsonic.ai/get-api-key):")).trim();
if (!apiKey) throw new Error("API key is required.");

const workflowKey = await input.buttonsAsync(
  "Choose a Suprsonic workflow:",
  Object.entries(WORKFLOWS).map(([value, spec]) => ({ label: spec.label, value }))
);
const spec = WORKFLOWS[workflowKey];

const table = await input.tableAsync("Select table to enrich:");
const inputField = await input.fieldAsync("Select input field (URL, domain, or email):", table);
const outputField = await input.fieldAsync("Select text/long-text output field:", table);

const query = await table.selectRecordsAsync({ fields: [inputField.id, outputField.id] });
const pending = query.records.filter((r) => {
  const src = String(r.getCellValueAsString(inputField.id) || "").trim();
  const dst = String(r.getCellValueAsString(outputField.id) || "").trim();
  return src.length > 0 && dst.length === 0;
});

output.markdown(`Found **${pending.length}** unfinished records (skipping ${query.records.length - pending.length} empty or already-enriched rows).`);

let done = 0;
let failed = 0;
const updates = [];

for (const record of pending) {
  const val = String(record.getCellValueAsString(inputField.id) || "").trim();
  const res = await fetch(`https://suprsonic.ai${spec.path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(spec.buildBody(val)),
  });

  if (res.status === 402) {
    output.markdown(`**Paused on low credits after ${done} completed rows.** Add a $9 or $29 one-time pack at https://suprsonic.ai/plans#suprsonic-packs-heading and re-run (completed rows are skipped automatically).`);
    break;
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    failed += 1;
    const msg = (json.error && (json.error.detail || json.error.title)) || `HTTP ${res.status}`;
    output.text(`Row skipped (0 credits charged): ${val} -> ${msg}`);
    continue;
  }

  const value = spec.extract(json.data || {});
  updates.push({ id: record.id, fields: { [outputField.id]: value } });
  done += 1;

  if (updates.length >= 25) {
    await table.updateRecordsAsync(updates.splice(0, 25));
  }
}

if (updates.length > 0) {
  await table.updateRecordsAsync(updates);
}

output.markdown(`### Done: **${done}** enriched, **${failed}** failed (0 credits charged on failures).`);
