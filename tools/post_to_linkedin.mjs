#!/usr/bin/env node
/**
 * Publish a prepared demo post from LINKEDIN.md to LinkedIn via official LinkedIn APIs,
 * supporting text-only, native image, native MP4 video, and swipeable PDF carousel (Document) posts.
 *
 * Required LinkedIn OAuth 2.0 scopes: openid, profile, w_member_social
 *
 * Usage:
 *   node tools/post_to_linkedin.mjs --post POST_2 --video assets/videos/03-bank-reconciliation-demo.mp4 [--dry-run]
 *   node tools/post_to_linkedin.mjs --post POST_3 --document assets/carousels/post3-overdue-chaser-carousel.pdf --doc-title "Overdue Invoice Chaser (n8n Demo)"
 *   node tools/post_to_linkedin.mjs --post POST_1 --image assets/linkedin-banner.png
 */
import fs from 'node:fs';
import os from 'node:os';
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
const imagePath = getArg('--image');
const videoPath = getArg('--video');
const documentPath = getArg('--document');
const docTitle = getArg('--doc-title') || 'Numilar — Finance AI Workflow Demo';
const linkedinVersion = process.env.LINKEDIN_API_VERSION || '202611';

function loadEnvFallback() {
  const envFile = path.join(os.homedir(), '.config', 'numilar', 'linkedin.env');
  const out = {};
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const idx = line.indexOf('=');
      if (idx > 0) {
        out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    }
  }
  return out;
}

function extractPostFromMarkdown(id) {
  const md = fs.readFileSync(LINKEDIN_MD, 'utf8');
  const pattern = new RegExp(`###\\s+${id}[^\\n]*\\n+\`\`\`text\\n([\\s\\S]*?)\\n\`\`\``, 'm');
  const match = md.match(pattern);
  if (!match) {
    throw new Error(`Could not find post "${id}" in LINKEDIN.md (expected POST_1 .. POST_5).`);
  }
  return match[1].trim();
}

async function getAuthorUrn(token, fallbackUrn) {
  if (process.env.LINKEDIN_AUTHOR_URN || fallbackUrn) {
    return process.env.LINKEDIN_AUTHOR_URN || fallbackUrn;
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

async function uploadV2Asset(token, authorUrn, filePath, recipe, contentType) {
  const regRes = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: [recipe],
        owner: authorUrn,
        serviceRelationships: [{ relationshipType: 'OWNER', identifier: 'urn:li:userGeneratedContent' }],
      },
    }),
  });
  const regData = await regRes.json();
  if (!regRes.ok) {
    throw new Error(`registerUpload failed (${regRes.status}): ${JSON.stringify(regData)}`);
  }
  const uploadUrl = regData.value.uploadMechanism['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'].uploadUrl;
  const assetUrn = regData.value.asset;

  const bytes = fs.readFileSync(filePath);
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': contentType,
    },
    body: bytes,
  });
  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`Asset binary upload failed (${putRes.status}): ${errText}`);
  }
  return assetUrn;
}

