# 02 - Overdue invoice chaser (DEMO BUILD, drafts only)
**Problem:** chasing late payers is repetitive and awkward, so it gets skipped.
**Workflow:** `../n8n-tested/02-overdue-invoice-chaser.json`
**How it works:** daily 9am run reads the `Invoices` tab. Paid rows are skipped. Overdue days (computed in UTC to avoid timezone off-by-one shifts) decide the tier: 1 to 13 days = friendly reminder, 14 to 29 = firmer follow-up, 30+ = final notice. A tier is only drafted once (tracked in `last_tier_sent`). US and UK variants differ in tone and wording and use `$` or `£` symbols. Gmail creates DRAFTS only. A Monday 8am flow drafts a weekly summary to the owner.
**Test data:** `invoices.csv` (12 fictional invoices, 2 paid, 2 not yet due). Import it as the `Invoices` tab. To reproduce the original Nov 2026 demo tiers (`1,1,2,3,3,3,3,1`) on any date, set `DEMO_TODAY = '2026-11-19'` in the two Code nodes.
**Verified offline:** `node tools/check_workflows.js` verifies the 8 drafted emails and exact tiers (`1,1,2,3,3,3,3,1`) while skipping paid and not-yet-due rows.
**Caveat in drafts-only mode:** `last_tier_sent` updates when a draft is created; if you discard a draft manually, reset `last_tier_sent` in the Sheet to re-draft that tier.
**To go live later:** switch Gmail from `draft/create` to `message/send`, and add your signature and payment link.
**Live run notes:** see [`../RESULTS.md`](../RESULTS.md) and record your manual vs review timings in `../timing_log.csv`.
