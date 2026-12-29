# 07 - AUDIT lead magnet system (DEMO BUILD, also your own sales tool)
**Problem:** "DM me AUDIT" needs something real behind it.
**Workflow:** `../n8n-tested/07-audit-lead-magnet.json`
**How it works:** 7-question form (Never / Sometimes / Always) -> score 0-100 (higher = more manual work to automate) -> tier + personalised, ranked checklist -> in parallel: (1) HTML-escaped checklist -> PDF (Gotenberg) emailed to the lead, (2) instant email notification to you, and (3) lead logged to the `Leads` tab (`date, name, email, firm, score, tier, top_area`) followed by two follow-up DRAFTS after 2 and 3 more days. Because notification and Sheet logging run in parallel with Gotenberg, a PDF outage never drops a lead.
**Sample:** `sample_checklist.pdf` (regenerate with `python sample_checklist.py`). Edit the advice text in `scoring.js` and `Score And Personalise` to match your real offer.
**Before using on real people:** add a privacy line and opt-out option to the form, add basic spam/rate-limit protection before exposing the public form URL (since `Email Checklist To Lead` sends live emails), and replace all placeholder emails and signatures.
