// The playground server must reject a bad PORT and explain a busy port,
// instead of crashing with a Node stack trace.
//   node --test tools/capability/serve.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');

const script = path.join(__dirname, 'serve.js');

function runServe(env) {
  return spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
    timeout: 3000,
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close((err) => (err ? reject(err) : resolve(port)));
    });
    s.on('error', reject);
  });
}

function waitForListen(child, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error(`server did not start: ${out}`)), timeoutMs);
    const onData = (chunk) => {
      out += chunk;
      if (out.includes('jevtophoto playground')) {
        clearTimeout(timer);
        child.stdout.off('data', onData);
        resolve(out);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', (chunk) => { out += chunk; });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited ${code}: ${out}`));
    });
  });
}

function get(port, urlPath) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port, path: urlPath }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
}

test('a non-integer or out-of-range PORT exits 2 with a clear error', () => {
  for (const PORT of ['abc', '8790.5', '0', '-1', '65536', '']) {
    const r = runServe({ PORT });
    assert.equal(r.status, 2, `PORT=${JSON.stringify(PORT)} status ${r.status} stderr ${r.stderr}`);
    assert.match(r.stderr, /Invalid PORT/);
    assert.match(r.stderr, /whole number from 1 to 65535/);
    assert.equal(r.stdout.includes('ERR_SOCKET_BAD_PORT'), false);
  }
});

test('the default port still serves the playground and the bank', async () => {
  const port = await freePort();
  const child = spawn(process.execPath, [script], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    await waitForListen(child);
    const page = await get(port, '/');
    assert.equal(page.status, 200);
    assert.match(page.body, /jevtophoto playground/);
    const items = await get(port, '/api/items');
    assert.equal(items.status, 200);
    const data = JSON.parse(items.body);
    assert.equal(data.records.length, 78);
    assert.deepEqual(data.qkeys, ['junk', 'kind']);
  } finally {
    child.kill('SIGTERM');
  }
});

test('a busy port exits 1 with a short message instead of an unhandled error', async () => {
  const port = await freePort();
  const first = spawn(process.execPath, [script], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    await waitForListen(first);
    const second = runServe({ PORT: String(port) });
    assert.equal(second.status, 1, second.stderr);
    assert.match(second.stderr, new RegExp(`Port ${port} is already in use`));
    assert.match(second.stderr, /PORT=8792 npm run play/);
    assert.equal(second.stderr.includes('Unhandled'), false);
    assert.equal(second.stderr.includes('EADDRINUSE'), false);
  } finally {
    first.kill('SIGTERM');
  }
});
