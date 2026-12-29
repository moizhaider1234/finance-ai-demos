#!/usr/bin/env node
/**
 * Offline verification of all n8n-tested/*.json workflows:
 *  - Valid JSON & graph integrity (every connection source/target exists)
 *  - No leftover OpenAI/gpt-4o-mini payload wrappers
 *  - All Gemini nodes set thinkingBudget: 0
 *  - All JS Code nodes compile cleanly
 *  - Behavioural unit tests on key Code nodes (01 validation, 02 UTC tiering, 06 negative-profit MoM, 07 HTML escaping)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const WF_DIR = path.join(ROOT, 'n8n-tested');
const files = fs.readdirSync(WF_DIR).filter(f => f.endsWith('.json')).sort();

assert(files.length === 7, `Expected 7 workflow JSONs, found ${files.length}`);

function runCodeNode(jsCode, ctx) {
  const fn = new vm.Script(`(async function($json, $input, $, thisObj) { return await (async function() {\n${jsCode}\n}).call(thisObj); })`);
  const compiled = fn.runInThisContext();
  return compiled(ctx.$json, ctx.$input, ctx.$, ctx.thisObj || {});
}

(async () => {
  const workflows = {};
  let codeNodesChecked = 0;

  for (const file of files) {
    const full = path.join(WF_DIR, file);
    const raw = fs.readFileSync(full, 'utf8');
    assert(!raw.includes('gpt-4o-mini'), `${file}: contains leftover gpt-4o-mini reference`);

    const wf = JSON.parse(raw);
    workflows[file] = wf;
    const nodeMap = new Map(wf.nodes.map(n => [n.name, n]));

    // Check connections integrity
    for (const [src, conn] of Object.entries(wf.connections || {})) {
      assert(nodeMap.has(src), `${file}: connection source "${src}" not found in nodes`);
      for (const branch of (conn.main || [])) {
        for (const edge of branch) {
          assert(nodeMap.has(edge.node), `${file}: connection target "${edge.node}" not found in nodes`);
        }
      }
    }

    // Check Gemini nodes & JS Code node syntax
    for (const node of wf.nodes) {
      if (node.type === '@n8n/n8n-nodes-langchain.googleGemini') {
        assert.strictEqual(
          node.parameters?.options?.thinkingBudget,
          0,
          `${file} -> ${node.name}: expected thinkingBudget: 0`
        );
      }
      if (node.type === 'n8n-nodes-base.code' && node.parameters?.jsCode) {
        new vm.Script(`(async () => {\n${node.parameters.jsCode}\n})`);
        codeNodesChecked++;
      }
    }
  }

  // Unit test 01: Parse And Validate flags NaN/corrupted totals
  {
    const node = workflows['01-invoice-ingestion.json'].nodes.find(n => n.name === 'Parse And Validate');
    const out = await runCodeNode(node.parameters.jsCode, {
      $json: { text: JSON.stringify({ vendor: 'Acme', date: '2026-03-01', subtotal: '100', tax: '0', total: '$100', category: 'Utilities', category_confidence: 0.95 }) },
      $: () => ({ item: { json: { fileName: 'bad.pdf', fileUrl: '' } } })
    });
    assert.strictEqual(out.json.needs_review, 'YES', '01: corrupted total "$100" must flag needs_review=YES');
    assert(out.json.review_reasons.includes('invalid numeric field'), '01: should report invalid numeric field');
    assert.strictEqual(out.json.total, null, '01: NaN total should be sanitized to null');
  }

  // Unit test 02: Decide Tier And Write Email reproduces exact 8 drafts on 2026-11-19 regardless of timezone
  {
    const node = workflows['02-overdue-invoice-chaser.json'].nodes.find(n => n.name === 'Decide Tier And Write Email');
    const code = node.parameters.jsCode.replace('const DEMO_TODAY = null;', "const DEMO_TODAY = '2026-11-19';");
    const lines = fs.readFileSync(path.join(ROOT, '02-overdue-invoice-chaser', 'invoices.csv'), 'utf8').trim().split(/\r?\n/);
    const headers = lines[0].split(',');
    const items = lines.slice(1).map(l => {
      const vals = l.split(',');
      return { json: Object.fromEntries(headers.map((h, i) => [h, vals[i]])) };
    });
    const out = await runCodeNode(code, { $input: { all: () => items } });
    assert.deepStrictEqual(out.map(x => x.json.tier), [1, 1, 2, 3, 3, 3, 3, 1], '02: expected tiers [1,1,2,3,3,3,3,1]');
  }

  // Unit test 06: Calculate Metrics handles single-month data and loss->profit transitions cleanly
  {
    const node = workflows['06-monthly-report-generator.json'].nodes.find(n => n.name === 'Calculate Metrics');
    const oneMonth = await runCodeNode(node.parameters.jsCode, {
      $input: { all: () => [{ json: { month: '2026-10', revenue: 10000, cost_of_sales: 3000, payroll: 4000, rent: 1000, marketing: 500, software: 200, other: 100 } }] }
    });
    assert.strictEqual(oneMonth[0].json.mom.revenue_pct, null, '06: single-month MoM should be null');

    const lossToProfit = await runCodeNode(node.parameters.jsCode, {
      $input: {
        all: () => [
          { json: { month: '2026-09', revenue: 5000, cost_of_sales: 3000, payroll: 3000, rent: 0, marketing: 0, software: 0, other: 0 } }, // net -1000
          { json: { month: '2026-10', revenue: 8000, cost_of_sales: 3000, payroll: 3000, rent: 0, marketing: 0, software: 0, other: 0 } }  // net +2000
        ]
      }
    });
    assert.strictEqual(lossToProfit[0].json.mom.net_profit_pct, null, '06: loss-to-profit crossing zero should return null instead of -300%');
  }

  // Unit test 07: Build Checklist HTML escapes user input to prevent HTML/script injection into Gotenberg
  {
    const node = workflows['07-audit-lead-magnet.json'].nodes.find(n => n.name === 'Build Checklist HTML');
    let capturedHtml = '';
    await runCodeNode(node.parameters.jsCode, {
      $json: { name: '<script>alert(1)</script>', firm: 'A&B "Ltd"', score: 50, tier: 'Medium opportunity', headline: 'Test', actions: [{ area: 'Invoice entry', advice: 'Automate' }] },
      thisObj: { helpers: { prepareBinaryData: async (buf) => { capturedHtml = buf.toString('utf8'); return { data: 'ok' }; } } }
    });
    assert(!capturedHtml.includes('<script>'), '07: raw <script> tag must be escaped');
    assert(capturedHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), '07: escaped name expected');
    assert(capturedHtml.includes('A&amp;B &quot;Ltd&quot;'), '07: escaped firm expected');
  }

  console.log(`PASS: ${files.length} workflows validated, ${codeNodesChecked} Code nodes syntax-checked, all unit tests passed.`);
})().catch(err => {
  console.error('FAIL:', err);
  process.exit(1);
});
