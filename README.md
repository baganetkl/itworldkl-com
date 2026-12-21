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

Cloudflare Stream Live Inputs is not enabled on the connected Cloudflare account (the API returns `403 — Cloudflare Stream not enabled`). A self-hosted MediaMTX deployment bundle is therefore included under `streaming/`.

- **Ingest:** OBS or another encoder publishes RTMP to MediaMTX on the VPS.
- **Packaging:** MediaMTX packages the incoming stream as HLS.
- **Viewer delivery:** Cloudflare Tunnel exposes the HLS HTTP origin over HTTPS at `live.itworldkl.com`; port 8888 remains bound to localhost.
- **Playback:** the website uses `https://live.itworldkl.com/live/index.m3u8`.
- **Resource controls:** Docker Compose limits MediaMTX to 384 MB memory and 1 CPU, disables unused protocols and recording, and keeps HLS segments in memory.

MediaMTX configuration reference: [mediamtx.org](https://mediamtx.org/docs/references/configuration-file).

### Deploy the streaming origin

Run these steps on the target Ubuntu VPS. They are not run by GitHub Actions and do not modify the existing website Worker.

1. Install Docker Engine and the Docker Compose plugin if they are not already installed.
2. Clone this repository on the VPS and enter its `streaming/` directory.
3. Generate a unique password with at least 32 characters using only letters, digits, underscore or hyphen. Keep it private.
4. Deploy the service:

       export LIVE_PUBLISH_PASSWORD='YOUR_PRIVATE_RANDOM_PASSWORD'
       bash deploy.sh
       unset LIVE_PUBLISH_PASSWORD

   The script creates a local `mediamtx.runtime.yml` file with mode 600; that file is ignored by Git and must never be committed.
5. Allow TCP port 1935 only from the trusted broadcaster's public IP in the VPS firewall. Do not expose the HLS port 8888 publicly; it is bound to localhost for Cloudflare Tunnel.
6. Add a Cloudflare Tunnel ingress rule based on `cloudflared-config.yml.example`, mapping `live.itworldkl.com` to `http://127.0.0.1:8888`. Create the corresponding public hostname/DNS route in the existing tunnel.
7. In OBS, use the RTMP server URL `rtmp://YOUR_VPS_PUBLIC_IP:1935/live?user=publisher&pass=YOUR_PRIVATE_RANDOM_PASSWORD`. Keep the password out of screenshots, chat messages and source control. MediaMTX documents this RTMP query-parameter authentication format in its [authentication guide](https://mediamtx.org/docs/features/authentication).
8. Start the broadcast and confirm the HLS manifest is available at `https://live.itworldkl.com/live/index.m3u8`.
9. In Cloudflare Dashboard → Workers & Pages → `itworldkl-api` → Settings → Variables and Secrets, set:
   - `LIVE_HLS_URL=https://live.itworldkl.com/live/index.m3u8`
   - `LIVE_TITLE=ITWORLDKL Live`
10. Verify `GET https://itworldkl-api.baganetkl.workers.dev/api/live` returns `configured: true`, then test playback on desktop and mobile browsers.

**Important security note:** RTMP on TCP 1935 is not encrypted by default. Restrict that port to the broadcaster's trusted source IP at the VPS firewall and use a unique high-entropy publish password. If the broadcaster has no stable source IP, do not open RTMP broadly; switch the ingest design to an encrypted transport before public use. Viewer traffic is HTTPS through Cloudflare Tunnel.

### Current deployment boundary

The repository now contains the complete MediaMTX Docker deployment bundle and Cloudflare Tunnel example, but the VPS service has **not** been started from this chat. The connected Cloudflare account cannot create a Cloudflare Stream Live Input, and no broadcaster source is currently publishing. Actual live playback remains pending VPS deployment, tunnel/DNS setup, and the first real broadcast. No RTMP password, stream key or API token is stored in this repository.
