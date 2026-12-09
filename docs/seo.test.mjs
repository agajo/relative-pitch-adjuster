import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');

test('page is declared as English', () => {
  assert.match(html, /<html lang="en">/);
});

test('page has a meta description and canonical URL', () => {
  assert.match(html, /<meta name="description" content="[^"]{70,160}">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/[^"]+">/);
});

test('structured data is valid JSON', () => {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m);
  const data = JSON.parse(m[1]);
  assert.equal(data['@type'], 'WebApplication');
});

test('crawlable intro text exists without JavaScript', () => {
  assert.match(html, /<section id="about"/);
  assert.match(html, /<div id="howto-content"[^>]*>\s*<ul>/);
});

test('old GitHub Pages URL redirects to the Vercel home', () => {
  assert.match(html, /location\.hostname === 'agajo\.github\.io'/);
  assert.match(html, /<link rel="canonical" href="https:\/\/relative-pitch-adjuster\.vercel\.app\/">/);
});

test('Vercel Web Analytics script is loaded', () => {
  assert.match(html, /src="\/_vercel\/insights\/script\.js"/);
});

test('social preview image is declared and present', async () => {
  assert.match(html, /<meta property="og:image" content="https:\/\/[^"]+\/og-image\.png">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  await readFile(new URL('./og-image.png', import.meta.url));
});

test('hero says who it is for before the trainer', () => {
  const hero = html.indexOf('<section class="hero"');
  const stage = html.indexOf('id="game-area"');
  assert.ok(hero > 0 && hero < stage);
  assert.match(html.slice(hero, stage), /String players/);
  assert.match(html.slice(hero, stage), /Choir &amp; a cappella/);
});

test('Google Search Console verification tag is present', () => {
  assert.match(html, /<meta name="google-site-verification" content="ddz0jWJvWSFMm7NBi5I1TvVRWJcGpM3I57tBrHMkIIQ" \/>/);
});
