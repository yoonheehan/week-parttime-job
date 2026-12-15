// Post-build test for the Windows Node adapter. Only request protected paths on localhost.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { handler } from '../build/handler.js';

const server = createServer(handler);
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
try {
  delete process.env.HARUKOK_PASSWORD;
  for (const path of ['/', '/api/jobs']) {
    const res = await fetch(base+path);
    assert.equal(res.status, 503);
    assert.ok(!(await res.text()).includes('<html'));
  }
  const secret = randomUUID();
  process.env.HARUKOK_PASSWORD = secret;
  const headers = { authorization: 'Basic '+Buffer.from('harukok:'+secret).toString('base64') };
  for (const path of ['/', '/api/jobs', '/__data.json']) {
    assert.equal((await fetch(base+path)).status,401);
  }
  const home = await fetch(base+'/', { headers });
  assert.equal(home.status,200);
  assert.match(home.headers.get('cache-control'),/no-store/);
  const content = await home.text();
  assert.match(content,/하루콕/);
  assert.doesNotMatch(content,/지원서 초안|experiences:|writing:/);
  assert.ok(!content.includes(secret));
  for (const path of ['/index.html','/draft.js','/data/jobs.json','/data/reviewed.json','/src/lib/server/profile.js']) {
    assert.equal((await fetch(base+path, {headers})).status,404);
  }
  console.log('PASS password gate, protected data, no-store, static file isolation');
} finally {
  server.close();
}
