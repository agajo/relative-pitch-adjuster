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
