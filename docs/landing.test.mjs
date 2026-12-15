import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const slugs = ['violin-intonation-trainer', 'choir-intonation-trainer'];
const home = await readFile(new URL('./index.html', import.meta.url), 'utf8');
const sitemap = await readFile(new URL('./sitemap.xml', import.meta.url), 'utf8');

for (const slug of slugs) {
  const html = await readFile(new URL(`./${slug}/index.html`, import.meta.url), 'utf8');

  test(`${slug}: English page with description and its own canonical`, () => {
    assert.match(html, /<html lang="en">/);
    assert.match(html, /<meta name="description" content="[^"]{70,160}">/);
    assert.ok(html.includes(`<link rel="canonical" href="https://relative-pitch-adjuster.vercel.app/${slug}/">`));
  });

  test(`${slug}: FAQ structured data is valid JSON`, () => {
    const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(m);
    assert.equal(JSON.parse(m[1])['@type'], 'FAQPage');
  });

  test(`${slug}: links to the app and loads analytics`, () => {
    assert.match(html, /class="cta" href="\/"/);
    assert.match(html, /src="\/_vercel\/insights\/script\.js"/);
  });

  test(`${slug}: linked from home and listed in sitemap`, () => {
    assert.ok(home.includes(`href="/${slug}/"`));
    assert.ok(sitemap.includes(`/${slug}/</loc>`));
  });
}
