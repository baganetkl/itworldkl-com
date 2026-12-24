# ITWORLDKL Marketplace

Standalone Buy & Sell service served under `https://itworldkl.com/marketplace/`.

## Implemented in `feature/marketplace-mvp`

- Responsive Marketplace browse page with search, category, location, price, currency, condition and sorting controls.
- Listing detail view and paginated public listing API.
- Seller page at `/marketplace/sell/` for creating drafts and viewing own listings.
- D1 schema for categories, listings, listing media metadata, saved listings, conversations, messages, reports and seller reviews.
- Worker endpoints for listing lifecycle, saved listings, buyer/seller conversations, reports and moderation.
- Central account verification through the existing `itworldkl-auth` Worker service binding and its `GET /user/me` endpoint.
- New listings are private drafts; publishing submits them to moderation. Public browse exposes approved active listings only.

## Cloudflare resources provisioned

| Resource | Value |
|---|---|
| D1 database | `itworldkl-marketplace` |
| Database ID | `ef7a173c-81a4-4dc0-afad-9c13dc81f449` |
| Primary region | APAC / Singapore |
| Tables | 8 |
| Seed categories | 8 (English and Myanmar labels) |
| Worker | `itworldkl-marketplace-api` |
| Worker route | `itworldkl.com/api/marketplace*` |
| Auth service binding | `AUTH → itworldkl-auth` |
| D1 binding | `DB → itworldkl-marketplace` |

The API Worker is deployed in the Itworldjersey Cloudflare account. The route is path-scoped and does not replace the homepage, `/user/*`, or `/profile/*` routes. The Marketplace service stays under the primary domain; no service subdomain is required.

## Architecture

| Layer | Technology | Responsibility |
|---|---|---|
| Web | Static HTML/CSS/JavaScript | Marketplace and seller UI |
| API | Cloudflare Worker | Validation, authorization, listing and conversation workflows |
| Database | Cloudflare D1 | Marketplace relational data |
| Identity | Private Worker service binding | Reuse central ITWORLDKL session and user identity |
| Media | Cloudflare R2 (planned) | Listing images and thumbnails |

## Authentication boundary

The Marketplace Worker forwards the browser's HttpOnly `itw_session` cookie through the private `AUTH` service binding to `GET /user/me`. It uses only the verified user ID and role returned by the central authentication Worker. Browser-supplied user IDs and roles are ignored. Unauthenticated requests receive HTTP 401 with the central `/user/login` route.

## Current limitations

- Listing creation is text-only. R2 upload authorization, MIME/signature inspection, image resizing and image attachment endpoints are not enabled.
- The database and API are deployed, but the new static Marketplace UI is in the feature branch and has not been merged into the Pages production deployment.
- The production `/marketplace/` route currently serves the previous Marketplace page until the feature branch is reviewed and deployed.
- Seller reviews remain disabled until a server-verified transaction subsystem exists.
- Configure Cloudflare rate limiting and prohibited-item moderation policy before opening user-generated listings to the public. Listings for dangerous or regulated goods, intoxicants, and gambling services must not be permitted.
- No payments, escrow, checkout, shipping, or delivery tracking are included.

## Local development

Run a static server from the repository root:

~~~bash
python3 -m http.server 8000
~~~

Open `http://localhost:8000/marketplace/`. The API calls use same-origin `/api/marketplace`, so local browsing requires a local Worker/dev proxy and D1 binding. Do not expose production session cookies to localhost.

## Deployment configuration

`wrangler.toml` defines the D1 and central-auth service bindings. Deploy from this directory with Wrangler after reviewing the branch and account target:

~~~bash
wrangler deploy
~~~

The live Cloudflare Worker is already deployed with the same bindings. Avoid deploying from an unrelated account or changing the existing homepage Worker route.
