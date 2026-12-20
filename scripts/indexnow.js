#!/usr/bin/env node
'use strict';

// Submits every URL in sitemap.xml to IndexNow (Bing, Yandex, Seznam, Naver).
// Google does not use IndexNow; its sitemap submission stays manual in Search Console.
//
// Usage: node scripts/indexnow.js [--dry-run]
// Env:   INDEXNOW_WAIT_SECONDS  how long to wait for the key file to go live (default 180)
//        INDEXNOW_ENDPOINT      override the shared endpoint (testing only)

const fs = require('node:fs');
const path = require('node:path');

const KEY = '369c4b5a7ccc167c3579950b17ad078d';
const SITE = 'https://ryntech.onrender.com';
const KEY_LOCATION = `${SITE}/${KEY}.txt`;
const SHARED_ENDPOINT = process.env.INDEXNOW_ENDPOINT || 'https://api.indexnow.org/indexnow';
// The shared endpoint fans out to every engine. If the machine posting cannot
// reach it (some consumer lines drop that IP range), submit to the engines direct.
const ENGINE_ENDPOINTS = [
  ['Bing', 'https://www.bing.com/indexnow'],
  ['Yandex', 'https://yandex.com/indexnow'],
  ['Seznam', 'https://search.seznam.cz/indexnow'],
];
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

function post(endpoint, body) {
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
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

  const body = { host, key: KEY, keyLocation: KEY_LOCATION, urlList: urls };

  // 200 = accepted, 202 = accepted and key validated, 400/403/422 = rejected.
  try {
    const res = await post(SHARED_ENDPOINT, body);
    if (res.ok) {
      console.log(`IndexNow: accepted (HTTP ${res.status}) for ${urls.length} URLs via the shared endpoint.`);
      return 0;
    }
    console.warn(`IndexNow: shared endpoint answered HTTP ${res.status} — ${(await res.text()).slice(0, 200)}`);
  } catch (error) {
    const reason = error.cause?.code || error.message;
    console.warn(`IndexNow: shared endpoint unreachable (${reason}); submitting to each engine directly.`);
  }

  let delivered = 0;
  for (const [name, endpoint] of ENGINE_ENDPOINTS) {
    try {
      const res = await post(endpoint, body);
      if (res.ok) {
        delivered++;
        console.log(`IndexNow: ${name} accepted (HTTP ${res.status}).`);
      } else {
        console.warn(`IndexNow: ${name} answered HTTP ${res.status}.`);
      }
    } catch (error) {
      console.warn(`IndexNow: ${name} unreachable (${error.cause?.code || error.message}).`);
    }
  }

  return delivered ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(`IndexNow: ${error.message}`);
    process.exit(1);
  },
);
