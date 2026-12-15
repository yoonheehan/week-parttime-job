import { dev } from '$app/env';
import { createHash, timingSafeEqual } from 'node:crypto';

const hash = (s) => createHash('sha256').update(s).digest();
const headers = {
  'cache-control': 'private, no-store',
  'x-robots-tag': 'noindex, nofollow',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'content-type': 'text/plain; charset=utf-8'
};

export async function handle({ event, resolve }) {
  const password = process.env.HARUKOK_PASSWORD;
  const localPreview = !process.env.VERCEL && process.env.npm_lifecycle_event === 'preview';
  const local = (dev || localPreview) && ['127.0.0.1', 'localhost', '[::1]'].includes(event.url.hostname);
  if (!local || password) {
    if (!password) {
      return new Response('비공개 사이트입니다. Vercel에서 HARUKOK_PASSWORD를 설정하고 다시 배포하세요.', { status: 503, headers });
    }
    const expected = 'Basic ' + Buffer.from('harukok:' + password).toString('base64');
    if (!timingSafeEqual(hash(event.request.headers.get('authorization') ?? ''), hash(expected))) {
      return new Response('하루콕 개인용 사이트입니다.', {
        status: 401, headers: { ...headers, 'www-authenticate': 'Basic realm="Harukok", charset="UTF-8"' }
      });
    }
  }
  const response = await resolve(event);
  for (const [key, value] of Object.entries(headers)) {
    if (key !== 'content-type') response.headers.set(key, value);
  }
  return response;
}
