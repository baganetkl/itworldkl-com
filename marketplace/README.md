# ITWORLDKL Marketplace

A standalone Buy & Sell service integrated into the ITWORLDKL platform.

## Scope

- Public product discovery, category browsing, search, sorting and filters.
- Seller listings with multiple images, price, condition, location and availability.
- Buyer-to-seller conversations.
- Saved listings and seller ratings.
- Reporting and moderation workflows.
- Admin controls for listing and account moderation.

## Architecture

| Layer | Technology | Responsibility |
|---|---|---|
| Web | Static HTML/CSS/JavaScript | Responsive marketplace experience |
| API | Cloudflare Workers | Authentication, validation, business rules |
| Database | Cloudflare D1 (SQLite) | Users, listings, categories, messages, saves, reports |
| Media | Cloudflare R2 | Listing images and thumbnails |
| Edge | Cloudflare CDN | Static assets and image delivery |

## Data and trust boundaries

- Never trust user IDs, seller IDs, prices, status, or ownership sent by the browser.
- Derive the acting user from a verified server-side session.
- Only listing owners may edit, pause, or delete their listings.
- Public queries expose only active, approved listings.
- Validate image MIME type, file size, dimensions, and ownership before publishing.
- Escape all user-generated text when rendering it.
- Rate-limit listing creation, messaging, login, and reporting.
- Do not store payment card data. Initial release is buyer/seller contact only; checkout and escrow are out of scope.

## Initial release sequence

1. Database schema and indexes.
2. Worker API and authentication/session integration.
3. R2 image upload flow with signed upload authorization.
4. Marketplace browse and listing detail UI.
5. Seller listing management.
6. Buyer saved listings and messaging.
7. Moderation and operational controls.

## Deployment notes

The schema in `schema.sql` is the initial D1 migration. Apply it to a dedicated Marketplace D1 database after creating the database and configuring the Worker binding. Do not apply it to the existing rates/news data store without reviewing the current schema.

The API contract is documented in `API.md`. Endpoint implementation must enforce the authorization rules above; the contract alone is not an authorization layer.
