# Marketplace API Contract

Base path: `/api/marketplace`

All responses are JSON. IDs are opaque strings. Timestamps are UTC ISO-8601. Prices are integer minor units (for example, sen for MYR); never use floating-point money values.

## Public endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/categories` | Active category tree |
| GET | `/listings` | Browse active listings |
| GET | `/listings/:id` | Listing detail and public seller summary |

Browse query parameters: `q`, `category`, `location`, `currency`, `minPrice`, `maxPrice`, `condition`, `sort` (`newest`, `price_asc`, `price_desc`), `cursor`, `limit` (maximum 40).

## Authenticated endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/listings` | Create a draft listing |
| PATCH | `/listings/:id` | Edit an owned draft/active listing |
| POST | `/listings/:id/publish` | Submit listing for moderation |
| POST | `/listings/:id/pause` | Pause an owned listing |
| POST | `/listings/:id/mark-sold` | Mark an owned listing sold |
| DELETE | `/listings/:id` | Soft-delete an owned listing |
| POST | `/uploads/authorize` | Authorize a constrained R2 image upload |
| POST | `/listings/:id/images` | Attach validated uploaded images |
| DELETE | `/listings/:id/images/:imageId` | Remove an owned listing image |
| GET | `/me/listings` | Current user's listings |
| GET | `/me/saved` | Current user's saved listings |
| PUT | `/listings/:id/save` | Save a listing |
| DELETE | `/listings/:id/save` | Unsave a listing |
| POST | `/listings/:id/conversations` | Start or return buyer/seller conversation |
| GET | `/conversations` | Current user's conversations |
| GET | `/conversations/:id/messages` | Read messages in an owned conversation |
| POST | `/conversations/:id/messages` | Send a message in an owned conversation |
| POST | `/reports` | Report a listing or user |
| POST | `/reviews` | Submit an eligible seller review |

## Authentication and authorization

- Require a verified ITWORLDKL session for every authenticated endpoint.
- Resolve the acting user from the session; ignore client-supplied owner, buyer, seller, reviewer and moderator IDs.
- Enforce listing ownership on every mutation.
- A conversation is accessible only to its buyer and seller.
- A review requires a server-verified completed transaction in a future transaction subsystem. Until that subsystem exists, keep review creation disabled.
- Moderation endpoints must require a dedicated admin role and must not be exposed as public routes.

## Listing validation

- Title: 3–120 characters.
- Description: 10–10,000 characters.
- Price: non-negative integer minor units.
- Supported initial currencies: MYR, MMK, SGD, USD.
- Condition: `new`, `like_new`, `good`, `fair`, `parts`.
- Listing images: enforce an allowlist of raster formats, inspect actual file signatures, set a strict byte and pixel limit, and generate safe thumbnails.
- Public browse and detail endpoints return only `active` listings with `deleted_at IS NULL`.

## Standard errors

- `400` invalid input
- `401` missing/invalid session
- `403` ownership or role check failed
- `404` resource not found or not visible to caller
- `409` state conflict
- `413` upload too large
- `429` rate limit exceeded
- `500` unexpected server error

## Not in initial release

Integrated payments, escrow, shipping labels, delivery tracking, auctions, and cross-border tax calculation. Keep buyer/seller contact and listing discovery as the first release boundary.
