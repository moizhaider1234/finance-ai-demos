# 01 - Invoice ingestion and auto-categorization (DEMO BUILD)
**Problem:** bookkeepers retype supplier invoices and decide categories one by one.
**Tools:** n8n (`../n8n-tested/01-invoice-ingestion.json`), Google Drive, Google Sheets, Google Gemini node (or swap for OpenAI/Claude), synthetic invoices.
**How it works:** PDF lands in a Drive folder -> non-PDF files are ignored (`Is PDF File?`) -> text extracted -> Gemini returns vendor, invoice no., date, currency, subtotal, tax, total, category + confidence -> deterministic code validates (`subtotal + tax = total`, finite numbers, required fields, `confidence >= 0.8`) -> clean rows go to `Processed`, anything doubtful goes to `Needs Review`. Every row is also appended to `All` for auditing and evaluation.
**Test data:** 20 invented invoices, 5 layouts, 10 US (sales tax) and 10 UK (VAT), `sample_invoices/` + `ground_truth.csv` (regenerate with `python tools/make_invoices.py`).

## Set up (about 20 minutes)
1. Import `../n8n-tested/01-invoice-ingestion.json` into n8n. Attach Google Drive, Google Sheets and Google Gemini credentials.
2. Make a Sheet with tabs `Processed`, `Needs Review`, `All` and header row: `file, link, vendor, invoice_number, date, currency, subtotal, tax_label, tax, total, category, category_confidence, reasoning, needs_review, review_reasons, processed_at`.
3. Replace every `PASTE_...` placeholder with your Sheet ID and Drive folder ID.
4. Drop the 20 PDFs into the folder and wait for the Sheet to fill.
5. Export the `All` tab as `results.csv`, then run `python evaluate.py results.csv`.

## Live demo test results
See [`../RESULTS.md`](../RESULTS.md) for the live Gemini run on the 20 synthetic invoices (20/20 across all fields, 0 unflagged errors, ~36s end-to-end) and caveats before quoting accuracy on real invoices. Record your own manual vs automated comparison in `../timing_log.csv`.
