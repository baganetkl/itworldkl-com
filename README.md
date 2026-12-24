# ITWORLDKL.COM

Main-page UI design project for ITWORLDKL.

## Project Scope

- Main page UI only
- Desktop web view and mobile web view
- Cloudflare Worker API integrations for exchange rates, regional news and Live Player configuration
- Self-hosted MediaMTX streaming deployment bundle for the Live Player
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
- HLS live player with runtime configuration through the Cloudflare Worker; actual playback waits for a valid stream source
- Malaysia and Myanmar news source links
- Shoutbox demo that appends messages in the current page session only
- In-page section search, keyboard Escape handling, skip link and visible keyboard focus styles
- Reduced-motion support and responsive layout refinements

## Functional Boundaries

This repository is a static frontend with a Cloudflare Worker API for live exchange rates, regional news and Live Player configuration. The HLS player is implemented, but actual playback remains unconfigured until a valid HTTPS HLS manifest is supplied. Authentication, persistent shoutbox storage and the product catalog backend are not connected. The sign-in and service links remain navigation placeholders pending their respective application routes.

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
- Check Like, Share fallback, Live Player offline/ready/error states and Shoutbox submission.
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

Homepage frontend and read-only Cloudflare Worker integrations are implemented. Persistent user accounts, product catalog storage, social posting and persistent Shoutbox storage remain future backend work.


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



## Live Player — self-hosted HLS

The frontend uses a provider-neutral HLS player:

- The browser requests `GET /api/live` only when a visitor starts playback.
- The Cloudflare Worker reads `LIVE_HLS_URL` and optional `LIVE_TITLE`; the playback URL is not embedded in the frontend bundle.
- hls.js is loaded lazily where Media Source Extensions are available; native HLS is used where supported.
- The player only displays LIVE after the browser reports actual playback.

### Streaming architecture

Cloudflare Stream Live Inputs is not enabled on the connected Cloudflare account, so ITWORLDKL uses a self-hosted MediaMTX origin.

- **Ingest:** OBS publishes RTMP to MediaMTX on the VPS.
- **Packaging:** MediaMTX creates HLS manifests and segments.
- **Viewer delivery:** the managed Cloudflare Tunnel `itworldkl-live` forwards `live.itworldkl.com` to the Docker service `http://mediamtx:8888`.
- **Playback:** the website uses `https://live.itworldkl.com/live/index.m3u8`.
- **Resource controls:** MediaMTX is capped at 384 MB / 1 CPU; cloudflared is capped at 96 MB / 0.25 CPU. Unused MediaMTX protocols, APIs and recording are disabled.

**Cloudflare resources already provisioned:**

- Tunnel name: `itworldkl-live`
- Tunnel ID: `28c852bd-5f97-4b00-a83b-435152abc48a`
- Managed ingress: `live.itworldkl.com → http://mediamtx:8888`
- DNS: proxied CNAME `live.itworldkl.com → 28c852bd-5f97-4b00-a83b-435152abc48a.cfargotunnel.com`
- Worker bindings on `itworldkl-api`: `LIVE_HLS_URL` and `LIVE_TITLE` are configured. The updated Worker version was automatically deployed.

MediaMTX references: [configuration](https://mediamtx.org/docs/references/configuration-file), [RTMP authentication](https://mediamtx.org/docs/features/authentication), and [HLS playback](https://mediamtx.org/docs/read/hls).

### VPS activation — the remaining external step

The Cloudflare-side resources are already configured. The only remaining infrastructure action is to start the Docker services on the Ubuntu VPS and provide the tunnel's one-time connector token to that server.

1. On the VPS, clone or pull the repository and enter `streaming/`.
2. In Cloudflare Dashboard, open Zero Trust → Networks → Connectors → Cloudflare Tunnels → `itworldkl-live` → Install connector → Docker. Copy the tunnel token. Do not share it in chat or commit it.
3. Run:

       bash deploy.sh

   The script securely prompts for the tunnel token if it is not already saved. It automatically generates a 48-character publisher password, stores it in `publisher.password` with mode 600, writes the protected MediaMTX runtime config, and starts both Docker services. The tunnel token is stored locally in `.cloudflared-token` with mode 600. Both files are git-ignored.
4. Allow inbound TCP port 1935 only from the trusted broadcaster's public IP in the VPS firewall. Do not expose TCP 8888; it is only available inside the Docker network.
5. In OBS, use server URL `rtmp://YOUR_VPS_PUBLIC_IP:1935/live`, username `publisher`, and the password stored in `publisher.password`. Keep that password private.
6. Start a broadcast. The HLS URL is `https://live.itworldkl.com/live/index.m3u8`; the website player will display LIVE only after playback actually starts.

**Security:** RTMP on TCP 1935 is not encrypted by default. Restrict it to the broadcaster's trusted source IP and use the generated high-entropy password. If the broadcaster cannot use a stable source IP, do not open port 1935 to the entire Internet; use an encrypted ingest design instead. Viewer traffic is delivered over HTTPS through Cloudflare Tunnel.

### Current deployment boundary

The MediaMTX and cloudflared Docker deployment bundle is committed. The managed Cloudflare Tunnel, ingress rule, proxied DNS record and Worker playback variables are configured. The VPS containers have not been started because this session has no SSH execution channel to the Alibaba VPS. Actual live playback remains pending VPS activation and the first real broadcast. No publisher password, tunnel token or API token is stored in the repository.

## Marketplace Service — implementation branch

A separate Marketplace service is being implemented under `/marketplace/` on the `feature/marketplace-mvp` branch. It includes a responsive listing browser, seller draft workflow, buyer/seller messaging, saved listings, reporting and a moderator approval queue. The API runs at the same-origin path `/api/marketplace` and reuses the central `/user` session through a private Worker service binding.

A dedicated APAC D1 database, `itworldkl-marketplace`, has been provisioned and initialized with eight tables and eight bilingual categories. The API Worker is deployed with its D1 and central-auth bindings. Public category/listing endpoints and unauthenticated access rejection have been browser-verified.

**Deployment boundary:** the new Marketplace UI is not merged into `main`; the current production `/marketplace/` page remains unchanged until the feature branch is reviewed and deployed. Image uploads, payment/checkout, seller reviews, and delivery workflows are not part of this MVP. New listings require moderation approval before public visibility.

