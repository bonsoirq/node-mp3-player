const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createApp, safePath } = require('../server.js');

const ROOT = path.join(__dirname, '..');
const STATIC = path.join(ROOT, 'static');

let app;
let port;

before(async () => {
  app = createApp();
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  port = app.address().port;
});

after(() => app.close());

// Raw http.request so paths like `/../x` reach the server un-normalized.
// The timeout turns a hung request into a test failure.
const request = (method, reqPath, body, headers = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, method, path: reqPath, headers, agent: false, timeout: 1000 },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () =>
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) })
        );
        res.on('error', reject);
      }
    );
    req.on('timeout', () => req.destroy(new Error(`timeout: ${method} ${reqPath}`)));
    req.on('error', reject);
    if (body !== undefined) {
      req.setHeader('Content-Type', 'application/x-www-form-urlencoded');
      req.write(body);
    }
    req.end();
  });

test('safePath resolves paths inside base', () => {
  assert.equal(safePath(STATIC, '/img/play.png'), path.join(STATIC, 'img', 'play.png'));
});

test('safePath rejects paths escaping base', () => {
  assert.equal(safePath(STATIC, '/../server.js'), null);
  assert.equal(safePath(STATIC, '/img/../../server.js'), null);
  assert.equal(safePath(STATIC, '/'), null);
});

test('GET / serves index.html', async () => {
  const res = await request('GET', '/');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /text\/html/);
  assert.match(res.headers['content-security-policy'], /default-src 'self'/);
});

test('path traversal does not leak files outside static/', async () => {
  const res = await request('GET', '/../server.js');
  assert.ok([403, 404].includes(res.status), `status ${res.status}`);
  assert.doesNotMatch(res.body.toString(), /createServer/);
});

test('malformed URL returns 400 and server survives', async () => {
  const res = await request('GET', '/%E0%A4%A');
  assert.equal(res.status, 400);
  assert.equal((await request('GET', '/')).status, 200);
});

test('missing static file returns 404 and server survives', async () => {
  const res = await request('GET', '/img/nope.png');
  assert.equal(res.status, 404);
  assert.equal((await request('GET', '/')).status, 200);
});

test('serves png with nosniff', async () => {
  const res = await request('GET', '/img/play.png');
  assert.equal(res.status, 200);
  assert.equal(res.headers['content-type'], 'image/png');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
});

test('serves mp3 with content-length', async () => {
  const file = path.join(STATIC, 'mp3', 'Orchestral Suite No 2', '01 - Badinerie.mp3');
  const res = await request('GET', '/mp3/Orchestral%20Suite%20No%202/01%20-%20Badinerie.mp3');
  assert.equal(res.status, 200);
  assert.equal(res.headers['content-type'], 'audio/mpeg');
  assert.ok(fs.statSync(file).size > 0);
  assert.equal(Number(res.headers['content-length']), fs.statSync(file).size);
});

test('serves mp3 with spaces in path', async () => {
  const res = await request('GET', '/mp3/Chopin%20Waltzes/02%20-%20Waltz%20Op.%2034%20No.%203.mp3');
  assert.equal(res.status, 200);
});

test('unknown route returns 404', async () => {
  const res = await request('GET', '/unknown');
  assert.equal(res.status, 404);
});

test('POST /scan lists albums and first album files', async () => {
  const res = await request('POST', '/scan', '');
  assert.equal(res.status, 200);
  const json = JSON.parse(res.body);
  assert.ok(json.directories.includes('Goldberg Variations'));
  assert.ok(Array.isArray(json.files));
  assert.equal(res.headers['content-type'], 'application/json');
});

test('POST /update lists album files', async () => {
  const res = await request('POST', '/update', 'album=' + encodeURIComponent('Goldberg Variations'));
  assert.equal(res.status, 200);
  const json = JSON.parse(res.body);
  assert.ok(json.files.some((f) => f.file === '01 - Variation 4.mp3'));
});

const byName = new Intl.Collator(undefined, { numeric: true }).compare;

test('POST /scan lists sorted directories, skipping hidden ones', async () => {
  const hidden = path.join(STATIC, 'mp3', '.hidden');
  fs.mkdirSync(hidden);
  try {
    const { directories } = JSON.parse((await request('POST', '/scan', '')).body);
    assert.ok(!directories.includes('.hidden'));
    assert.deepEqual(directories, [...directories].sort(byName));
  } finally {
    fs.rmSync(hidden, { recursive: true, force: true });
  }
});

test('POST /update lists only mp3 files, sorted', async () => {
  const notes = path.join(STATIC, 'mp3', 'Goldberg Variations', 'notes.txt');
  fs.writeFileSync(notes, 'x');
  try {
    const res = await request('POST', '/update', 'album=' + encodeURIComponent('Goldberg Variations'));
    const names = JSON.parse(res.body).files.map((f) => f.file);
    assert.ok(names.length > 0);
    assert.ok(names.every((n) => n.endsWith('.mp3')));
    assert.deepEqual(names, [...names].sort(byName));
  } finally {
    fs.rmSync(notes, { force: true });
  }
});

test('POST /update rejects album traversal', async () => {
  const res = await request('POST', '/update', 'album=' + encodeURIComponent('../..'));
  assert.equal(res.status, 400);
});

test('POST /update rejects oversized body', async () => {
  const res = await request('POST', '/update', 'album=' + 'a'.repeat(2048));
  assert.equal(res.status, 413);
});

test('serves byte ranges', async () => {
  const size = fs.statSync(path.join(STATIC, 'img', 'play.png')).size;
  const res = await request('GET', '/img/play.png', undefined, { Range: 'bytes=1-4' });
  assert.equal(res.status, 206);
  assert.equal(res.headers['content-range'], `bytes 1-4/${size}`);
  assert.equal(res.body.length, 4);
  const tail = await request('GET', '/img/play.png', undefined, { Range: 'bytes=-3' });
  assert.equal(tail.status, 206);
  assert.equal(tail.body.length, 3);
});

test('unsatisfiable range returns 416', async () => {
  const res = await request('GET', '/img/play.png', undefined, { Range: 'bytes=99999999-' });
  assert.equal(res.status, 416);
});
