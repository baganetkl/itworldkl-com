# Marketplace API

Base path: `/api/marketplace` (same-origin on `itworldkl.com`). All prices are integer minor units: MYR/SGD/USD use 2 decimal places; MMK uses whole units. IDs are opaque UUID strings.

## Implemented endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/categories` | Public | Active category list |
| GET | `/listings` | Public | Search, filter, sort and paginate approved listings |
| GET | `/listings/:id` | Public | Listing detail |
| POST | `/listings` | Signed-in | Create a draft |
| PATCH | `/listings/:id` | Owner | Edit own draft/active/paused listing |
| POST | `/listings/:id/publish` | Owner | Submit draft for moderation |
| POST | `/listings/:id/pause` | Owner | Pause active listing |
| POST | `/listings/:id/mark-sold` | Owner | Mark active/paused listing sold |
| DELETE | `/listings/:id` | Owner | Soft-remove own listing |
| GET | `/me/listings` | Signed-in | Own listings |
| GET | `/me/saved` | Signed-in | Saved active listings |
| PUT/DELETE | `/listings/:id/save` | Signed-in | Save/unsave |
| POST | `/listings/:id/conversations` | Signed-in | Start or retrieve buyer/seller conversation |
| GET | `/conversations` | Participant | List own conversations |
| GET/POST | `/conversations/:id/messages` | Participant | Read/send messages |
| POST | `/reports` | Signed-in | Report listing or account |
| GET | `/admin/listings/pending` | Moderator | Moderation queue |
| POST | `/admin/listings/:id/moderate` | Moderator | Approve or reject a pending listing |

Browse query parameters: `q`, `category`, `location`, `currency`, `minPrice`, `maxPrice`, `condition`, `sort` (`newest`, `price_asc`, `price_desc`), `cursor`, `limit` (maximum 40).

## Authentication integration — required before account features go live

The API deliberately fails closed. It requires a private Cloudflare Worker service binding named `AUTH` that calls the central ITWORLDKL authentication service at `POST https://auth.internal/internal/verify`, forwarding the incoming session cookie. The verifier must return:

```json
{
  "authenticated": true,
  "user": {
    "id": "stable-central-user-id",
    "role": "user"
  }
}
```

The central authentication service must validate signature, expiry, issuer, audience and revocation server-side. The Marketplace never accepts a user ID or role from request JSON. Moderator roles are `moderator` or `admin`. Until the existing `/user` SSO service exposes this private verification contract, authenticated endpoints return 401; do not replace this with browser-supplied IDs or an unsigned cookie.

## Data and validation rules

- Public queries expose only active listings with `deleted_at IS NULL`.
- Listing title: 3–120 characters; description: 10–10,000; location: up to 120.
- Price is a non-negative safe integer in minor units.
- Currency allowlist: MYR, MMK, SGD, USD. Condition allowlist: new, like_new, good, fair, parts.
- Ownership is enforced in SQL on every mutation.
- Conversations are visible only to their buyer and seller.
- New listings enter `pending` through the publish action and are not public until approved.
- Message body: 1–3,000 characters. Reports are constrained to the schema's reason allowlist.

## Not yet implemented

- R2 upload authorization, image processing and attachment endpoints. Current seller UI is intentionally text-only.
- Seller review creation; the schema exists, but reviews must remain disabled until a server-verified completed transaction exists.
- Rate limiting and abuse controls at the edge; configure Cloudflare rate-limit rules before public launch.
- Automated transactional notifications.

## Deployment bindings

- D1 binding: `DB` → `itworldkl-marketplace`
- Optional public media base URL: `MEDIA_BASE_URL`
- Private service binding: `AUTH` → central ITWORLDKL session verifier (must be identified and configured; do not guess the service name).

Do not bind this service to the existing rates/news/Shoutbox database. Marketplace uses its own D1 database.
