# 04 - Client onboarding workflow (DEMO BUILD)
**Problem:** every new client needs folders, a letter, a checklist and tasks, all set up by hand.
**Workflow:** `../n8n-tested/04-client-onboarding.json`
**How it works:** intake form -> normalise data (US/UK checklist differs, e.g. VAT vs state sales tax) -> Drive client folder + 5 subfolders -> copy the engagement letter template into `01 Engagement` and fill placeholders -> DRAFT document-checklist email and DRAFT welcome email -> 5 onboarding tasks appended to the `Onboarding Tasks` tab.
**Set up:** make a Google Doc from `engagement_letter_template.md`, replace every `PASTE_...` placeholder with your template Doc ID, clients root folder ID and Sheet ID, and update `FIRM_NAME` in `Normalize Intake`. `Onboarding Tasks` tab columns: `client, task, owner, status, due_in_days, created`.
**Not included (be honest on LinkedIn):** e-signature, and payment collection.
**Live run notes:** see [`../RESULTS.md`](../RESULTS.md) and record your manual vs automated timings in `../timing_log.csv`.
