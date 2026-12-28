/**
 * Suprsonic for Google Sheets: custom formulas + 1-click Batch Sidebar.
 *
 * Setup:
 *   1. Extensions -> Apps Script -> paste this file as Code.gs and Sidebar.html as Sidebar.html.
 *   2. Project Settings -> Script Properties -> add SUPRSONIC_API_KEY (from https://suprsonic.ai/get-api-key?sent_by=google_sheets).
 *   3. Reload the spreadsheet and use either the custom formulas or the "Suprsonic" menu -> "Open Batch Sidebar".
 */

var SUPRSONIC_BASE = "https://suprsonic.ai";

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Suprsonic")
    .addItem("Open Batch Sidebar", "openSuprsonicSidebar")
    .addItem("Set API Key", "promptSuprsonicApiKey")
    .addToUi();
}

function openSuprsonicSidebar() {
  var html = HtmlService.createHtmlOutputFromFile("Sidebar")
    .setTitle("Suprsonic Batch Runner")
    .setWidth(320);
  SpreadsheetApp.getUi().showSidebar(html);
}

function promptSuprsonicApiKey() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt(
    "Suprsonic API Key",
    "Paste your omk_... key from https://suprsonic.ai/get-api-key?sent_by=google_sheets (25 free credits):",
    ui.ButtonSet.OK_CANCEL
  );
  if (res.getSelectedButton() === ui.Button.OK) {
    var key = (res.getResponseText() || "").trim();
    if (key) {
      PropertiesService.getScriptProperties().setProperty("SUPRSONIC_API_KEY", key);
      ui.alert("Saved SUPRSONIC_API_KEY in Script Properties.");
    }
  }
}

function getSuprsonicApiKey_() {
  var key = PropertiesService.getScriptProperties().getProperty("SUPRSONIC_API_KEY");
  if (!key || !key.trim()) {
    throw new Error("Missing SUPRSONIC_API_KEY. Open menu Suprsonic -> Set API Key (get 25 free credits at https://suprsonic.ai/get-api-key?sent_by=google_sheets).");
  }
  return key.trim();
}

function callSuprsonic_(path, payload) {
  var apiKey = getSuprsonicApiKey_();
  var res = UrlFetchApp.fetch(SUPRSONIC_BASE + path, {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + apiKey },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  var text = res.getContentText();
  var json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return { ok: false, status: code, error: "Invalid JSON response (HTTP " + code + ")" };
  }
  if (code === 402) {
    return {
      ok: false,
      status: 402,
      error: "Insufficient credits (0 charged). Top up at https://suprsonic.ai/plans#suprsonic-packs-heading"
    };
  }
  if (code < 200 || code >= 300 || json.success === false) {
    var detail = (json.error && (json.error.detail || json.error.title)) || ("HTTP " + code);
    return { ok: false, status: code, error: detail };
  }
  return { ok: true, status: code, data: json.data || {}, creditsUsed: json.credits_used || 0 };
}

function extractCaptionsText_(data) {
  if (!data) return "";
  if (data.captions && typeof data.captions.text === "string" && data.captions.text.trim()) {
    return data.captions.text.trim();
  }
  if (data.captions && Array.isArray(data.captions.lines)) {
    return data.captions.lines.map(function (l) { return l.text || ""; }).join(" ").trim();
  }
  if (typeof data.transcript === "string") return data.transcript.trim();
  return "";
}

/**
 * Fetch the full transcript (captions) of a public YouTube or TikTok video.
 * @param {string} url Public YouTube or TikTok URL.
 * @param {string=} lang Optional BCP-47 language code or "original".
 * @return {string} Transcript text (truncated to 45,000 chars for Google Sheets cell limit).
 * @customfunction
 */
function SUPRSONIC_TRANSCRIPT(url, lang) {
  if (!url) return "";
  var res = callSuprsonic_("/v1/video/info", {
    url: String(url).trim(),
    captions: lang ? String(lang).trim() : "original",
    caption_times: false
  });
  if (!res.ok) return "Error: " + res.error;
  var text = extractCaptionsText_(res.data);
  return text ? text.slice(0, 45000) : "No published captions";
}

