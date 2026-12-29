# 06 - Monthly report generator (DEMO BUILD)
**Problem:** month-end reports are rebuilt by hand in spreadsheets, then written up in plain English.
**Workflow:** `../n8n-tested/06-monthly-report-generator.json`
**How it works:** monthly trigger -> read `Figures` tab (`figures.csv`) -> deterministic code calculates gross profit, expenses, net profit, margin and month-on-month change (safely handling single-month histories and loss-to-profit transitions) -> Gemini writes a 120-160 word summary using ONLY those numbers -> escaped HTML -> PDF via Gotenberg (`docker run -p 3000:3000 gotenberg/gotenberg:8`) -> Gmail DRAFT to the client with the PDF attached. Change `CURRENCY` in `Calculate Metrics` (`$` / `£`) to match the client.
**Sample output:** `sample_report.pdf` (made by `python generate_report.py`; the summary there is a fixed template, Gemini writes it in n8n).
**Accuracy note:** all numbers come from code, not the LLM. Have a human read each summary before sending.
**Live run notes:** see [`../RESULTS.md`](../RESULTS.md) and record your manual vs proofreading timings in `../timing_log.csv`.
