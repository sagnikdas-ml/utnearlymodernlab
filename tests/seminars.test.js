import test from 'node:test';
import assert from 'node:assert/strict';
import { groupSeminars, seminarWindow, sampleSpeakers, shuffleItems, upcomingSpeakers } from '../public/seminar-core.js';
import { feedSearchEntries } from '../public/feeds.js';
import { searchEntries } from '../public/search-core.js';
import { handleFeed } from '../worker.js';
const event = (date, extra = {}) => ({ title: 'A seminar', speaker: 'A scholar', date, time: '17:00', end_time: '19:00', timezone: 'Europe/Berlin', ...extra });
test('Seminars distinguish live, next, past, and untimed events at exact boundaries', () => {
  const now = Date.parse('2026-11-27T16:00:00Z');
  const groups = groupSeminars([event('2026-11-26'), event('2026-11-27'), event('2026-11-28'), event('2026-11-27', { time: '', end_time: '' })], now);
  assert.equal(groups.live.length, 1); assert.equal(groups.today.length, 1);
  assert.equal(groups.upcoming[0].date, '2026-11-28'); assert.equal(groups.past.length, 1);
  assert.equal(groupSeminars([event('2026-11-27')], Date.parse('2026-11-27T18:00:00Z')).live.length, 0);
});
test('Programme time zones, summer time, default duration, overnight and invalid dates', () => {
  assert.equal(seminarWindow(event('2026-07-01')).startAt.toISOString(), '2026-07-01T15:00:00.000Z');
  assert.equal(seminarWindow(event('2026-11-27', { timezone: 'CET' })).startAt.toISOString(), '2026-11-27T16:00:00.000Z');
  const duration = seminarWindow(event('2026-11-27', { end_time: '' }));
  assert.equal(duration.endAt - duration.startAt, 90 * 60_000);
  const overnight = seminarWindow(event('2026-11-27', { time: '23:00', end_time: '01:00' }));
  assert.equal(overnight.endAt - overnight.startAt, 2 * 3_600_000);
  assert.equal(seminarWindow(event('2026-02-30')), null);
  assert.equal(seminarWindow(event('2026-11-27', { time: '', end_time: '' })).hasTime, false);
});
test('Speaker selection is unique, separates panel speakers, and samples without replacement', () => {
  const rows = ['A; B', 'B; C', 'D', 'E', 'F', 'G'].map(speaker => ({ speaker }));
  const sample = sampleSpeakers(rows, 5, () => 0);
  assert.equal(sample.length, 5); assert.equal(new Set(sample).size, 5);
  assert.deepEqual(upcomingSpeakers(rows), ['A', 'B', 'C', 'D', 'E']);
  assert.notDeepEqual(sample, sampleSpeakers(rows, 5, () => .99));
  assert.deepEqual(shuffleItems(['A', 'B', 'C', 'D'], () => 0), ['B', 'C', 'D', 'A']);
});
test('All dynamic fields are searchable, notices expire, recordings have direct targets', () => {
  const entries = [
    ...feedSearchEntries('seminars', [{ ...event('2026-12-02'), speaker_detail: 'Paris University', abstract: 'Pneumatic instruments', venue: 'Nuremberg' }]),
    ...feedSearchEntries('recordings', [{ title: 'Recorded talk', speaker: 'Rosa Matera', details: 'Mathematical autonomy', videoId: 'WdTGZ4d96uc' }]),
    ...feedSearchEntries('announcements', [{ title: 'Notice', summary: 'Manuscript workshop' }, { title: 'Expired', expires: '2000-01-01' }]),
  ];
  for (const q of ['Paris pneumatic', 'Nuremberg', '2026-12-02', 'Rosa autonomy', 'manuscript']) assert.equal(searchEntries(entries, q).length, 1);
  assert.equal(searchEntries(entries, 'expired').length, 0);
  assert.equal(searchEntries(entries, 'Rosa')[0].url, '/events/#recording-WdTGZ4d96uc');
});
test('Seminar proxy uses the public programme, filters drafts, strips meeting links, and caches', async () => {
  const entries = new Map(); let calls = 0;
  const cache = { match: async key => entries.get(key.url)?.clone(), put: async (key, value) => entries.set(key.url, value.clone()) };
  const fetcher = async url => { calls++; assert.equal(url, 'https://seminars.danajalobeanu.com/api/seminars.csv'); return new Response('date,title,speaker,end_time,abstract,published,link\n2026-12-02,Public,A,19:00,Experiments,yes,https://example.com/meeting\n2026-12-09,Draft,B,19:00,Private,no,'); };
  const request = new Request('https://lab.example/api/seminars');
  const response = await handleFeed(request, {}, {}, cache, fetcher);
  const data = await response.json();
  assert.equal(data.items.length, 1); assert.equal(data.items[0].abstract, 'Experiments');
  assert.equal(data.items[0].link, undefined); assert.equal(data.items[0].end_time, '19:00');
  assert.match(response.headers.get('cache-control'), /stale-while-revalidate/);
  await handleFeed(request, {}, {}, cache, fetcher); assert.equal(calls, 1);
});
