import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import vercel from '@sveltejs/adapter-vercel';
import node from '@sveltejs/adapter-node';

// Vercel emits Unix-style function links. Local Windows builds use a Node server.
const adapter = process.platform === 'win32' && !process.env.VERCEL
  ? node()
  : vercel({ runtime: 'nodejs24.x', regions: ['icn1'], maxDuration: 45 });

export default defineConfig({
  plugins: [sveltekit({
    adapter
  })],
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.work/**', '**/지원서 초안/**', '**/data/jobs.json'] }
  }
});
