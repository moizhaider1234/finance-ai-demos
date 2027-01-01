#!/usr/bin/env node
/**
 * Sync all 7 tested demo workflows from n8n-tested/*.json into a live n8n instance
 * via the official n8n Public REST API (/api/v1/workflows).
 *
 * Usage:
 *   N8N_BASE_URL="https://your-workspace.app.n8n.cloud" \
 *   N8N_API_KEY="your-n8n-api-key" \
 *   node tools/sync_n8n_workflows.mjs [--dry-run]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WF_DIR = path.resolve(__dirname, '..', 'n8n-tested');

const dryRun = process.argv.includes('--dry-run');
const baseUrl = (process.env.N8N_BASE_URL || '').replace(/\/+$/, '');
const apiKey = process.env.N8N_API_KEY || '';

if (!baseUrl || !apiKey) {
  console.error('Error: Set N8N_BASE_URL and N8N_API_KEY environment variables.');
  console.error('Example: N8N_BASE_URL="https://my.app.n8n.cloud" N8N_API_KEY="..." node tools/sync_n8n_workflows.mjs --dry-run');
  process.exit(1);
}

async function n8nFetch(endpoint, options = {}) {
  const url = `${baseUrl}/api/v1${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'X-N8N-API-KEY': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error(`n8n API ${options.method || 'GET'} ${endpoint} failed (${res.status}): ${typeof data === 'string' ? data : JSON.stringify(data)}`);
  }
  return data;
}

function buildWorkflowPayload(wf) {
  // Keep only fields accepted by n8n POST/PUT /api/v1/workflows
  return {
    name: wf.name,
    nodes: wf.nodes,
    connections: wf.connections,
    settings: wf.settings || {},
  };
}

async function main() {
  const files = fs.readdirSync(WF_DIR).filter((f) => f.endsWith('.json')).sort();
  if (files.length === 0) {
    throw new Error(`No workflow JSON files found in ${WF_DIR}`);
  }

  console.log(`Connecting to ${baseUrl} ...`);
  const existing = await n8nFetch('/workflows?limit=200');
  const existingList = Array.isArray(existing?.data) ? existing.data : [];
  const byName = new Map(existingList.map((w) => [w.name, w]));

  console.log(`Found ${existingList.length} existing workflow(s) on n8n.`);

  for (const file of files) {
    const wf = JSON.parse(fs.readFileSync(path.join(WF_DIR, file), 'utf8'));
    const payload = buildWorkflowPayload(wf);
    const match = byName.get(wf.name);

    if (dryRun) {
      console.log(`[DRY RUN] ${match ? `UPDATE id=${match.id}` : 'CREATE'} "${wf.name}" (${file})`);
      continue;
    }

    if (match) {
      const updated = await n8nFetch(`/workflows/${match.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      console.log(`UPDATED  "${updated.name}" (id=${updated.id})`);
    } else {
      const created = await n8nFetch('/workflows', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      console.log(`CREATED  "${created.name}" (id=${created.id})`);
    }
  }

  console.log(dryRun ? 'Dry run complete. Re-run without --dry-run to apply.' : 'All workflows synced successfully.');
}

main().catch((err) => {
  console.error('Sync failed:', err.message);
  process.exit(1);
});
