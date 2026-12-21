# ITWORLDKL.COM

Main-page UI design project for ITWORLDKL.

## Project Scope

- Main page UI only
- Desktop web view and mobile web view
- No backend implementation
- No functional integrations in the initial design phase
- No subpage UI design in this phase

## Design Direction

**Classic Apple 2011-inspired portal design**, adapted to ITWORLDKL's identity.

The goal is a professional, content-rich portal that brings together:

- Jersey Store
- Marketplace
- Social Community
- Videos
- Exchange Rates
- Live Player
- Malaysia News
- Myanmar News
- Shoutbox

This is an inspiration reference, not a pixel-for-pixel reproduction of Apple's website.

## Visual Directions Reviewed

1. **Classic Apple 2011 Portal — selected.** Charcoal navigation, soft-gray page canvas, white content panels, restrained blue accents, compact modules and subtle depth. This best matches the existing brief.
2. **Editorial Newsroom.** Typography-led hierarchy and more whitespace, with news and community content taking visual priority.
3. **Modern Digital Hub.** Darker dashboard styling, stronger accent colors and more prominent service tiles.

## Layout

### Desktop

- Centered content container: approximately 1,200px max width
- Two-column layout
- Main content column: approximately 68%
- Utility sidebar: approximately 32%
- Clear section hierarchy, compact content modules, and restrained borders/shadows

### Mobile

- Responsive single-column page layout, including the utility sidebar
- Jersey and Marketplace product grids: two columns
- Video thumbnails: two columns
- Social posts and utility modules: single column
- Compact navigation suitable for narrow screens

## Visual Foundation

| Token | Direction |
| --- | --- |
| Page background | Soft light gray |
| Content surfaces | White |
| Navigation | Charcoal / near-black |
| Primary text | Dark gray |
| Secondary text | Mid gray |
| Borders | Light gray |
| Typography | Clean sans-serif; Myanmar-capable font |
| Product imagery | 1:1 |
| Video imagery | 16:9 |

## Initial Homepage Information Architecture

### Main column

1. Featured hero / announcement
2. Jersey Store
3. Marketplace
4. Social Community
5. Videos

### Utility sidebar

1. Exchange Rates
2. Live Player
3. Malaysia News
4. Myanmar News
5. Shoutbox

## Implemented Frontend

- Responsive portal header, desktop navigation and collapsible mobile navigation
- Featured hero and four primary service cards
- Jersey collection and Marketplace discovery sections
- Community highlight with interactive like and share controls
- Video discovery cards
- Exchange-rate sample panel with an explicit non-live-data disclaimer
- Live-player preview state; no stream source is configured
- Malaysia and Myanmar news source links
- Shoutbox demo that appends messages in the current page session only
- In-page section search, keyboard Escape handling, skip link and visible keyboard focus styles
- Reduced-motion support and responsive layout refinements

## Functional Boundaries

This repository is a static frontend prototype. No API, authentication, database, live exchange-rate feed, streaming provider, persistent shoutbox, product catalog backend or news aggregation service is connected. The sign-in and service links are navigation placeholders pending their respective application routes. Demo values and preview states are labelled to avoid implying live integrations.

## Run Locally

No build tool or package installation is required.

1. Clone the repository.
2. Open index.html in a browser, or serve the repository root with a static HTTP server.
3. Keep index.html, styles.css, responsive.css and app.js in the same directory.

Example:

    python3 -m http.server 8000

Then open http://localhost:8000.

## Verification Checklist

- Check desktop two-column layout and mobile single-column layout.
- Check mobile navigation open/close and navigation link behavior.
- Check section search for matching and unmatched terms.
- Check Like, Share fallback, live preview toggle and Shoutbox submission.
- Check keyboard focus, Escape handling and reduced-motion preferences.
- Check browser console and network requests for runtime errors.

No automated test suite or production build pipeline is configured in this static HTML/CSS/JavaScript repository. Run-time and browser verification must be reported separately from source-level checks.

## Design Principles

1. Prioritize the Jersey Store and primary discovery content.
2. Keep utility information in the sidebar on desktop.
3. Preserve clear reading order when the layout collapses on mobile.
4. Use restrained 2010–2013-era visual cues without making the interface feel dated or cluttered.
5. Keep the homepage scannable; use clear links to deeper sections rather than displaying every item.

## Status

Frontend homepage implementation completed for the agreed static UI scope. Backend and third-party integrations remain out of scope.


## Live API Integrations

The homepage consumes a read-only Cloudflare Worker API:

- `GET /api/rates`: daily USD, SGD and MMK reference rates converted to a MYR base using CurrencyFreaks Open Rates data.
- `GET /api/news?region=MY`: latest Malaysia headlines from Google News RSS search results, with links to original publishers.
- `GET /api/news?region=MM`: latest Myanmar headlines from the Myanmar Now English RSS feed.
- `GET /health`: API health check.

The Worker is source-controlled at `worker/itworldkl-api.js` and deployed as `itworldkl-api` on the Baganet Cloudflare Workers account. The frontend calls `https://itworldkl-api.baganetkl.workers.dev`. The Worker restricts browser CORS origins to the production site and local development, validates the requested news region, only fetches fixed upstream feed URLs, validates outbound story links as HTTPS, and applies edge caching to reduce upstream requests.

Exchange rates are daily indicative references and must not be represented as bank cash, remittance or executable market rates. CurrencyFreaks attribution is displayed in the rate module. News modules display headline metadata and links to the original publishers; no full article content is republished.

### API limitations

- Upstream feed availability and publication schedules are controlled by the publishers.
- The RSS integration displays up to five recent headlines per publisher.
- If an upstream provider is unavailable, the homepage displays a clear fallback message and retains the publisher website link.
- The API does not store user data or require browser-side API keys.

