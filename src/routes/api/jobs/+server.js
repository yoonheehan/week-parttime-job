import { json } from '@sveltejs/kit';
import { board } from '#lib/server/feed.js';

export async function GET() {
  return json(await board());
}