/**
 * Fetch title, uploader, duration, and views for a public video URL.
 * @param {string} url Public video URL (YouTube, TikTok, Instagram, X, Facebook).
 * @return {string} Formatted video summary.
 * @customfunction
 */
function SUPRSONIC_VIDEO_INFO(url) {
  if (!url) return "";
  var res = callSuprsonic_("/v1/video/info", { url: String(url).trim() });
  if (!res.ok) return "Error: " + res.error;
  var d = res.data || {};
  return [d.title || "", d.uploader || "", d.duration_seconds ? d.duration_seconds + "s" : ""].filter(Boolean).join(" | ");
}

/**
 * Download a public video or extract MP3 audio and return the direct file URL.
 * @param {string} url Public video URL.
 * @param {string=} quality "720", "1080", or "480" (default "720").
 * @param {string=} format "mp4" or "mp3" (default "mp4").
 * @return {string} Direct downloadable file URL.
 * @customfunction
 */
function SUPRSONIC_VIDEO_DOWNLOAD(url, quality, format) {
  if (!url) return "";
  var res = callSuprsonic_("/v1/video/download", {
    url: String(url).trim(),
    quality: quality ? String(quality) : "720",
    format: format ? String(format) : "mp4"
  });
  if (!res.ok) return "Error: " + res.error;
  var d = res.data || {};
  if (d.download_url || d.url) return d.download_url || d.url;
  if (d.status === "processing" && d.job_id) {
    Utilities.sleep(15000);
    var poll = callSuprsonic_("/v1/video/download", { job_id: d.job_id });
    if (poll.ok && poll.data && (poll.data.download_url || poll.data.url)) {
      return poll.data.download_url || poll.data.url;
    }
    return "Processing (job_id: " + d.job_id + ")";
  }
  return "";
}

/**
 * Scrape any public webpage to clean Markdown.
 * @param {string} url Public HTTP/HTTPS URL.
 * @param {string=} mode "fast" (1 cr), "standard" JS rendering (2 cr), or "thorough" anti-bot (5 cr).
 * @return {string} Clean Markdown content (up to 45,000 chars).
 * @customfunction
 */
function SUPRSONIC_SCRAPE(url, mode) {
  if (!url) return "";
  var res = callSuprsonic_("/v1/scrape", {
    url: String(url).trim(),
    mode: mode ? String(mode).trim() : "fast",
    output: "markdown",
    main_content_only: true
  });
  if (!res.ok) return "Error: " + res.error;
  var md = (res.data && (res.data.markdown || res.data.content)) || "";
  return String(md).slice(0, 45000);
}

/**
 * Capture a rendered PNG screenshot of any public webpage.
 * @param {string} url Public HTTP/HTTPS URL.
 * @return {string} Hosted PNG screenshot URL.
 * @customfunction
 */
function SUPRSONIC_SCREENSHOT(url) {
  if (!url) return "";
  var res = callSuprsonic_("/v1/screenshots/capture", { url: String(url).trim(), full_page: false });
  if (!res.ok) return "Error: " + res.error;
  return (res.data && (res.data.screenshot_url || res.data.url)) || "";
}

/**
 * Detect technologies and CMS running on a public domain.
 * @param {string} domain Public domain (e.g. "stripe.com").
 * @return {string} Comma-separated list of detected technologies.
 * @customfunction
 */
function SUPRSONIC_SITE_INTEL(domain) {
  if (!domain) return "";
  var clean = String(domain).trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  var res = callSuprsonic_("/v1/sites/intel", { domain: clean, mode: "tech-stack" });
  if (!res.ok) return "Error: " + res.error;
  var techs = (res.data && res.data.technologies) || [];
  return techs.map(function (t) { return typeof t === "string" ? t : (t.name || ""); }).filter(Boolean).join(", ");
}

/**
 * Verify whether an email address is deliverable and non-disposable.
 * @param {string} email Email address to verify.
 * @return {string} Verification status ("valid", "invalid", "catch_all", etc.).
 * @customfunction
 */
