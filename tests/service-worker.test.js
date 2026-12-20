const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const ORIGIN = 'https://ryntech.onrender.com';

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
        addAll: async urls => { for (const url of urls) entries.set(new URL(url, ORIGIN).toString(), { body: 'precached' }); },
        put: async (key, response) => { entries.set(typeof key === 'string' ? key : key.url, { body: response.__body }); }
      };
    },
    match: async key => {
      const url = (typeof key === 'string' ? key : key.url).split('?')[0];
      for (const entries of stores.values()) {
        const hit = entries.get(url);
        if (hit) return { __body: hit.body, status: 200, type: 'basic', clone() { return this; } };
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
      constructor(body, init = {}) { this.__body = body; this.status = init.status || 200; this.type = 'basic'; }
      clone() { return new this.constructor(this.__body, { status: this.status }); }
    },
    caches,
    fetch: async request => {
      const url = (typeof request === 'string' ? request : request.url).split('?')[0];
      hits.set(url, (hits.get(url) || 0) + 1);
      if (!(url in network)) throw new Error('offline');
      return { __body: network[url], status: 200, type: 'basic', clone() { return this; } };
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

test('a page is fetched from the network every time, so a deploy is seen on the next visit', async () => {
  const network = { [`${ORIGIN}/home`]: 'home-v1' };
  const worker = loadWorker(network);

  assert.equal(await worker.load('/home', 'navigate'), 'home-v1');
  network[`${ORIGIN}/home`] = 'home-v2';
  assert.equal(await worker.load('/home', 'navigate'), 'home-v2');
});

test('stylesheets are fetched fresh and the ?v= variants share one cache entry', async () => {
  const network = { [`${ORIGIN}/styles.css`]: 'css-v1' };
  const worker = loadWorker(network);

  assert.equal(await worker.load('/styles.css?v=old'), 'css-v1');
  network[`${ORIGIN}/styles.css`] = 'css-v2';
  assert.equal(await worker.load('/styles.css?v=old'), 'css-v2', 'a returning visitor should get the new stylesheet');

  await worker.load('/styles.css?v=other');
  const entry = worker.stores.get('ryncorp-2026-12-20');
  assert.ok(entry, 'the worker should cache under its versioned name');
  assert.equal(entry.size, 1, 'both ?v= variants should share one entry');
});

test('images and fonts are served from the cache and not refetched', async () => {
  const network = { [`${ORIGIN}/images/logo.png`]: 'png-v1' };
  const worker = loadWorker(network);

  assert.equal(await worker.load('/images/logo.png'), 'png-v1');
  network[`${ORIGIN}/images/logo.png`] = 'png-v2';
  assert.equal(await worker.load('/images/logo.png'), 'png-v1');
  assert.equal(worker.hits.get(`${ORIGIN}/images/logo.png`), 1, 'the image should be read from the cache');
});

test('api calls and the apk are left to the network', async () => {
  const worker = loadWorker({});
  assert.equal(await worker.load('/api/mpesa/status/abc'), undefined);
  assert.equal(await worker.load('/assets/downloads/ryncorp-innovatives.apk'), undefined);
});

test('an offline visit still gets the cached page', async () => {
  const network = { [`${ORIGIN}/founder`]: 'founder-v1' };
  const worker = loadWorker(network);
  assert.equal(await worker.load('/founder', 'navigate'), 'founder-v1');
  delete network[`${ORIGIN}/founder`];
  assert.equal(await worker.load('/founder', 'navigate'), 'founder-v1');
});

test('activating keeps only the current cache and precaches the offline files', async () => {
  const worker = loadWorker({});
  worker.stores.set('ryncorp-v1', new Map());
  await worker.install();
  await worker.activate();

  assert.equal(worker.stores.has('ryncorp-v1'), false, 'the old cache should be deleted');
  const current = worker.stores.get('ryncorp-2026-12-20');
  assert.ok(current, 'the current cache should exist');
  assert.ok(current.has(`${ORIGIN}/home`) && current.has(`${ORIGIN}/styles.css`), 'the offline files should be precached');
});
