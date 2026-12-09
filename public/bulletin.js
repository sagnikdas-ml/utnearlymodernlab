import { getFeed } from './feeds.js';
import { groupSeminars, shuffleItems } from './seminar-core.js';
const target = document.querySelector('#seminar-bulletin');
const node = (tag, text, cls) => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; return el; };
const dateLabel = item => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${item.date}T12:00:00Z`));
const namesLabel = names => new Intl.ListFormat('en', { style: 'long', type: 'conjunction' }).format(names);
const welcome = 'Prof. Dana Jalobeanu welcomes you to the EM Lab, where the history of philosophy meets the making of science.';
let data, messages = [], active = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let messageNode, typedText, status, typingTimer, displayedText, sizing, sizingSignature;
function typeMessage(text) {
  clearTimeout(typingTimer);
  displayedText = text;
  messageNode.setAttribute('aria-label', text);
  if (reducedMotion.matches) { typedText.textContent = text; return; }
  const letters = Array.from(text);
  let position = 0;
  typedText.textContent = '';
  function typeNext() {
    if (document.hidden) { typingTimer = setTimeout(typeNext, 250); return; }
    typedText.textContent += letters[position++];
    if (position < letters.length) typingTimer = setTimeout(typeNext, /[,.!?;:]/.test(letters[position - 1]) ? 180 : 32);
    else typingTimer = setTimeout(advance, 4500);
  }
  typeNext();
}
function makeSlides() {
  const messages = [{ text: welcome }];
  const add = text => messages.push({ text });
  const event = (item, lead, past = false) => {
    const names = (item.speaker || 'our invited speaker').split(';').map(s => s.trim());
    add(`${lead} on ${dateLabel(item)}, ${past ? 'we welcomed' : 'we welcome'} ${namesLabel(names.slice(0, 2))}${names.length > 2 ? ' and fellow scholars' : ''} to discuss “${item.title}”.`);
  };
  if (data) {
    const { live, today, upcoming, past } = groupSeminars(data.items);
    for (const item of live) add(`${data.stale ? 'Scheduled for this hour' : 'Our conversation is under way'}: “${item.title}”. You are welcome to join us.`);
    for (const item of today) add(`Today’s inquiry: “${item.title}”. Consult the programme for joining times.`);
    if (upcoming.length) event(upcoming[0], 'Next,');
    else add('Our next gathering is taking shape. A new date—and a fresh question—will be announced soon.');
    for (const item of upcoming.slice(1, 3)) event(item, 'Further ahead,');
    const recentPast = past.slice(0, 5);
    if (recentPast.length) {
      event(recentPast[0], 'Most recently,', true);
      for (const item of shuffleItems(recentPast.slice(1))) event(item, 'In a recent meeting,', true);
    }
  } else add('A good question invites good company. Explore our seminar programme and take a place in the conversation.');
  add('How was nature known? Explore the ideas and experiments through which early modern thinkers made sense of their world.');
  add('From the scholar’s desk to the experimental workshop: discover the questions guiding our research at the EM Lab.');
  add('A conversation need not end with the meeting. Revisit our past events and watch the seminar recordings at your leisure.');
  return messages;
}

function sizeMessages() {
  const signature = JSON.stringify(messages);
  if (signature === sizingSignature) return;
  sizingSignature = signature;
  sizing.replaceChildren(...messages.map(message => {
    const copy = node('p', '', 'bulletin-message bulletin-measure');
    copy.append(node('span', message.text), node('span', '|', 'bulletin-cursor'));
    return copy;
  }));
}

function render() {
  if (!target) return;
  const previousText = messages[active]?.text;
  messages = makeSlides();
  // Invisible copies share the same grid cell: the tallest complete note sets its height.
  // Browser layout automatically recalculates this when fonts load or the screen resizes.
  sizeMessages();
  const retainedIndex = messages.findIndex(message => message.text === previousText);
  active = retainedIndex >= 0 ? retainedIndex : 0;
  if (displayedText !== messages[active].text) typeMessage(messages[active].text);
  status.textContent = data?.stale ? 'Showing the saved programme while we check for updates.' : '';
}
function advance() {
  if (active + 1 < messages.length) active++;
  else {
    messages = makeSlides();
    active = 0;
    sizeMessages();
  }
  typeMessage(messages[active].text);
}
function restart() {
  messages = makeSlides();
  active = 0;
  sizeMessages();
  typeMessage(messages[active].text);
}
async function update() {
  if (!target) return;
  try { data = await getFeed('seminars'); render(); }
  catch { status.textContent = 'Please visit the seminar website for the latest programme.'; }
}
if (target) {
  messageNode = node('p', '', 'bulletin-message');
  typedText = node('span', '', 'bulletin-typed');
  typedText.setAttribute('aria-hidden', 'true');
  const cursor = node('span', '|', 'bulletin-cursor');
  cursor.setAttribute('aria-hidden', 'true');
  messageNode.append(typedText, cursor);
  // Reveal each note, then give readers time before the next one.
  messageNode.setAttribute('aria-live', 'off');
  status = node('p', '', 'bulletin-status');
  const replay = node('a', 'View Again', 'bulletin-restart');
  replay.href = '#lab-bulletin';
  replay.addEventListener('click', event => { event.preventDefault(); restart(); });
  const stage = node('div', '', 'bulletin-stage');
  sizing = node('div', '', 'bulletin-sizing');
  sizing.setAttribute('aria-hidden', 'true');
  sizing.inert = true;
  stage.append(sizing, messageNode);
  target.replaceChildren(stage, status, replay);
  render(); update();
  reducedMotion.addEventListener?.('change', () => typeMessage(messages[active].text));
  window.addEventListener('lab-feed-update', event => { if (event.detail.kind === 'seminars') { data = event.detail.data; render(); } });
  setInterval(() => { if (!document.hidden) update(); }, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
}
