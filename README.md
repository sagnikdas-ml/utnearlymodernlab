# Early Modern Lab website

This repository contains the source for the Early Modern Lab website at UTN. The site is built from small HTML content files and static assets, then published to Cloudflare Pages.

## Edit the website

You can edit the files in any text editor. If you are new to the project, start with [`EDITING.html`](EDITING.html), which includes examples for common content changes.

| What you want to change | Source file(s) |
| --- | --- |
| Homepage introduction | `content/home.html` |
| Team and biographies | `content/people.html` |
| Research projects | `content/research.html` |
| Publications | `content/publications.html` |
| Events and seminar link | `content/events.html` |
| Workshop highlights page | `content/workshop-highlights.html`, `public/workshop-highlights.js` |
| Past events and event pages | `content/events-archive.html`, `content/event-*.html` |
| Homepage exploration links | `content/explore.html` |
| Shared page structure and navigation | `templates/layout.html` |
| Styling | `public/styles.css` |
| Images and other static assets | `public/` |

The site builder combines the content files with the shared layout and generates the pages and search index. Edit the source files above, not the generated `dist/` folder. Future seminar listings are maintained at [seminars.danajalobeanu.com](https://seminars.danajalobeanu.com/); this website links to that service.

### Preview changes locally

Install [Node.js](https://nodejs.org/) (npm is included), then from the repository folder run:

```sh
npm install
npm run dev
```

Open the local address printed by Wrangler, usually `http://localhost:8788`. The preview serves the built site and its `/api/*` Worker routes. After editing source files, stop and restart `npm run dev` to rebuild the site.

To create the production files without starting a preview, run:

```sh
npm run build
```

The generated site is written to `dist/`. `npm run check` builds the site and runs the repository's code and content checks.

## Deploy with Cloudflare Pages

There are two ways to deploy. For a maintained site, connect the Git repository so Cloudflare builds each change. The command-line option is useful for an initial deployment or a manual upload.

### Recommended: connect the repository to Pages

1. Push this repository to a Git provider supported by Cloudflare Pages, such as GitHub or GitLab.
2. In the [Cloudflare dashboard](https://dash.cloudflare.com/), open **Workers & Pages** and create a Pages project connected to that repository.
3. Choose the production branch (commonly `main`). Set the build command to `npm run build` and the build output directory to `dist`. The project does not need a framework preset.
4. Save and deploy. Cloudflare will install the dependencies from `package-lock.json`, build the site, and publish it. Each subsequent push to the production branch triggers a production deployment; other branches can be used for preview deployments.
5. In the Pages project's **Custom domains** settings, add `emlab.danajalobeanu.com` and follow the DNS instructions Cloudflare shows. The domain must be configured in Cloudflare DNS (or pointed to the nameservers Cloudflare specifies) for the custom domain to become active.

The build copies `worker.js` to `dist/_worker.js` and writes a Pages routing file for `/api/*`. Cloudflare Pages therefore runs the Worker for API paths and serves the remaining pages and assets as static files. Keep these generated files in the build output; do not upload only the source `public/` directory.

### Deploy from the command line

Install dependencies and authenticate Wrangler with the Cloudflare account that owns the Pages project:

```sh
npm install
npx wrangler login
npm run build
npx wrangler pages deploy dist --project-name utnearlymodernlab
```

Create a Pages project named `utnearlymodernlab` in the Cloudflare dashboard first if it does not exist. The repository's `npm run deploy` script builds and deploys `dist/` using Wrangler; it uses the project name in `wrangler.toml`. You need access to the Cloudflare account and project to publish.

### Homepage seminar announcements

The homepage announcement beside the introduction rotates short editorial notes without controls. It uses the same public programme as the seminar site through `/api/seminars`, configured by `SEMINARS_FEED_URL`. Edit dates, speakers, abstracts, and visibility in the existing seminar editor; no duplicate entries are needed. The notes cover live and next events, four recent talks, future guests, and five randomly selected past speakers per visit. Times follow the programme's time zone; untimed events are never labelled live. A missing end time uses the seminar site's 90-minute default.

The announcement types each note with a blinking cursor, then holds the completed text for five seconds; reduced-motion visitors receive a complete static note. The attendance link remains visible. Copy and presentation live in `public/bulletin.js` and `public/styles.css`.

All pages prefetch the static search index and the seminar, recording, and optional notice feeds. Requests are shared in memory, cached in browser storage for a minute, and refreshed in the background; saved data can be shown for up to one hour. The Worker caches upstream feeds for five minutes, with background revalidation and a one-hour retention window. Search covers all published feed entries and their descriptive fields, including those not currently displayed in the announcement. Recording results link to individual players.

The build regenerates `dist/sitemap.xml` from the current page routes and references it in `robots.txt`; removed pages and the search utility page are excluded.

### Optional announcements feed

The announcements panel is optional. To enable it, configure `ANNOUNCEMENTS_FEED_URL` as a Pages environment variable for the production environment (and preview, if desired). Set it to the public CSV export URL of a Google Sheets tab with the columns `title,summary,link,date,expires,published`. See [`EDITING.html`](EDITING.html) for the expected row values and privacy considerations. Do not put private data in the sheet: the source CSV is public.

## Seminar recordings: Google Sheet setup (no Apps Script)

The current recordings sheet is connected in `wrangler.toml`: [edit recordings](https://docs.google.com/spreadsheets/d/1ZEMyhhd88YmqSnf0qgfd-W625RNjahUEWuOVkVadX4w/edit). Its public CSV export has been verified. Add rows to its first tab using the existing headings; keep the sheet publicly viewable. No additional configuration is needed for this sheet. The instructions below apply when replacing it.

The seminar page now plays YouTube recordings inline. Until a sheet is configured, it shows Rosa Matera's recording. Once configured, the sheet controls the entire list, so include that first recording in your sheet.

1. Import `recordings-template.csv` into a new Google Sheet, or create a tab with these exact column headings: `title,speaker,details,date,youtube_url,published`.
2. Add one seminar per row. `title` and `youtube_url` are required. Use a YouTube share link such as `https://youtu.be/WdTGZ4d96uc` or a `https://www.youtube.com/watch?v=...` link. Speaker and details are optional; date is optional and must be `YYYY-MM-DD` if present. Set `published` to `yes` to show a row or `no` to hide it. Blank also means published. Rows appear in sheet order.
3. In Google Sheets, choose **File → Share → Publish to web**, select only the recordings tab, and choose **Comma-separated values (.csv)**. Copy the published CSV URL (not the spreadsheet editing URL).
4. Set `RECORDINGS_FEED_URL` in your Cloudflare Pages environment to that CSV URL, then redeploy once. For local preview, put `RECORDINGS_FEED_URL="your-published-csv-url"` in an ignored `.dev.vars` file.
5. Thereafter, add or edit rows in the sheet; no website rebuild or `code.gs` is needed for content updates. Google publication and the site's five-minute cache may delay updates briefly. A temporary feed outage keeps the cached list when available, otherwise the first featured recording remains visible.

The sheet and listed unlisted-video links are public. Keep private notes out of the published tab; `published=no` hides a row on the website but does not make that sheet row private. Videos must allow embedding in YouTube. The player connects to YouTube only when a visitor opens “Watch recording”.

## Workshops

`content/workshops.html` is the homepage workshop section. The dedicated `/workshops/` page is built from `content/workshop-highlights.html`; it begins with Francis Bacon’s *New Atlantis*: 400 years after (26–28 November 2026). Its 13 WordPress-hosted photos are linked directly and ordered for the slideshow. The slideshow advances every seven seconds, supports manual horizontal scrolling, arrow keys and previous/next controls, and can be paused. Add later workshop highlights as new sections on this page, with their image URLs hosted on WordPress.

- `content/` — editable page sections in HTML.
- `templates/layout.html` — shared document shell and navigation.
- `public/` — styles, scripts, images, and other static files copied to the build.
- `scripts/build.mjs` — assembles pages, generates the search index, and prepares the Pages Worker output.
- `worker.js` — read-only API proxy for Google Sheet recordings and optional announcement data; static pages are not served through this Worker.
- `dist/` — generated deployment output; ignored by Git and rebuilt for each deploy.

## Useful commands

```sh
npm run dev       # Build and preview locally with Wrangler
npm run build     # Generate the Cloudflare Pages output in dist/
npm run check     # Build and run code/content checks
npm run deploy    # Build and deploy using Wrangler
npm run test:browser  # Run browser checks with Playwright
```
