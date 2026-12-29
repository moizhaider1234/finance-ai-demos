"""Offline sample of the monthly report (same maths as the n8n 'Calculate' node). Summary here is a fixed template;
in the workflow an LLM writes it from the same numbers. Run: python generate_report.py -> sample_report.pdf"""
import csv, os
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
from reportlab.lib import colors
here = os.path.dirname(__file__)
rows = list(csv.DictReader(open(os.path.join(here, "figures.csv"))))
calc = []
for r in rows:
    f = {k: float(v) for k, v in r.items() if k != "month"}
    opex = f["payroll"] + f["rent"] + f["marketing"] + f["software"] + f["other"]
    gp = f["revenue"] - f["cost_of_sales"]; np_ = gp - opex
    calc.append(dict(month=r["month"], revenue=f["revenue"], expenses=opex + f["cost_of_sales"], net=np_, margin=np_ / f["revenue"]))
CURRENCY = "$"  # change to "£" for UK clients
cur = calc[-1]
prev = calc[-2] if len(calc) >= 2 else None
def pct(a, b):
    if b is None or b == 0 or (b < 0 and a >= 0):
        return None
    return (a - b) / abs(b) * 100
rev_c = pct(cur["revenue"], prev["revenue"]) if prev else None
exp_c = pct(cur["expenses"], prev["expenses"]) if prev else None
net_c = pct(cur["net"], prev["net"]) if prev else None
margin_pts = (cur["margin"] - prev["margin"]) * 100 if prev else None
fmt = lambda x: f"{'-' if x < 0 else ''}{CURRENCY}{abs(x):,.0f}"
fmt_pct = lambda v: "n/a" if v is None else f"{v:+.1f}%"
fmt_pts = lambda v: "n/a" if v is None else f"{v:+.1f} pts"
mom_rev_phrase = f", {'up' if rev_c >= 0 else 'down'} {abs(rev_c):.1f}% on the previous month" if rev_c is not None else ""
summary = (f"In {cur['month']} revenue was {fmt(cur['revenue'])}{mom_rev_phrase}. "
           f"Total expenses were {fmt(cur['expenses'])} ({fmt_pct(exp_c)}), leaving a net profit of {fmt(cur['net'])} ({fmt_pct(net_c)}) and a margin of {cur['margin']*100:.1f}%. "
           f"The largest movement this month was net profit ({fmt_pct(net_c)}). Question to ask your bookkeeper: which costs moved most versus last month?")
plt.figure(figsize=(6.2, 2.6)); plt.bar([c["month"][2:] for c in calc], [c["revenue"] for c in calc], label="Revenue")
plt.plot([c["month"][2:] for c in calc], [c["net"] for c in calc], color="black", marker="o", label="Net profit")
plt.legend(); plt.xticks(rotation=45, fontsize=7); plt.tight_layout(); png = os.path.join(here, "_chart.png"); plt.savefig(png, dpi=160); plt.close()
S = getSampleStyleSheet(); doc = SimpleDocTemplate(os.path.join(here, "sample_report.pdf"), pagesize=A4)
t = Table([["Revenue", "Expenses", "Net profit", "Margin"], [fmt(cur["revenue"]), fmt(cur["expenses"]), fmt(cur["net"]), f"{cur['margin']*100:.1f}%"],
           [f"{fmt_pct(rev_c)} MoM", f"{fmt_pct(exp_c)} MoM", f"{fmt_pct(net_c)} MoM", fmt_pts(margin_pts)]])
t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey), ("GRID", (0, 0), (-1, -1), .5, colors.grey), ("ALIGN", (0, 0), (-1, -1), "CENTER")]))
doc.build([Paragraph(f"Monthly Report: {cur['month']}", S["Title"]), Paragraph("Sample Client Ltd (fictional). Demo report on synthetic data.", S["Italic"]), Spacer(1, 12), t, Spacer(1, 12),
           Paragraph("In plain English", S["Heading2"]), Paragraph(summary, S["BodyText"]), Spacer(1, 8), Image(png, width=420, height=176)])
os.remove(png); print(summary)
