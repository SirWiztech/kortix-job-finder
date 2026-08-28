/* ═══════════════════════════════════════════════════════════════════
   Facebook Customer Finder — Client App
   ═══════════════════════════════════════════════════════════════════ */

const form = document.getElementById("scrape-form");
const runBtn = document.getElementById("run-btn");
const stopBtn = document.getElementById("stop-btn");
const resultsBtn = document.getElementById("results-btn");
const clearLogsBtn = document.getElementById("clear-logs-btn");
const customerState = document.getElementById("customer-state");
const customerMessage = document.getElementById("customer-message");
const logOutput = document.getElementById("log-output");
const progressText = document.getElementById("progress-text");
const progressPercent = document.getElementById("progress-percent");
const progressFill = document.getElementById("progress-fill");
const historyList = document.getElementById("history-list");
const deleteAllRunsBtn = document.getElementById("delete-all-runs-btn");
const themeToggle = document.getElementById("theme-toggle");
const themeLabel = document.getElementById("theme-label");
const themeIcon = document.getElementById("theme-icon");
const copyEmailBtn = document.getElementById("copy-email-btn");
const resultsModal = document.getElementById("results-modal");
const resultsBody = document.getElementById("results-body");
const copyResultsBtn = document.getElementById("copy-results-btn");
const closeModalBtn = document.getElementById("close-modal-btn");
const modalCopied = document.getElementById("modal-copied");

let currentResultsJobId = null;
const CLIENT_ID_KEY = "fb_finder_client_id";
const THEME_KEY = "fb_finder_theme";
let currentJobId = null;
let autoScrollLogs = true;

/* ─── Lucide Icon Helpers ───────────────────────────────────────── */
function icon(name, cls = "") {
  return `<i data-lucide="${name}"${cls ? ` class="${cls}"` : ""}></i>`;
}

function refreshIcons() {
  lucide.createIcons();
}

