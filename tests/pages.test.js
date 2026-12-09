import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { parseHTML } from 'linkedom';
import { searchEntries } from '../public/search-core.js';
const routes = ['/', '/research/', '/publications/', '/events/', '/highlights/', '/events/archive/', '/events/princeton-bucharest-nuremberg-2026/', '/events/rome-nuremberg-oxford-2026/', '/events/francis-bacon-2026/', '/imprint/', '/search/'];
const docs = new Map(await Promise.all(routes.map(async path => [path, parseHTML(await readFile(new URL(`../dist${path}index.html`, import.meta.url), 'utf8')).document])));
test('All pages have one main heading, active navigation, unique IDs and working internal links', async () => {
  for (const [path, document] of docs) {
    assert.equal(document.querySelectorAll('main h1').length, 1, path);
    const ids = [...document.querySelectorAll('[id]')].map(n => n.id);
    assert.equal(ids.length, new Set(ids).size, path);
    if (path !== '/search/' && path !== '/imprint/') {
      const current = document.querySelector('nav[aria-label="Main navigation"] [aria-current="page"]');
      assert.ok(current, `${path}: active navigation item missing`);
      assert.equal(current.getAttribute('href'), path.startsWith('/events/') ? '/events/' : path);
    }
    for (const a of document.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href');
      if (!href.startsWith('/') && !href.startsWith('#')) continue;
      const u = new URL(href, `https://lab.example${path}`);
      if (u.pathname.startsWith('/assets/')) { await access(new URL(`../dist${u.pathname}`, import.meta.url)); continue; }
      assert.ok(docs.has(u.pathname), href);
      if (u.hash) assert.ok(docs.get(u.pathname).getElementById(u.hash.slice(1)), `${path}: ${href}`);
    }
  }
});
test('Homepage introduces people and keeps detailed research on its own page', () => {
  assert.ok(docs.get('/').querySelector('#people'));
  assert.equal(docs.get('/').querySelector('#research'), null);
  assert.ok(docs.get('/research/').querySelector('#research'));
});
test('Highlights page lists the supplied WordPress images in reverse order', () => {
  const page = docs.get('/highlights/');
  assert.equal(page.querySelector('h1').textContent, 'Francis Bacon’s New Atlantis: 400 years after');
  assert.equal(page.querySelector('.workshop-highlights-heading'), null);
  assert.match(page.body.textContent, /Francis Bacon’s New Atlantis: 400 years after/);
  assert.doesNotMatch(page.body.textContent, /More workshop highlights|will be added here/);
  assert.doesNotMatch(page.querySelector('[data-workshop-slideshow]').textContent, /every seven seconds|scroll or swipe|full-size WordPress/i);
  assert.deepEqual([...page.querySelectorAll('[data-workshop-slide] img')].map(image => image.src.split('/').pop()), [
    '20261127_094526.jpg', '20261127_094540.jpg', '20261127_102712.jpg', '20261127_110802-1.jpg',
    '20261127_110825.jpg', '20261127_113034-1.jpg',
    '20261127_113059-1.jpg', '20261127_120744.jpg', '20261127_121416.jpg', '20261127_121432.jpg',
    '20261127_124704.jpg', '20261127_132729.jpg', '20261127_144526.jpg',
    '20261127_151909.jpg', '20261127_151922.jpg', '20261127_151945.jpg', '20261127_152110.jpg', '20261127_152225.jpg', '20261127_152255.jpg', '20261127_152428.jpg',
  ]);
  assert.equal(page.querySelector('[data-photo-rights-request]').textContent, 'EU Data Removal Request');
});
test('Pages expose canonical SEO metadata and valid structured data', async () => {
  for (const [path, document] of docs) {
    assert.equal(document.querySelector('link[rel="canonical"]').href, `https://emlab.danajalobeanu.com${path}`);
    assert.equal(document.querySelector('link[rel="icon"]').getAttribute('href'), 'https://www.utn.de/favicon.ico');
    assert.ok(document.querySelector('meta[name="description"]').content.length >= 50, path);
    assert.equal(document.querySelector('meta[property="og:url"]').content, `https://emlab.danajalobeanu.com${path}`);
    assert.equal(document.querySelector('meta[property="og:title"]').content, document.title);
    assert.ok(document.querySelector('meta[property="og:image"]').content.startsWith('https://'));
    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) assert.doesNotThrow(() => JSON.parse(script.textContent));
  }
  assert.equal(docs.get('/search/').querySelector('meta[name="robots"]').content, 'noindex, follow');
  const homeData = JSON.parse(docs.get('/').querySelector('script[type="application/ld+json"]').textContent);
  assert.ok(homeData.some(item => item['@type'] === 'WebSite'));
  assert.ok(homeData.some(item => item['@type'] === 'ResearchOrganization'));
  const robots = await readFile(new URL('../dist/robots.txt', import.meta.url), 'utf8');
  assert.match(robots, /Disallow: \/api\//); assert.match(robots, /Sitemap: https:\/\/emlab\.danajalobeanu\.com\/sitemap\.xml/);
  const sitemap = await readFile(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');
  for (const path of routes.filter(path => path !== '/search/')) assert.ok(sitemap.includes(`<loc>https://emlab.danajalobeanu.com${path}</loc>`), path);
  assert.doesNotMatch(sitemap, /\/search\//);
});
test('Major event archive and event detail pages include sourced facts and no phone numbers', () => {
  const archive = docs.get('/events/archive/').body.textContent;
  assert.match(archive, /Princeton–Bucharest–Nuremberg Seminar/);
  assert.match(archive, /Rome–Nuremberg–Oxford/);
  assert.match(archive, /Francis Bacon: Four Centuries of Thought/);
  assert.match(docs.get('/events/princeton-bucharest-nuremberg-2026/').body.textContent, /5–10 July 2026/);
  assert.match(docs.get('/events/rome-nuremberg-oxford-2026/').body.textContent, /22–25 September 2026/);
  assert.match(docs.get('/events/francis-bacon-2026/').body.textContent, /12–13 June 2026/);
  for (const document of docs.values()) {
    assert.doesNotMatch(document.body.textContent, /\+\d[\d\s()-]{8,}/);
    assert.doesNotMatch(document.body.textContent, /\b\d{3,4}[\s-]\d{5,}\b/);
  }
});
test('Events link to the seminar programme', () => {
  const events = docs.get('/events/');
  assert.match(events.body.textContent, /Find the research seminar programme/);
  assert.ok([...events.querySelectorAll('a[href]')].some(a => a.href === 'https://seminars.danajalobeanu.com/'));
  assert.match(docs.get('/').body.textContent, /Professor of History of Philosophy/);
});
test('Every generated search result points to a real page or entry', async () => {
  const entries = JSON.parse(await readFile(new URL('../dist/search-index.json', import.meta.url)));
  for (const entry of entries) {
    const u = new URL(entry.url, 'https://lab.example'); assert.ok(docs.has(u.pathname));
    if (u.hash) assert.ok(docs.get(u.pathname).getElementById(u.hash.slice(1)));
  }
  const powerResults = searchEntries(entries, 'Henry Power');
  assert.equal(powerResults[0].url, '/#henry-power');
  assert.ok(powerResults.some(entry => entry.url.startsWith('/research/#')));
  assert.match(searchEntries(entries, 'Dana Jalobeanu')[0].url, /^\/#/);
  assert.equal(searchEntries(entries, 'qzxqzxqzx').length, 0);
});
test('Search supports accents, punctuation, multiple words and ranks titles first', () => {
  const entries = [{ title: 'Other', category: 'Page', url: '/', text: 'René Descartes' }, { title: 'René Descartes', category: 'Research', url: '/research/', text: 'Philosophy' }];
  assert.equal(searchEntries(entries, 'rene descartes')[0].url, '/research/');
  assert.equal(searchEntries(entries, 'rene philosophy').length, 1);
  assert.equal(searchEntries(entries, '   ').length, 1);
});
