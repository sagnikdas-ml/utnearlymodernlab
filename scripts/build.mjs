import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { parseHTML } from 'linkedom';
const root = new URL('../', import.meta.url);
const origin = 'https://emlab.danajalobeanu.com';
const pages = [
  { slug: '', title: 'Team & lab', description: 'Meet Dana Jalobeanu and the researchers of the Early Modern Lab at UTN.', sections: ['home', 'people', 'workshops', 'explore'] },
  { slug: 'research', title: 'Research', description: 'Projects on Baconianism, natural magic, and experimental knowledge.', sections: ['research'] },
  { slug: 'publications', title: 'Publications', description: 'Selected books and articles by researchers in the Early Modern Lab.', sections: ['publications'] },
  { slug: 'events', title: 'Seminars & events', description: 'Links to the seminar programme, international meetings, and summer school archives.', sections: ['events'] },
  { slug: 'highlights', title: 'Highlights', description: 'Photos and highlights from workshops at the Early Modern Lab, beginning with Francis Bacon’s New Atlantis.', sections: ['workshop-highlights'] },
  { slug: 'events/archive', title: 'Recorded events', description: 'Historical record of the Bucharest–Princeton summer seminar and selected major Early Modern Lab events.', sections: ['events-archive'] },
  { slug: 'events/princeton-bucharest-nuremberg-2026', title: 'Princeton Bucharest Nuremberg Seminar', description: 'The 2026 seminar on error, falsehood, and forgery in early modern philosophy and the sciences.', sections: ['event-princeton'] },
  { slug: 'events/rome-nuremberg-oxford-2026', title: 'Rome–Nuremberg–Oxford Summer School 2026', description: 'The 2026 postgraduate summer school on writing practices in the humanities.', sections: ['event-rome'] },
  { slug: 'events/francis-bacon-2026', title: 'Francis Bacon Conference 2026', description: 'The 2026 conference marking four centuries of Francis Bacon scholarship at UTN.', sections: ['event-bacon'] },
  { slug: 'imprint', title: 'EMLab imprint', description: 'Website owner and site maker of the Early Modern Lab website.', sections: ['imprint'] },
  { slug: 'search', title: 'Search the lab', description: 'Find team members, projects, publications, and events.', sections: ['search'] },
];
const layout = await readFile(new URL('templates/layout.html', root), 'utf8');
const revision = createHash('sha256');
for (const file of ['styles.css', 'search.js', 'search-core.js', 'dynamic.js', 'feeds.js', 'bulletin.js', 'seminar-core.js', 'workshop-highlights.js']) revision.update(await readFile(new URL(`public/${file}`, root)));
const version = revision.digest('hex').slice(0, 12);
const index = [], documents = [];
const text = node => node.textContent.replace(/\s+/g, ' ').trim();
const slugify = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const addJsonLd = (document, data) => {
  const script = document.createElement('script'); script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data); document.head.append(script);
};
// Remove retired pages from previous builds.
for (const slug of ['about', 'contact', 'workshops']) await rm(new URL(`dist/${slug}/`, root), { recursive: true, force: true });
await mkdir(new URL('dist/', root), { recursive: true });
await cp(new URL('public/', root), new URL('dist/', root), { recursive: true });
for (const page of pages) {
  const path = page.slug ? `/${page.slug}/` : '/';
  const sections = await Promise.all(page.sections.map(name => readFile(new URL(`content/${name}.html`, root), 'utf8')));
  const { document } = parseHTML(layout.replace('<!-- PAGE CONTENT -->', sections.join('\n')));
  const pageTitle = `${page.title} · Early Modern Lab · UTN`;
  const pageUrl = origin + path;
  document.title = pageTitle;
  document.querySelector('meta[name="description"]').setAttribute('content', page.description);
  document.querySelector('link[rel="canonical"]').href = pageUrl;
  for (const selector of ['meta[property="og:title"]', 'meta[name="twitter:title"]']) document.querySelector(selector).content = pageTitle;
  for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]']) document.querySelector(selector).content = page.description;
  document.querySelector('meta[property="og:url"]').content = pageUrl;
  if (page.slug === 'search') document.querySelector('meta[name="robots"]').content = 'noindex, follow';
  if (!page.slug) addJsonLd(document, [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Early Modern Lab', alternateName: 'EMLab', url: origin },
    { '@context': 'https://schema.org', '@type': 'ResearchOrganization', name: 'Early Modern Lab', alternateName: 'EMLab', url: origin, description: page.description,
      email: 'earlymodern@utn.de', parentOrganization: { '@type': 'CollegeOrUniversity', name: 'University of Technology Nuremberg', alternateName: 'UTN', url: 'https://www.utn.de/' },
      sameAs: ['https://www.utn.de/en/departments/department-liberal-arts-and-social-sciences/early-modern/'] }
  ]);
  else addJsonLd(document, { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
    { '@type': 'ListItem', position: 2, name: page.title, item: pageUrl }
  ] });
  document.body.setAttribute('data-page', page.slug || 'home');
  for (const n of document.querySelectorAll('[href="/styles.css"], [src="/search.js"], [src="/dynamic.js"], [src="/workshop-highlights.js"]')) {
    const attr = n.hasAttribute('href') ? 'href' : 'src'; n.setAttribute(attr, `${n.getAttribute(attr)}?v=${version}`);
  }
  for (const link of document.querySelectorAll('nav a')) {
    const href = link.getAttribute('href');
    if (href === path || (href === '/events/' && path.startsWith('/events/'))) link.setAttribute('aria-current', 'page');
  }
  const main = document.querySelector('main');
  if (page.slug) {
    const crumb = document.createElement('nav'); crumb.className = 'breadcrumbs wrap'; crumb.setAttribute('aria-label', 'Breadcrumb');
    const home = document.createElement('a'); home.href = '/'; home.textContent = 'Home';
    const current = document.createElement('span'); current.textContent = page.title;
    crumb.append(home, ' / ', current); main.prepend(crumb);
    if (!main.querySelector('h1')) {
      const h = main.querySelector('h2'), h1 = document.createElement('h1'); h1.innerHTML = h.innerHTML; h1.id = h.id; h.replaceWith(h1);
    }
  }
  const ids = new Set([...document.querySelectorAll('[id]')].map(n => n.id));
  for (const article of main.querySelectorAll('article')) {
    const heading = article.querySelector('h2,h3,h4'); if (!heading) continue;
    if (!article.id) {
      const base = slugify(text(heading)) || 'entry'; let id = base, i = 2;
      while (ids.has(id)) id = `${base}-${i++}`;
      article.id = id; ids.add(id);
    }
    index.push({ title: text(heading), category: page.title, url: `${path}#${article.id}`, text: text(article) });
  }
  if (page.slug !== 'search') index.push({ title: page.title, category: 'Page', url: path, text: `${page.description} ${text(main)}` });
  documents.push({ page, document });
}
for (const { page, document } of documents) {
  if (page.slug === 'search') for (const entry of pages.filter(p => p.slug !== 'search')) {
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = entry.slug ? `/${entry.slug}/` : '/'; a.textContent = entry.title; li.append(a); document.querySelector('#browse-pages').append(li);
  }
  const directory = new URL(`dist/${page.slug ? `${page.slug}/` : ''}`, root);
  await mkdir(directory, { recursive: true }); await writeFile(new URL('index.html', directory), document.toString());
}
await writeFile(new URL('dist/search-index.json', root), JSON.stringify(index));
const sitemap = pages.filter(p => p.slug !== 'search').map(p => `  <url><loc>${origin}/${p.slug ? `${p.slug}/` : ''}</loc></url>`).join('\n');
await writeFile(new URL('dist/sitemap.xml', root), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap}\n</urlset>\n`);
await cp(new URL('worker.js', root), new URL('dist/_worker.js', root));
// Remove retired public maintenance assets from older builds.
for (const file of ['editing.html', 'recordings-template.csv']) await rm(new URL(`dist/${file}`, root), { force: true });
await writeFile(new URL('dist/_routes.json', root), JSON.stringify({ version: 1, include: ['/api/*'], exclude: [] }));
console.log(`Built ${pages.length} pages and ${index.length} searchable entries.`);
