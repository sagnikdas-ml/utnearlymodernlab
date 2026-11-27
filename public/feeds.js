// Shared between the bulletin, recordings, notices, and search on every page.
const FRESH_MS = 60_000, RETAIN_MS = 3_600_000;
const memory = new Map(), pending = new Map();
export const feedKinds = ['seminars', 'recordings', 'announcements'];
function cached(kind) {
  let entry = memory.get(kind);
  if (!entry) try { entry = JSON.parse(localStorage.getItem(`emlab-feed-v1-${kind}`)); } catch { /* Storage may be disabled. */ }
  if (!entry || !Array.isArray(entry.data?.items) || !Number.isFinite(entry.at) || Date.now() - entry.at > RETAIN_MS) return null;
  if (entry.data.updatedAt && Date.now() - Date.parse(entry.data.updatedAt) > RETAIN_MS) return null;
  memory.set(kind, entry); return entry;
}
function refresh(kind) {
  if (pending.has(kind)) return pending.get(kind);
  const task = (async () => {
    const response = await fetch(`/api/${kind}`, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('Feed unavailable');
    const data = await response.json();
    if (!Array.isArray(data.items)) throw new Error('Invalid feed');
    const entry = { at: Date.now(), data };
    memory.set(kind, entry);
    try { localStorage.setItem(`emlab-feed-v1-${kind}`, JSON.stringify(entry)); } catch { /* Memory cache still works. */ }
    window.dispatchEvent(new CustomEvent('lab-feed-update', { detail: { kind, data } }));
    return data;
  })().finally(() => pending.delete(kind));
  pending.set(kind, task); return task;
}
export async function getFeed(kind) {
  if (!feedKinds.includes(kind)) throw new Error('Unknown feed');
  const entry = cached(kind);
  if (entry) {
    if (Date.now() - entry.at >= FRESH_MS || entry.data.stale) {
      refresh(kind).catch(() => {});
      return { ...entry.data, stale: true };
    }
    return entry.data;
  }
  return refresh(kind);
}
export function prefetchFeeds() { return Promise.allSettled(feedKinds.map(getFeed)); }
export function activeNotices(items, now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return items.filter(item => (!item.date || item.date <= today) && (!item.expires || item.expires >= today));
}
export function feedSearchEntries(kind, items) {
  if (kind === 'announcements') items = activeNotices(items);
  return items.map(item => ({
    title: item.title,
    category: { seminars: 'Seminar', recordings: 'Recording', announcements: 'Notice' }[kind],
    text: [item.speaker, item.speaker_detail, item.date, item.time, item.end_time, item.timezone, item.venue, item.abstract, item.details, item.summary].filter(Boolean).join(' · '),
    url: kind === 'seminars' ? 'https://seminars.danajalobeanu.com/' : kind === 'recordings' ? `/events/#recording-${item.videoId}` : '/events/#announcements',
  }));
}