async function waitForAssetReady(token, assetUrn, maxAttempts = 20) {
  const assetId = assetUrn.split(':').pop();
  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(`https://api.linkedin.com/v2/assets/${assetId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      const status = data?.recipes?.[0]?.status;
      if (status === 'AVAILABLE') return;
      if (status === 'CLIENT_ERROR' || status === 'PROCESSING_FAILED') {
        throw new Error(`LinkedIn asset processing failed: ${JSON.stringify(data)}`);
      }
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

async function publishUgcPost(token, authorUrn, commentary, mediaCategory = 'NONE', assetUrn = null, mediaTitle = null) {
  const shareContent = {
    shareCommentary: { text: commentary },
    shareMediaCategory: mediaCategory,
  };
  if (assetUrn && mediaCategory !== 'NONE') {
    shareContent.media = [
      {
        status: 'READY',
        media: assetUrn,
        ...(mediaTitle ? { title: { text: mediaTitle } } : {}),
      },
    ];
  }
  const res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      author: authorUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: { 'com.linkedin.ugc.ShareContent': shareContent },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
    }),
  });
  const body = await res.text();
  if (!res.ok) {
    throw new Error(`LinkedIn ugcPosts publish failed (${res.status}): ${body}`);
  }
  let id = res.headers.get('x-restli-id');
  if (!id && body) {
    try { id = JSON.parse(body).id; } catch {}
  }
  return id || 'published';
}

async function publishDocumentCarousel(token, authorUrn, commentary, pdfPath, title) {
  const initRes = await fetch('https://api.linkedin.com/rest/documents?action=initializeUpload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
      'LinkedIn-Version': linkedinVersion,
    },
    body: JSON.stringify({ initializeUploadRequest: { owner: authorUrn } }),
  });
  const initData = await initRes.json();
  if (!initRes.ok) {
    throw new Error(`documents initializeUpload failed (${initRes.status}): ${JSON.stringify(initData)}`);
  }
  const uploadUrl = initData.value.uploadUrl;
  const docUrn = initData.value.document;

  const pdfBytes = fs.readFileSync(pdfPath);
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/pdf',
    },
    body: pdfBytes,
  });
  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`PDF upload failed (${putRes.status}): ${errText}`);
  }

  // Wait briefly for LinkedIn to index the PDF document
  await new Promise((r) => setTimeout(r, 4000));

  const postRes = await fetch('https://api.linkedin.com/rest/posts', {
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
      content: {
        media: {
          title,
          id: docUrn,
        },
      },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    }),
  });
  const postBody = await postRes.text();
  if (!postRes.ok) {
    throw new Error(`LinkedIn /rest/posts carousel publish failed (${postRes.status}): ${postBody}`);
  }
  return postRes.headers.get('x-restli-id') || 'published';
}

async function main() {
  const commentary = rawText || (postId ? extractPostFromMarkdown(postId) : null);
  if (!commentary) {
    console.error('Usage: node tools/post_to_linkedin.mjs --post POST_2 [--video file.mp4 | --document file.pdf | --image file.png] [--dry-run]');
    process.exit(1);
  }

  const mediaDesc = videoPath ? `VIDEO:${videoPath}` : documentPath ? `CAROUSEL_PDF:${documentPath}` : imagePath ? `IMAGE:${imagePath}` : 'TEXT_ONLY';
  if (dryRun) {
    console.log(`--- DRY RUN (${mediaDesc}) ---`);
    console.log(commentary);
    console.log('--- END PREVIEW ---');
    return;
  }

  const fallback = loadEnvFallback();
  const token = process.env.LINKEDIN_ACCESS_TOKEN || fallback.LINKEDIN_ACCESS_TOKEN || '';
  if (!token) {
    console.error('Error: Set LINKEDIN_ACCESS_TOKEN environment variable (scopes: openid, profile, w_member_social).');
    process.exit(1);
  }

  const authorUrn = await getAuthorUrn(token, fallback.LINKEDIN_AUTHOR_URN);
  let createdId;

  if (documentPath) {
    createdId = await publishDocumentCarousel(token, authorUrn, commentary, documentPath, docTitle);
  } else if (videoPath) {
    const assetUrn = await uploadV2Asset(token, authorUrn, videoPath, 'urn:li:digitalmediaRecipe:feedshare-video', 'video/mp4');
    await waitForAssetReady(token, assetUrn);
    createdId = await publishUgcPost(token, authorUrn, commentary, 'VIDEO', assetUrn, docTitle);
  } else if (imagePath) {
    const assetUrn = await uploadV2Asset(token, authorUrn, imagePath, 'urn:li:digitalmediaRecipe:feedshare-image', 'image/png');
    createdId = await publishUgcPost(token, authorUrn, commentary, 'IMAGE', assetUrn, docTitle);
  } else {
    createdId = await publishUgcPost(token, authorUrn, commentary, 'NONE');
  }

  console.log(`PUBLISHED_OK (${mediaDesc}) -> ${createdId}`);
  console.log(`POST_URL: https://www.linkedin.com/feed/update/${createdId}/`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
