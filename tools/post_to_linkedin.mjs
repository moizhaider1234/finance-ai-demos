#!/usr/bin/env node
/**
 * Publish one of the prepared demo posts from LINKEDIN.md to LinkedIn via the official REST API.
 *
 * Required LinkedIn OAuth 2.0 scopes: openid, profile, w_member_social
 *
 * Usage:
 *   node tools/post_to_linkedin.mjs --post POST_1 --dry-run
 *   LINKEDIN_ACCESS_TOKEN="..." node tools/post_to_linkedin.mjs --post POST_1
 *   LINKEDIN_ACCESS_TOKEN="..." node tools/post_to_linkedin.mjs --text "Custom post text"
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LINKEDIN_MD = path.resolve(__dirname, '..', 'LINKEDIN.md');

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && idx + 1 < process.argv.length ? process.argv[idx + 1] : null;
}

const dryRun = process.argv.includes('--dry-run');
const postId = getArg('--post');
const rawText = getArg('--text');
const linkedinVersion = process.env.LINKEDIN_API_VERSION || '202601';

function extractPostFromMarkdown(id) {
  const md = fs.readFileSync(LINKEDIN_MD, 'utf8');
  const pattern = new RegExp(`###\\s+${id}[^\\n]*\\n+\`\`\`text\\n([\\s\\S]*?)\\n\`\`\``, 'm');
  const match = md.match(pattern);
  if (!match) {
    throw new Error(`Could not find post "${id}" in LINKEDIN.md (expected POST_1 .. POST_5).`);
  }
  return match[1].trim();
}

async function getAuthorUrn(token) {
  if (process.env.LINKEDIN_AUTHOR_URN) {
    return process.env.LINKEDIN_AUTHOR_URN;
  }
  const res = await fetch('https://api.linkedin.com/v2/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok || !data.sub) {
    throw new Error(`Failed to fetch LinkedIn userinfo (${res.status}): ${JSON.stringify(data)}`);
  }
  return `urn:li:person:${data.sub}`;
}

async function publishPost(token, authorUrn, commentary) {
  const res = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
      'LinkedIn-Version': linkedinVersion,
    },
    body: JSON.stringify({
      author: authorUrn,
      commentary,
      visibility: 'PUBLIC',
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`LinkedIn post publish failed (${res.status}): ${errBody}`);
  }
  return res.headers.get('x-restli-id') || 'published';
}

async function main() {
  const commentary = rawText || (postId ? extractPostFromMarkdown(postId) : null);
  if (!commentary) {
    console.error('Usage: node tools/post_to_linkedin.mjs --post POST_1 [--dry-run]');
    process.exit(1);
  }

  if (dryRun) {
    console.log('--- DRY RUN POST PREVIEW ---');
    console.log(commentary);
    console.log('--- END PREVIEW ---');
    return;
  }

  const token = process.env.LINKEDIN_ACCESS_TOKEN || '';
  if (!token) {
    console.error('Error: Set LINKEDIN_ACCESS_TOKEN environment variable (scopes: openid, profile, w_member_social).');
    process.exit(1);
  }

  const authorUrn = await getAuthorUrn(token);
  const createdId = await publishPost(token, authorUrn, commentary);
  console.log(`Published to LinkedIn (${authorUrn}) -> Post URN: ${createdId}`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
