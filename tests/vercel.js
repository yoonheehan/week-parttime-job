// Smoke-test the actual Vercel function after a Linux production build.
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

const dir = realpathSync('.vercel/output/functions/index.func') + '/';
const config = JSON.parse(readFileSync(dir+'.vc-config.json'));
const { default: handler } = await import(pathToFileURL(dir+config.handler));
const request = (path, headers) => handler.fetch(new Request('https://harukok.invalid'+path, { headers }));
delete process.env.HARUKOK_PASSWORD;
assert.equal((await request('/')).status,503);
const password = randomUUID();
process.env.HARUKOK_PASSWORD = password;
for (const path of ['/','/__data.json','/api/jobs']) assert.equal((await request(path)).status,401);
const res = await request('/', {authorization:'Basic '+Buffer.from('harukok:'+password).toString('base64')});
assert.equal(res.status,200);
assert.match(res.headers.get('cache-control'),/no-store/);
const content = await res.text();
assert.match(content,/하루콕/);
assert.ok(!content.includes(password));
console.log('PASS Vercel function, private SSR, protected API and password gate');