function SUPRSONIC_VERIFY_EMAIL(email) {
  if (!email) return "";
  var res = callSuprsonic_("/v1/emails/verify", { email: String(email).trim().toLowerCase() });
  if (!res.ok) return "Error: " + res.error;
  var d = res.data || {};
  return d.status || (d.valid ? "valid" : "invalid");
}

/**
 * Run a live Google SERP search and return the top 3 results (title + URL).
 * @param {string} query Search query.
 * @return {string} Top 3 organic results separated by newlines.
 * @customfunction
 */
function SUPRSONIC_SEARCH(query) {
  if (!query) return "";
  var res = callSuprsonic_("/v1/search", { query: String(query).trim(), mode: "serp", num_results: 3 });
  if (!res.ok) return "Error: " + res.error;
  var items = (res.data && res.data.results) || [];
  return items.slice(0, 3).map(function (r) {
    return (r.title || "") + " (" + (r.url || r.link || "") + ")";
  }).join("\n");
}

function columnLetterToIndex_(col) {
  var s = String(col || "A").trim().toUpperCase().replace(/[^A-Z]/g, "");
  var idx = 0;
  for (var i = 0; i < s.length; i++) {
    idx = idx * 26 + (s.charCodeAt(i) - 64);
  }
  return Math.max(1, idx);
}

/**
 * Called by Sidebar.html: runs a Suprsonic workflow across a column of rows,
 * writing static values and skipping already-populated cells so completed rows are never re-billed.
 */
function runSuprsonicBatchColumn(opts) {
  var sheet = SpreadsheetApp.getActiveSheet();
  var inCol = columnLetterToIndex_(opts.inputCol || "A");
  var outCol = columnLetterToIndex_(opts.outputCol || "B");
  var startRow = Math.max(1, Number(opts.startRow) || 2);
  var maxRows = Math.min(100, Math.max(1, Number(opts.maxRows) || 50));
  var workflow = String(opts.workflow || "transcript");
  var lastRow = Math.min(sheet.getLastRow(), startRow + maxRows - 1);

  if (lastRow < startRow) {
    return { done: 0, skipped: 0, failed: 0, paused402: false, message: "No input rows found." };
  }

  var inputs = sheet.getRange(startRow, inCol, lastRow - startRow + 1, 1).getValues();
  var existing = sheet.getRange(startRow, outCol, lastRow - startRow + 1, 1).getValues();

  var done = 0;
  var skipped = 0;
  var failed = 0;
  var paused402 = false;

  for (var i = 0; i < inputs.length; i++) {
    var val = String(inputs[i][0] || "").trim();
    var already = String(existing[i][0] || "").trim();
    if (!val || already) {
      skipped++;
      continue;
    }

    var output = "";
    try {
      if (workflow === "transcript") output = SUPRSONIC_TRANSCRIPT(val);
      else if (workflow === "video-download") output = SUPRSONIC_VIDEO_DOWNLOAD(val, "720", "mp4");
      else if (workflow === "scrape") output = SUPRSONIC_SCRAPE(val, "fast");
      else if (workflow === "screenshot") output = SUPRSONIC_SCREENSHOT(val);
      else if (workflow === "site-intel") output = SUPRSONIC_SITE_INTEL(val);
      else if (workflow === "email-verify") output = SUPRSONIC_VERIFY_EMAIL(val);
      else output = SUPRSONIC_SEARCH(val);
    } catch (err) {
      output = "Error: " + err.message;
    }

    if (String(output).indexOf("Insufficient credits") !== -1) {
      paused402 = true;
      break;
    }

    sheet.getRange(startRow + i, outCol).setValue(output);
    SpreadsheetApp.flush();

    if (String(output).indexOf("Error:") === 0) failed++;
    else done++;
  }

  return {
    done: done,
    skipped: skipped,
    failed: failed,
    paused402: paused402,
    message: paused402
      ? "Paused on low credits after " + done + " completed rows. Add a $9/$29 pack at suprsonic.ai/plans and click Run again (completed rows are skipped automatically)."
      : "Finished: " + done + " done, " + skipped + " skipped, " + failed + " failed (0 credits charged on failures)."
  };
}
