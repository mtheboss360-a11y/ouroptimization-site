import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url));

test('the featured reel is a portrait, on-site video that visitors start themselves', () => {
  const page = read('social-media.html').toString();
  const player = page.match(/<video\b[^>]*>[\s\S]*?<\/video>/)?.[0];
  assert.ok(player);
  assert.match(player, /\bcontrols playsinline preload="none" width="540" height="960"/);
  assert.doesNotMatch(player, /\bautoplay\b|wetransfer/i);
  assert.match(player, /poster="\/assets\/img\/cl-bts-eat-poster\.jpg"/);
  assert.match(player, /src="\/assets\/video\/cl-bts-eat\.mp4" type="video\/mp4"/);
  assert.match(player, /aria-labelledby="featured-reel-title"/);
  assert.match(page, /id="featured-reel-title"/);
  const mp4 = read('assets/video/cl-bts-eat.mp4');
  assert.equal(mp4.toString('ascii', 4, 8), 'ftyp');
  assert.ok(mp4.indexOf(Buffer.from('moov')) < mp4.indexOf(Buffer.from('mdat')), 'metadata is available before media for streaming');
  assert.ok(mp4.length < 18_000_000);
  assert.ok(statSync(new URL('../assets/img/cl-bts-eat-poster.jpg', import.meta.url)).size < 180_000);
});
