# Suprsonic for Google Sheets & Airtable (Zero-Code Bulk Workflows)

Run bulk **YouTube & TikTok transcripts**, **video downloads (MP4/MP3)**, **web scraping to clean Markdown**, **website screenshots**, **domain tech-stack intel**, **Google SERP search**, and **email verification** directly inside **Google Sheets**, **Airtable**, or your **browser** with zero servers and zero proxy setup.

- **No setup at all? Use the browser batch runner (up to 100 URLs, CSV/JSON/Sheets export):** [suprsonic.ai/batch](https://suprsonic.ai/batch)
- **Free starter key (25 free credits, no card required):** [suprsonic.ai/get-api-key?sent_by=google_sheets](https://suprsonic.ai/get-api-key?sent_by=google_sheets)
- **One-time credit packs (valid for 12 months):** $9 Starter Pack (500 credits, $0.018/credit) or $29 Developer Pack (2,500 credits, $0.0116/credit) at [suprsonic.ai/plans](https://suprsonic.ai/plans#suprsonic-packs-heading)
- **Zero-failed-call billing:** Failed URLs, private videos, and upstream errors charge **0 credits**.
- **Autonomous AI agents (no account or key):** 31 pay-per-call HTTP 402 endpoints from $0.01/call via x402 (Base USDC) and Stripe MPP (Tempo USDC.e) at [suprsonic.ai/pay-per-call](https://suprsonic.ai/pay-per-call).

---

## Option 1: Google Sheets (Custom Formulas + 1-Click Batch Sidebar)

### 60-Second Setup

1. Open your Google Sheet and click **Extensions -> Apps Script**.
2. Replace the default file with [`google-sheets/Code.gs`](google-sheets/Code.gs).
3. Click **+ -> HTML**, name the file `Sidebar`, and paste [`google-sheets/Sidebar.html`](google-sheets/Sidebar.html).
4. Click **Project Settings (gear icon) -> Script Properties -> Add script property**:
   - Property: `SUPRSONIC_API_KEY`
   - Value: your `omk_...` key from [suprsonic.ai/get-api-key?sent_by=google_sheets](https://suprsonic.ai/get-api-key?sent_by=google_sheets)
5. Save and reload your Google Sheet. You now have:
   - The **Suprsonic** top menu -> **Open Batch Sidebar** (processes an entire column in one click and skips already-filled cells so you never pay twice).
   - 8 native spreadsheet formulas usable in any cell:

| Formula | Example | Credits | Cost ($9 pack / $29 pack) |
|---|---|---:|---|
| `=SUPRSONIC_TRANSCRIPT(url)` | `=SUPRSONIC_TRANSCRIPT(A2)` | 1 | $0.018 / $0.012 |
| `=SUPRSONIC_VIDEO_INFO(url)` | `=SUPRSONIC_VIDEO_INFO(A2)` | 1 | $0.018 / $0.012 |
| `=SUPRSONIC_VIDEO_DOWNLOAD(url, "720", "mp4")` | `=SUPRSONIC_VIDEO_DOWNLOAD(A2)` | 3 (2 for MP3) | $0.054 / $0.035 |
| `=SUPRSONIC_SCRAPE(url, "fast")` | `=SUPRSONIC_SCRAPE(A2)` | 1 (2 for JS) | $0.018 / $0.012 |
| `=SUPRSONIC_SCREENSHOT(url)` | `=SUPRSONIC_SCREENSHOT(A2)` | 1 | $0.018 / $0.012 |
| `=SUPRSONIC_SITE_INTEL(domain)` | `=SUPRSONIC_SITE_INTEL(A2)` | 2 | $0.036 / $0.023 |
| `=SUPRSONIC_VERIFY_EMAIL(email)` | `=SUPRSONIC_VERIFY_EMAIL(A2)` | 1 | $0.018 / $0.012 |
| `=SUPRSONIC_SEARCH(query)` | `=SUPRSONIC_SEARCH(A2)` | 1 | $0.018 / $0.012 |

> **Tip for large lists (20+ rows):** Use **Suprsonic -> Open Batch Sidebar** instead of dragging custom formulas down hundreds of rows. The sidebar writes static values directly into your output column, skips rows that already have results, and avoids Google Sheets recalculation limits.

---

## Option 2: Airtable Scripting Extension (Bulk Table Enrichment)

1. In any Airtable base, click **Extensions -> Add an extension -> Scripting**.
2. Paste [`airtable/batch-enrich.js`](airtable/batch-enrich.js).
3. Click **Run**: the script asks for your table, input field (URL / domain / email), output field, workflow (`video-transcripts`, `video-download`, `web-scrape`, `website-screenshot`, `site-intel`, `email-verify`), and your `omk_...` API key.
4. It skips every record whose output field is already filled (zero duplicate charges), logs `0 credits` on failed records, and saves results in batches of 50 records.

---

## Option 3: Browser Multi-URL Batch Runner (No Extensions Needed)

Paste up to 100 URLs, domains, or emails (or upload a `.csv`) directly at **[suprsonic.ai/batch](https://suprsonic.ai/batch)**:
- Run single workflows or 2-step **Video Download + Transcript** chains in one pass.
- See exact credits and USD upfront before clicking Run.
- If a large batch pauses for credits, buy a one-time $9 or $29 pack inline and the batch automatically resumes from the first unfinished row without re-charging completed rows.
- Export **CSV**, **JSON**, or **Copy for Google Sheets (TSV)**.

---

## Autonomous Agents (Keyless x402 & Stripe MPP)

Building an agent with a USDC wallet instead of an API key? Every workflow above is also live as a keyless HTTP 402 endpoint at [suprsonic.ai/pay-per-call](https://suprsonic.ai/pay-per-call) and Streamable HTTP MCP at `https://suprsonic.ai/api/pay/mcp`:

```bash
# YouTube / TikTok transcript ($0.01/call on Base USDC x402 or Tempo USDC.e MPP)
npx mppx https://suprsonic.ai/api/pay/youtube-transcript \
  -X POST -H "Content-Type: application/json" \
  -d '{"url":"https://www.youtube.com/watch?v=jNQXAC9IVRw","captions":"original"}'
```

## License

MIT
