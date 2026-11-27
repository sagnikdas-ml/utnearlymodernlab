import { getFeed, prefetchFeeds } from './feeds.js';
import './bulletin.js';
prefetchFeeds();
// Dynamic content lives here; permanent page content stays in content/*.html.
const el = (tag, text, className) => {
  const node = document.createElement(tag); node.textContent = text;
  if (className) node.className = className;
  return node;
};
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
async function announcements() {
  const panel = document.querySelector('#announcement-feed'); if (!panel) return;
  try {
    const data = await getFeed('announcements');
    const items = data.items.filter(item => (!item.date || item.date <= today) && (!item.expires || item.expires >= today))
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
    panel.replaceChildren();
    document.querySelector('#announcements').hidden = !items.length;
    if (!items.length) return;
    for (const item of items) {
      const article = el('article', ''); article.append(el('h4', item.title), el('p', item.summary));
      if (/^https?:\/\//i.test(item.link)) { const a = el('a', 'Read more ↗'); a.href = item.link; article.append(a); }
      panel.append(article);
    }
    if (data.stale) panel.append(el('p', 'Showing the last available notices.'));
    document.querySelector('#announcements').hidden = false;
  } catch { /* Optional notices must never prevent the rest of the page loading. */ }
}
announcements();

function preparePlayers(root) {
  for (const frame of root.querySelectorAll('.video-frame')) {
    if (frame.firstChild || !/^[\w-]{11}$/.test(frame.dataset.videoId)) continue;
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${frame.dataset.videoId}`;
    iframe.title = frame.dataset.videoTitle;
    iframe.loading = 'lazy';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.append(iframe);
  }
}
async function recordings() {
  const list = document.querySelector('#recording-list'); if (!list) return;
  const status = document.querySelector('#recording-status');
  preparePlayers(list);
  try {
    const data = await getFeed('recordings');
    if (!data.configured) return;
    const cards = data.items.map(item => {
      const article = el('article', '', 'recording-card');
      article.id = `recording-${item.videoId}`;
      article.append(el('h4', item.title));
      if (item.speaker || item.date) article.append(el('p', [item.speaker, item.date].filter(Boolean).join(' · '), 'recording-meta'));
      if (item.details) article.append(el('p', item.details, 'recording-details'));
      const frame = el('div', '', 'video-frame');
      frame.dataset.videoId = item.videoId; frame.dataset.videoTitle = item.title;
      article.append(frame);
      return article;
    });
    list.replaceChildren(...cards);
    preparePlayers(list);
    if (location.hash.startsWith('#recording-')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    status.textContent = !cards.length ? 'No recordings are published yet.' : data.stale ? 'Showing the last available recordings while updates are checked.' : '';
  } catch {
    status.textContent = 'The recording list could not be updated. The featured recording is still available.';
  }
}
recordings();

window.addEventListener('lab-feed-update', event => {
  if (event.detail.kind === 'recordings') recordings();
  if (event.detail.kind === 'announcements') announcements();
});
