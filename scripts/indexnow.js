#!/usr/bin/env node
'use strict';

// Submits every URL in sitemap.xml to IndexNow (Bing, Yandex, Seznam, Naver).
// Google does not use IndexNow; its sitemap submission stays manual in Search Console.
//
// Usage: node scripts/indexnow.js [--dry-run]
// Env:   INDEXNOW_WAIT_SECONDS  how long to wait for the key file to go live (default 180)

const fs = require('node:fs');
const path = require('node:path');

const KEY = '369c4b5a7ccc167c3579950b17ad078d';
const SITE = 'https://ryntech.onrender.com';
const KEY_LOCATION = `${SITE}/${KEY}.txt`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const WAIT_SECONDS = Number(process.env.INDEXNOW_WAIT_SECONDS || 180);
const POLL_MS = 5000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function sitemapUrls() {
  const file = path.join(__dirname, '..', 'sitemap.xml');
  const xml = fs.readFileSync(file, 'utf8');
  const urls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
  if (!urls.length) throw new Error('sitemap.xml has no <loc> entries');
  return urls;
}

async function keyIsLive() {
  const attempts = Math.max(1, Math.ceil(WAIT_SECONDS / (POLL_MS / 1000)));
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(KEY_LOCATION, { cache: 'no-store' });
      if (res.ok && (await res.text()).trim() === KEY) return true;
    } catch {
      // deployment still in flight; retry
    }
    if (attempt < attempts) await sleep(POLL_MS);
  }
  return false;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const urls = [...new Set([...sitemapUrls(), `${SITE}/`])];

  const host = new URL(urls[0]).host;
  const mismatched = urls.filter((u) => new URL(u).host !== host);
  if (mismatched.length) {
    throw new Error(`sitemap has URLs outside ${host}: ${mismatched.join(', ')}`);
  }

  console.log(`IndexNow: ${urls.length} URLs from sitemap.xml for ${host}`);
  if (dryRun) {
    for (const url of urls) console.log(`  ${url}`);
    console.log('Dry run: nothing submitted.');
    return 0;
  }

  if (!(await keyIsLive())) {
    console.error(`IndexNow: key file not reachable at ${KEY_LOCATION} after ${WAIT_SECONDS}s; nothing submitted.`);
    return 1;
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: KEY, keyLocation: KEY_LOCATION, urlList: urls }),
  });

  // 200 = accepted, 202 = accepted and key validated, 400/403/422 = request or key rejected.
  if (res.ok) {
    console.log(`IndexNow: accepted (HTTP ${res.status}) for ${urls.length} URLs.`);
    return 0;
  }
  console.error(`IndexNow: rejected with HTTP ${res.status} — ${(await res.text()).slice(0, 300)}`);
  return 1;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(`IndexNow: ${error.message}`);
    process.exit(1);
  },
);
