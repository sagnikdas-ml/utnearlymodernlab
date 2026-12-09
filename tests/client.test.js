import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';

test('Announcement types complete notes before rotating without controls; shared prefetched feeds appear in search', async () => {
  const layout = await readFile(new URL('../templates/layout.html', import.meta.url), 'utf8');
  const home = await readFile(new URL('../content/home.html', import.meta.url), 'utf8');
  const { document, window } = parseHTML(layout.replace('<!-- PAGE CONTENT -->', home));
  const intervals = [], timers = [], calls = new Map(), storage = new Map();
  const originalRandom = Math.random;
  let randomCalls = 0;
  Math.random = () => randomCalls++ % 2 ? .99 : 0;
  const old = {};
  const globals = {
    document, window, CustomEvent: window.CustomEvent, location: { pathname: '/', hash: '' },
    matchMedia: () => ({ matches: false }),
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    setInterval: (fn, delay) => { intervals.push({ fn, delay }); return intervals.length; },
    setTimeout: (fn, delay) => { const timer = { fn, delay }; timers.push(timer); return timer; },
    clearTimeout: timer => { if (timer) timer.cancelled = true; },
    fetch: async url => {
      calls.set(url, (calls.get(url) || 0) + 1);
      if (url === '/search-index.json') return Response.json([{ title: 'Team & lab', category: 'Page', text: 'Welcome', url: '/' }]);
      const items = url === '/api/seminars' ? [
        { title: 'Future experimental philosophy', speaker: 'Future Scholar', date: '2999-01-01', time: '17:00', end_time: '19:00', timezone: 'Europe/Berlin', abstract: 'Pneumatic instruments', speaker_detail: 'Paris' },
        { title: 'Next seminar', speaker: 'Next Scholar', date: '2999-01-08', time: '17:00', timezone: 'Europe/Berlin' },
        { title: 'Following seminar', speaker: 'Following Scholar', date: '2999-01-15', time: '17:00', timezone: 'Europe/Berlin' },
        { title: 'Last seminar', speaker: 'Last Scholar', date: '2000-01-05', timezone: 'Europe/Berlin' },
        { title: 'Recent seminar 4', speaker: 'Scholar Four', date: '2000-01-04', timezone: 'Europe/Berlin' },
        { title: 'Recent seminar 3', speaker: 'Scholar Three', date: '2000-01-03', timezone: 'Europe/Berlin' },
        { title: 'Recent seminar 2', speaker: 'Scholar Two', date: '2000-01-02', timezone: 'Europe/Berlin' },
        { title: 'Recent seminar 1', speaker: 'Scholar One', date: '2000-01-01', timezone: 'Europe/Berlin' },
        { title: 'Older seminar', speaker: 'Older Scholar', date: '1999-12-31', timezone: 'Europe/Berlin' },
      ] : url === '/api/recordings' ? [{ title: 'Recorded geometry', speaker: 'Rosa', details: 'Mathematics', videoId: 'WdTGZ4d96uc' }] : [{ title: 'A manuscript notice', date: '', expires: '', summary: 'Archive news' }];
      return Response.json({ configured: true, items });
    },
  };
  for (const [key, value] of Object.entries(globals)) { old[key] = Object.getOwnPropertyDescriptor(globalThis, key); Object.defineProperty(globalThis, key, { configurable: true, writable: true, value }); }
  try {
    await import('../public/dynamic.js');
    await import('../public/search.js');
    for (let i = 0; i < 5; i++) await new Promise(resolve => setImmediate(resolve));
    const bulletin = document.querySelector('#seminar-bulletin');
    const typed = bulletin.querySelector('.bulletin-typed');
    const liveMessage = () => typed.parentElement;
    assert.equal(typed.textContent, 'P');
    assert.equal(bulletin.querySelector('.bulletin-cursor').textContent, '|');
    assert.match(liveMessage().getAttribute('aria-label'), /Prof. Dana Jalobeanu welcomes/);
    assert.equal(bulletin.querySelectorAll('button').length, 0);
    const replay = bulletin.querySelector('.bulletin-restart');
    assert.ok(replay);
    function finishTyping() {
      let steps = 0;
      while (timers.length && timers[0].delay !== 4500 && steps++ < 1000) {
        const timer = timers.shift(); if (!timer.cancelled) timer.fn();
      }
      assert.ok(steps < 1000, 'Typing should finish before rotation');
    }
    finishTyping();
    assert.match(typed.textContent, /making of science\.$/);
    const hold = timers.shift(); assert.equal(hold.delay, 4500); hold.fn();
    assert.equal(typed.textContent, 'N');
    assert.match(liveMessage().getAttribute('aria-label'), /Future Scholar.*to discuss “Future experimental philosophy”/);
    assert.doesNotMatch(liveMessage().getAttribute('aria-label'), /17:00|19:00|time to be confirmed/);
    finishTyping();
    const copies = bulletin.querySelectorAll('.bulletin-measure');
    assert.ok(copies.length <= 12, 'The bulletin should keep its announcement rotation concise');
    assert.equal(bulletin.querySelector('.bulletin-sizing').getAttribute('aria-hidden'), 'true');
    const speakerNotices = () => [...bulletin.querySelectorAll('.bulletin-measure')].map(copy => copy.textContent);
    const initialMessages = speakerNotices();
    const nextIndex = initialMessages.findIndex(text => text.startsWith('Next,'));
    const laterEventIndices = initialMessages.flatMap((text, index) => text.startsWith('Further ahead,') ? [index] : []);
    const pastEventIndex = initialMessages.findIndex(text => text.startsWith('Most recently,'));
    assert.equal(laterEventIndices.length, 2, 'Show the two seminars after the immediate next one');
    assert.ok(nextIndex < laterEventIndices[0] && laterEventIndices[0] < laterEventIndices[1] && laterEventIndices[1] < pastEventIndex);
    assert.match(initialMessages[nextIndex], /Future experimental philosophy/);
    assert.match(initialMessages[laterEventIndices[0]], /Next seminar/);
    assert.match(initialMessages[laterEventIndices[1]], /Following seminar/);
    const pastEvents = messages => messages.filter(text => text.startsWith('Most recently,') || text.startsWith('In a recent meeting,'));
    const pastTitles = messages => pastEvents(messages).map(text => text.split('“')[1].split('”')[0]);
    assert.deepEqual(pastTitles(initialMessages).sort(), [
      'Last seminar', 'Recent seminar 1', 'Recent seminar 2', 'Recent seminar 3', 'Recent seminar 4',
    ]);
    assert.equal(pastTitles(initialMessages)[0], 'Last seminar', 'The most recent past seminar should always appear first');
    assert.ok(!pastTitles(initialMessages).includes('Older seminar'));
    for (let i = 1; i < copies.length; i++) {
      const next = timers.shift(); assert.equal(next.delay, 4500); next.fn();
      finishTyping();
    }
    assert.deepEqual(speakerNotices().filter(text => text.startsWith('Next,') || text.startsWith('Further ahead,')).map(text => text.split('“')[1].split('”')[0]), [
      'Future experimental philosophy', 'Next seminar', 'Following seminar',
    ], 'Upcoming seminars should remain in chronological order between rotations');
    assert.equal(pastTitles(speakerNotices())[0], 'Last seminar');
    assert.deepEqual(pastTitles(speakerNotices()).sort(), pastTitles(initialMessages).sort());
    replay.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true }));
    assert.match(liveMessage().getAttribute('aria-label'), /Prof. Dana Jalobeanu welcomes/);
    const dialog = document.querySelector('dialog');
    dialog.showModal = () => { dialog.open = true; };
    document.querySelector('[data-open-search]').dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true }));
    assert.equal(dialog.open, true);
    const input = dialog.querySelector('input');
    for (const [query, expected] of [['Paris pneumatic', 'Future experimental philosophy'], ['Rosa', 'Recorded geometry'], ['manuscript', 'A manuscript notice']]) {
      input.value = query; input.dispatchEvent(new window.Event('input', { bubbles: true }));
      assert.match(dialog.querySelector('[data-search-results]').textContent, new RegExp(expected));
    }
    for (const url of ['/api/seminars', '/api/recordings', '/api/announcements', '/search-index.json']) assert.equal(calls.get(url), 1, `${url} should be prefetched and shared`);
    assert.equal(storage.size, 3);
  } finally {
    for (const key of Object.keys(globals)) { if (old[key]) Object.defineProperty(globalThis, key, old[key]); else delete globalThis[key]; }
    Math.random = originalRandom;
  }
});