/* ─── Client ID ─────────────────────────────────────────────────── */
function getClientId() {
  const existing = localStorage.getItem(CLIENT_ID_KEY);
  if (existing) return existing;
  const next = window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `client-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  localStorage.setItem(CLIENT_ID_KEY, next);
  return next;
}

const clientId = getClientId();

/* ─── Theme ─────────────────────────────────────────────────────── */
function applyTheme(theme) {
  const normalized = theme === "dark" ? "dark" : "light";
  document.body.setAttribute("data-theme", normalized);
  if (themeLabel) themeLabel.textContent = normalized === "dark" ? "Light Mode" : "Dark Mode";
  if (themeIcon) {
    themeIcon.setAttribute("data-lucide", normalized === "dark" ? "sun" : "moon");
    refreshIcons();
  }
}

function resolveInitialTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "dark" || stored === "light") return stored;
  if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  return "light";
}

applyTheme(resolveInitialTheme());

themeToggle?.addEventListener("click", () => {
  const current = document.body.getAttribute("data-theme") || "light";
  const next = current === "dark" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
});

/* ─── Copy Email ────────────────────────────────────────────────── */
copyEmailBtn?.addEventListener("click", async () => {
  const email = copyEmailBtn.dataset.email || "kortixdigital@gmail.com";
  let copied = false;
  try {
    await navigator.clipboard.writeText(email);
    copied = true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = email;
    ta.setAttribute("readonly", "");
    ta.style.position = "absolute";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    copied = document.execCommand("copy");
    document.body.removeChild(ta);
  }
  const original = copyEmailBtn.innerHTML;
  copyEmailBtn.innerHTML = copied
    ? `${icon("check-circle")} Copied!`
    : `${icon("x-circle")} Failed`;
  refreshIcons();
  setTimeout(() => { copyEmailBtn.innerHTML = original; refreshIcons(); }, 1500);
});

/* ─── Log Auto-scroll ───────────────────────────────────────────── */
logOutput?.addEventListener("scroll", () => {
  autoScrollLogs = logOutput.scrollTop + logOutput.clientHeight >= logOutput.scrollHeight - 20;
});

/* ─── Helpers ───────────────────────────────────────────────────── */
function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setBadge(status) {
  customerState.textContent = status ? status.charAt(0).toUpperCase() + status.slice(1) : "Idle";
  customerState.className = `badge badge-${status || "idle"}`;
}

function setProgress(percent, text) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  progressFill.style.width = `${p}%`;
  progressPercent.textContent = `${p}%`;
  progressText.textContent = text || "Ready";
}

function formatRunTime(ts) {
  if (!ts) return "Just now";
  return new Date(ts * 1000).toLocaleString();
}

/* ─── Render History ────────────────────────────────────────────── */
function renderHistory(jobs) {
  if (!historyList) return;

  if (!jobs?.length) {
    historyList.innerHTML = `
      <div class="empty-state">
        ${icon("search", "empty-icon-lucide")}
        <p class="empty-title">No searches yet</p>
        <p class="empty-subtitle">Run your first search to see results here</p>
      </div>`;
    refreshIcons();
    return;
  }

  historyList.innerHTML = jobs.map((job) => {
    const hasRecords = job.status === "completed" && (job.captured_posts || 0) > 0;
    const resultsHtml = hasRecords
      ? `<button class="btn btn-results btn-sm view-results-btn" data-job-id="${escapeHtml(job.job_id)}">
           ${icon("eye")} View Results
         </button>`
      : `<span class="btn btn-results btn-sm disabled">No Results</span>`;
    const delDisabled = job.status === "running" || job.status === "queued";
    const whenLabel = job.finished_at ? "Finished" : "Started";
    const whenValue = job.finished_at || job.created_at;

    return `
      <article class="history-item">
        <div class="history-main">
          <div class="history-top">
            <strong>${escapeHtml(job.search_word || "Untitled search")}</strong>
            <span class="badge badge-${escapeHtml(job.status || "idle")}">${escapeHtml(job.status || "idle")}</span>
          </div>
          <p class="history-meta">
            ${escapeHtml(`${job.group_links_number} groups · ${job.posts_from_each_group} posts/group`)}
          </p>
          <p class="history-meta">${escapeHtml(`${whenLabel}: ${formatRunTime(whenValue)}`)}</p>
        </div>
        <div class="history-actions">
          ${resultsHtml}
          <button class="history-delete" ${delDisabled ? "disabled" : ""} data-job-id="${escapeHtml(job.job_id)}">
            ${icon("trash-2")} Delete
          </button>
        </div>
      </article>`;
  }).join("");
  refreshIcons();
}

/* ─── Set Customer UI ───────────────────────────────────────────── */
function setCustomerUi(job) {
  if (!job) {
    currentJobId = null;
    setBadge("idle");
    customerMessage.textContent = "No active search. Start a new search above.";
    setProgress(0, "Ready");
    stopBtn.disabled = true;
    resultsBtn.disabled = true;
    resultsBtn.classList.remove("ready");
    currentResultsJobId = null;
    return;
  }

  currentJobId = job.job_id;
  setBadge(job.status);

  if (job.status === "queued" && Number(job.queue_position) > 0) {
    customerMessage.textContent = `Queued — position ${job.queue_position} in line.`;
  } else {
    customerMessage.textContent = job.message || "Working...";
  }

  setProgress(job.progress_percent, job.progress_text);

  const owner = job.owner_client_id === clientId;
  stopBtn.disabled = !owner || ["queued", "running"].includes(job.status);

  const hasResults = job.status === "completed" && job.captured_posts > 0;
  resultsBtn.disabled = !hasResults;
  if (hasResults) {
    resultsBtn.classList.add("ready");
    currentResultsJobId = job.job_id;
  } else {
    resultsBtn.classList.remove("ready");
  }

  if (job.logs?.length) {
    const wasAtBottom = autoScrollLogs;
    logOutput.textContent = job.logs.join("\n");
    if (wasAtBottom) logOutput.scrollTop = logOutput.scrollHeight;
  } else {
    logOutput.textContent = "Waiting for activity...";
  }
}

/* ─── Fetch State ───────────────────────────────────────────────── */
async function refreshActiveCustomer() {
  if (currentJobId) {
    const r = await fetch(`/api/jobs/${currentJobId}`);
    if (r.ok) {
      const d = await r.json();
      setCustomerUi(d.job);
      return;
    }
    currentJobId = null;
  }
  const r = await fetch(`/api/active-job?client_id=${encodeURIComponent(clientId)}`);
  const d = await r.json();
  setCustomerUi(d.job || null);
}

async function refreshHistory() {
  if (!historyList) return [];
  const r = await fetch(`/api/jobs?client_id=${encodeURIComponent(clientId)}`);
  const d = await r.json();
  const jobs = d.jobs || [];
  renderHistory(jobs);
  updateMetrics(jobs);
  return jobs;
}

/* ─── Start Search ──────────────────────────────────────────────── */
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    search_word: document.getElementById("search_word").value.trim(),
    group_links_number: document.getElementById("group_links_number").value.trim(),
    posts_from_each_group: document.getElementById("posts_from_each_group").value.trim(),
    client_id: clientId,
  };

  runBtn.disabled = true;
  customerMessage.textContent = "Starting search...";

  try {
    const r = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json();
    if (!r.ok) {
      customerMessage.textContent = d.error || "Could not start search.";
    } else {
      setCustomerUi(d.job);
      refreshHistory().catch(() => {});
    }
  } catch {
    customerMessage.textContent = "Network error — could not start search.";
  }

  runBtn.disabled = false;
});

/* ─── Stop ──────────────────────────────────────────────────────── */
stopBtn?.addEventListener("click", async () => {
  if (!currentJobId) return;
  stopBtn.disabled = true;
  const r = await fetch(`/api/jobs/${currentJobId}/stop`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId }),
  });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    customerMessage.textContent = d.error || "Could not stop search.";
  }
});

/* ─── Clear Logs ────────────────────────────────────────────────── */
clearLogsBtn?.addEventListener("click", async () => {
  if (!currentJobId) {
    logOutput.textContent = "Logs cleared.";
    return;
  }
  try {
    const r = await fetch(`/api/jobs/${currentJobId}/clear-logs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: clientId }),
    });
    if (!r.ok) throw new Error("Could not clear logs.");
    logOutput.textContent = "Logs cleared.";
    autoScrollLogs = true;
  } catch (err) {
    customerMessage.textContent = err.message;
  }
});

