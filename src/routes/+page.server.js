import { startingBoard } from '#lib/server/feed.js';
import { kst } from '#lib/config.js';

export function load() {
  const now = kst();
  return { initial: startingBoard(now), now };
}
