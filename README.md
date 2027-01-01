![Numilar — AI Workflows for Accounting & Bookkeeping Firms](assets/linkedin-banner.png)

# Numilar — Finance AI Automation Demos (n8n)

Seven working, **human-in-the-loop** AI automation demos engineered at **Numilar** (by Moiz Haider) for US and UK accounting firms, bookkeepers, and finance-adjacent businesses.

> **Transparency note:** All data in this repository is synthetic. These are working demo builds designed to demonstrate architecture, guardrails, and reliability—not client results.

**Connect & Free Audit:** [LinkedIn (`linkedin.com/in/moiz-h`)](https://www.linkedin.com/in/moiz-h/) · [Email (`moizhaiderrr@gmail.com`)](mailto:moizhaiderrr@gmail.com) · DM **"AUDIT"** on LinkedIn for a free 15-minute AI readiness checklist for your firm.

---

## Live Demo Showcase (7 Workflows)

Every workflow is engineered with **accountant-first guardrails**: AI drafts emails, categorizes clean entries, and suggests matches—while your team approves exceptions and keeps a full audit trail.

| # | Demo Workflow | Problem Solved | Human-in-the-Loop Safeguard | Verified Demo Benchmark (`RESULTS.md`) | Folder |
|---|---|---|---|---|---|
| 1 | **Invoice Ingestion & Categorization** | Manual PDF data entry & coding | Flags low-confidence, mismatched math, or bad fields to review queue | **20/20** synthetic PDFs extracted cleanly in ~36s (live Gemini run) | [`01-invoice-ingestion`](01-invoice-ingestion) |
| 2 | **Overdue Invoice Chaser** | Chasing late receivables every week | Creates **Gmail drafts** (never auto-sends) with US/UK tiered wording | **8 tiered drafts** generated from 12 sample invoices (live run) | [`02-overdue-invoice-chaser`](02-overdue-invoice-chaser) |
| 3 | **Bank Reconciliation Helper** | Tedious transaction matching | Auto-matches clean rows; queues exceptions with AI-suggested entries for approval | **85/100** matched, **0** wrong matches, **15** exceptions queued | [`03-bank-reconciliation`](03-bank-reconciliation) |
| 4 | **Client Onboarding Automation** | Slow, inconsistent new-client setup | Drafts welcome emails & populates engagement letter for sign-off | Folder + 5 subfolders, filled engagement letter, 2 drafts, 5 tasks (live run) | [`04-client-onboarding`](04-client-onboarding) |
| 5 | **SOP & Client FAQ Assistant** | Repetitive team & client questions | Grounded strictly in firm docs; **refuses tax advice** & escalates unclear queries | Answered fee query with source, refused tax advice, escalated out-of-scope (live run) | [`05-sop-faq-assistant`](05-sop-faq-assistant) |
| 6 | **Monthly P&L Report Generator** | Hours spent writing monthly client commentary | Exact deterministic math in Code node; AI writes narrative commentary only | Verified P&L math + narrative HTML/PDF report (live run) | [`06-monthly-report-generator`](06-monthly-report-generator) |
| 7 | **AI Readiness `AUDIT` Lead Magnet** | Qualifying automation prospects | Deterministic 7-question scoring + safe HTML escaping + lead log | Scored test lead `36/100`, emailed summary, logged to Sheet (live run) | [`07-audit-lead-magnet`](07-audit-lead-magnet) |

---

## Production Swap (Demo Stack -> Your Firm's Stack)

These demos run on Google Drive, Google Sheets, and Gmail so any firm or technical reviewer can import and test them in minutes. In a live client deployment, the exact same workflow architecture connects cleanly to your production stack:

- **Google Drive ->** Dext / Hubdoc / SharePoint / Karbon document storage
- **Google Sheets ->** Xero / QuickBooks Online API (or PostgreSQL / Airtable for ops logs)
- **Gmail drafts ->** Firm email / Karbon / Slack approval queue

---

## Honest Technical Status

- **Import these:** [`n8n-tested/*.json`](n8n-tested/) are exports of all 7 workflows built and run in a real n8n Cloud instance (see [`RESULTS.md`](RESULTS.md)). Credentials, Sheet/Drive/folder IDs, and email addresses were stripped: replace every `PASTE_...`, `YOUR_...`, and `...@example.com` placeholder and attach your own credentials.
- **AI step:** All AI workflows use n8n's built-in Google Gemini node (`gemini-3-flash-preview` with `thinkingBudget: 0` to prevent output truncation; works on n8n AI credits with no extra API key required).
- **Not tested live:** HTML-to-PDF rendering via Gotenberg (needs a Gotenberg server reachable from n8n), live external webhook/form submissions, and multi-day waits.
- **Offline verification:** Run `node tools/check_workflows.js` to validate all 7 workflow JSONs, syntax-check all 19 JS Code nodes, and run edge-case unit tests.

---

## Setup, Sync & Tools

### 1. Validate Workflows Locally
```bash
node tools/check_workflows.js
```

### 2. Push All 7 Demos Directly to Your n8n Instance
Export your n8n URL and API key (from **n8n -> Settings -> n8n API**), then preview or sync:
```bash
# Dry run (no changes made)
N8N_BASE_URL="https://your-workspace.app.n8n.cloud" N8N_API_KEY="your-key" node tools/sync_n8n_workflows.mjs --dry-run

# Create or update all 7 workflows in n8n
N8N_BASE_URL="https://your-workspace.app.n8n.cloud" N8N_API_KEY="your-key" node tools/sync_n8n_workflows.mjs
```

### 3. LinkedIn Launch Kit & Automated Posting
- Complete profile copy, banner (`assets/linkedin-banner.png`), and 5 demo launch posts live in [`LINKEDIN.md`](LINKEDIN.md).
- Import [`tools/linkedin-post-publisher.n8n.json`](tools/linkedin-post-publisher.n8n.json) into n8n to publish via n8n's built-in LinkedIn OAuth2 node, **or** run `tools/post_to_linkedin.mjs` with a LinkedIn OAuth2 access token (`w_member_social`, `openid`, `profile`).

### 4. Regenerate Synthetic Test Data
```bash
pip install -r requirements.txt
python3 tools/make_invoices.py
python3 tools/make_bank_data.py
```

### Recommended Import & Recording Order
Import and test **1 -> 2 -> 3 -> 5 -> 4 -> 6 -> 7**. Record timings in [`timing_log.csv`](timing_log.csv), capture a 60–90 second Loom walkthrough of each workflow running end-to-end, and pin the top two demos to LinkedIn Featured.
