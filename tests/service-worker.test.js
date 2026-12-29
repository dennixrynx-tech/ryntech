const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..', 'public');
const ORIGIN = 'https://ryncorp.tech';
const CACHE_NAME = 'ryncorp-v3';

// The files the worker precaches on install (see ASSETS in public/sw.js).
const PRECACHED = [
  '/',
  '/home',
  '/network-offers',
  '/network-payment',
  '/styles.css',
  '/site-shell.css',
  '/site-shell.js',
  '/icons.css',
  '/app.js',
  '/manifest.json',
  '/network-offers.json',
  '/images/RYNCORPLOGO.png',
  '/images/icon-192.png'
];

function absolute(url) {
  return new URL(typeof url === 'string' ? url : url.url, ORIGIN).toString();
}

// Loads sw.js in a sandbox with a stand-in for caches, fetch and the events
// API, so the worker's real code decides what is served and from where.
function loadWorker(network) {
  const stores = new Map();
  const hits = new Map();
  const listeners = {};

  const caches = {
    open: async name => {
      if (!stores.has(name)) stores.set(name, new Map());
      const entries = stores.get(name);
      return {
        addAll: async urls => { for (const url of urls) entries.set(absolute(url), { body: 'precached' }); },
        put: async (key, response) => { entries.set(absolute(key), { body: response.__body }); }
      };
    },
    match: async key => {
      const url = absolute(key);
      for (const entries of stores.values()) {
        const hit = entries.get(url);
        if (hit) return { __body: hit.body, status: 200, ok: true, type: 'basic', clone() { return this; } };
      }
      return undefined;
    },
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name)
  };

  const context = {
    URL,
    console,
    Response: class {
      constructor(body, init = {}) { this.__body = body; this.status = init.status || 200; this.type = 'basic'; this.ok = this.status >= 200 && this.status < 300; }
      clone() { return new this.constructor(this.__body, { status: this.status }); }
    },
    caches,
    fetch: async request => {
      const url = absolute(request);
      hits.set(url, (hits.get(url) || 0) + 1);
      if (!(url in network)) throw new Error('offline');
      return { __body: network[url], status: 200, ok: true, redirected: false, type: 'basic', clone() { return this; } };
    },
    self: {
      location: { origin: ORIGIN },
      addEventListener: (type, handler) => { listeners[type] = handler; },
      skipWaiting() {},
      clients: { claim() {} }
    }
  };

  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), context);

  async function load(pathname, mode = 'cors') {
    const event = {
      request: { url: new URL(pathname, ORIGIN).toString(), method: 'GET', mode },
      respondWith(promise) { this.response = promise; }
    };
    listeners.fetch(event);
    if (!event.response) return undefined;
    const response = await event.response;
    return response && response.__body;
  }

  async function lifeEvent(type) {
    const event = { waitUntil(promise) { this.promise = promise; } };
    listeners[type](event);
    await event.promise;
  }

  return { load, install: () => lifeEvent('install'), activate: () => lifeEvent('activate'), stores, hits, caches };
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test('pages outside the offline set are fetched from the network every time, so a deploy is seen on the next visit', async () => {
  const network = { [`${ORIGIN}/founder`]: 'founder-v1' };
  const worker = loadWorker(network);

  assert.equal(await worker.load('/founder', 'navigate'), 'founder-v1');
  network[`${ORIGIN}/founder`] = 'founder-v2';
  assert.equal(await worker.load('/founder', 'navigate'), 'founder-v2');
});

test('pages kept for offline are served from the cache and refreshed in the background', async () => {
  const network = { [`${ORIGIN}/home`]: 'home-v1' };
  const worker = loadWorker(network);

  assert.equal(await worker.load('/home', 'navigate'), 'home-v1');
  network[`${ORIGIN}/home`] = 'home-v2';
  assert.equal(await worker.load('/home', 'navigate'), 'home-v1', 'the cached page answers first');
  await settle();
  assert.equal(await worker.load('/home', 'navigate'), 'home-v2', 'the background fetch refreshes the cache');
});

test('stylesheets are served from the cache and refreshed in the background', async () => {
  const network = { [`${ORIGIN}/styles.css`]: 'css-v1' };
  const worker = loadWorker(network);

  assert.equal(await worker.load('/styles.css'), 'css-v1');
  network[`${ORIGIN}/styles.css`] = 'css-v2';
  assert.equal(await worker.load('/styles.css'), 'css-v1', 'a returning visitor gets the cached stylesheet first');
  await settle();
  assert.equal(await worker.load('/styles.css'), 'css-v2');
  assert.ok(worker.stores.has(CACHE_NAME), 'the worker should cache under its current name');
});

test('images and fonts are served from the cache first and refreshed in the background', async () => {
  const network = { [`${ORIGIN}/images/logo.png`]: 'png-v1' };
  const worker = loadWorker(network);

  assert.equal(await worker.load('/images/logo.png'), 'png-v1');
  network[`${ORIGIN}/images/logo.png`] = 'png-v2';
  assert.equal(await worker.load('/images/logo.png'), 'png-v1', 'the cached image answers first');
  await settle();
  assert.equal(await worker.load('/images/logo.png'), 'png-v2', 'the next visit sees the refreshed image');
});

test('api calls, the admin page and the apk are left to the network', async () => {
  const worker = loadWorker({});
  assert.equal(await worker.load('/api/mpesa/status/abc'), undefined);
  assert.equal(await worker.load('/admin'), undefined);
  assert.equal(await worker.load('/assets/downloads/ryncorp-innovatives.apk'), undefined);
});

test('an offline visit still gets the cached page, and other pages get the offline notice', async () => {
  const network = { [`${ORIGIN}/home`]: 'home-v1' };
  const worker = loadWorker(network);

  assert.equal(await worker.load('/home', 'navigate'), 'home-v1');
  delete network[`${ORIGIN}/home`];
  assert.equal(await worker.load('/home', 'navigate'), 'home-v1');

  const notice = await worker.load('/founder', 'navigate');
  assert.match(notice, /Internet Connection Required/);
});

test('activating keeps only the current cache and precaches the offline files', async () => {
  const network = Object.fromEntries(PRECACHED.map(url => [new URL(url, ORIGIN).toString(), 'ok']));
  const worker = loadWorker(network);
  worker.stores.set('ryncorp-v1', new Map());
  await worker.install();
  await worker.activate();

  assert.equal(worker.stores.has('ryncorp-v1'), false, 'the old cache should be deleted');
  const current = worker.stores.get(CACHE_NAME);
  assert.ok(current, 'the current cache should exist');
  assert.ok(current.has(`${ORIGIN}/home`) && current.has(`${ORIGIN}/styles.css`), 'the offline files should be precached');
});