/* ─── Delete History ────────────────────────────────────────────── */
historyList?.addEventListener("click", async (e) => {
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;

  // Delete single
  const delBtn = target.closest(".history-delete");
  if (delBtn) {
    const id = delBtn.dataset.jobId;
    if (!id || !window.confirm("Delete this search?")) return;
    delBtn.disabled = true;
    try {
      await fetch(`/api/jobs/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: clientId }),
      });
      refreshHistory();
    } catch (err) {
      customerMessage.textContent = err.message || "Could not delete.";
    }
    return;
  }

  // View results
  const viewBtn = target.closest(".view-results-btn");
  if (viewBtn) {
    const id = viewBtn.dataset.jobId;
    if (id) fetchAndShowResults(id);
  }
});

deleteAllRunsBtn?.addEventListener("click", async () => {
  if (!window.confirm("Delete all search history?")) return;
  deleteAllRunsBtn.disabled = true;
  try {
    await fetch("/api/jobs", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: clientId }),
    });
    refreshHistory();
  } catch (err) {
    customerMessage.textContent = err.message || "Could not delete.";
  }
  deleteAllRunsBtn.disabled = false;
});

/* ─── Results Button ────────────────────────────────────────────── */
resultsBtn?.addEventListener("click", () => {
  if (currentResultsJobId) fetchAndShowResults(currentResultsJobId);
});

/* ─── Results Modal ─────────────────────────────────────────────── */
function openModal() {
  if (resultsModal) resultsModal.style.display = "flex";
}

function closeModal() {
  if (resultsModal) resultsModal.style.display = "none";
  if (modalCopied) modalCopied.style.display = "none";
}

closeModalBtn?.addEventListener("click", closeModal);

resultsModal?.addEventListener("click", (e) => {
  if (e.target === resultsModal) closeModal();
});

function renderResultsTable(records) {
  if (!records?.length) {
    resultsBody.innerHTML = `
      <div class="empty-state">
        ${icon("inbox", "empty-icon-lucide")}
        <p class="empty-title">No results found</p>
      </div>`;
    refreshIcons();
    return;
  }

  const rows = records.map((r, i) => {
    const link = r.post_link
      ? `<a href="${escapeHtml(r.post_link)}" target="_blank" rel="noopener">${escapeHtml(r.post_link)}</a>`
      : "—";
    return `<tr>
      <td style="text-align:center">${i + 1}</td>
      <td>${escapeHtml(r.author_name)}</td>
      <td style="white-space:nowrap">${escapeHtml(r.post_time)}</td>
      <td>${escapeHtml(r.post_content)}</td>
      <td>${link}</td>
    </tr>`;
  }).join("");

  resultsBody.innerHTML = `
    <table class="results-table">
      <thead><tr>
        <th style="width:40px">#</th>
        <th style="width:150px">Author</th>
        <th style="width:100px">Time</th>
        <th>Content</th>
        <th style="width:260px">Link</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function buildCopyText(records) {
  if (!records?.length) return "No results.";
  return records.map((r, i) => {
    const parts = [
      `${i + 1}. Author: ${r.author_name || ""}`,
      `Time: ${r.post_time || ""}`,
      `Content: ${r.post_content || ""}`,
    ];
    if (r.post_link) parts.push(`Link: ${r.post_link}`);
    return parts.join("\n");
  }).join("\n\n");
}

async function fetchAndShowResults(jobId) {
  currentResultsJobId = jobId;
  resultsBody.innerHTML = `<div class="empty-state"><p class="empty-subtitle">Loading results...</p></div>`;
  openModal();
  try {
    const r = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/records`);
    const d = await r.json();
    renderResultsTable(d.records || []);
  } catch {
    resultsBody.innerHTML = `<div class="empty-state"><p class="empty-subtitle">Could not load results.</p></div>`;
  }
}

copyResultsBtn?.addEventListener("click", async () => {
  if (!currentResultsJobId) return;
  try {
    const r = await fetch(`/api/jobs/${encodeURIComponent(currentResultsJobId)}/records`);
    const d = await r.json();
    const text = buildCopyText(d.records || []);
    await navigator.clipboard.writeText(text);
    modalCopied.style.display = "block";
    refreshIcons();
    setTimeout(() => { modalCopied.style.display = "none"; }, 1800);
  } catch {
    modalCopied.textContent = "Copy failed";
    modalCopied.style.display = "block";
    setTimeout(() => {
      modalCopied.innerHTML = `${icon("check-circle")} Leads copied to clipboard!`;
      refreshIcons();
      modalCopied.style.display = "none";
    }, 1800);
  }
});

/* ─── Hero Metrics ─────────────────────────────────────────────── */
function updateMetrics(jobs) {
  const leadsEl = document.getElementById("metric-leads");
  const groupsEl = document.getElementById("metric-groups");
  const runsEl = document.getElementById("metric-runs");
  if (!jobs?.length) return;
  let totalLeads = 0;
  let totalGroups = 0;
  let totalRuns = jobs.length;
  for (const j of jobs) {
    totalLeads += Number(j.captured_posts) || 0;
    totalGroups += Number(j.group_links_number) || 0;
  }
  if (leadsEl) animateCount(leadsEl, totalLeads);
  if (groupsEl) animateCount(groupsEl, totalGroups);
  if (runsEl) animateCount(runsEl, totalRuns);
}

function animateCount(el, target) {
  const current = parseInt(el.textContent) || 0;
  if (current === target) return;
  const duration = 600;
  const start = performance.now();
  function tick(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(current + (target - current) * eased);
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ─── Polling ───────────────────────────────────────────────────── */
setInterval(() => {
  Promise.all([refreshActiveCustomer(), refreshHistory()]).catch(() => {});
}, 1500);

Promise.all([refreshActiveCustomer(), refreshHistory()]).catch(() => {});
