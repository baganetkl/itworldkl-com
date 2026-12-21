PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS marketplace_categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_mm TEXT NOT NULL,
  parent_id TEXT REFERENCES marketplace_categories(id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS marketplace_listings (
  id TEXT PRIMARY KEY,
  seller_user_id TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES marketplace_categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 3 AND 120),
  description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 10 AND 10000),
  price_minor INTEGER NOT NULL CHECK (price_minor >= 0),
  currency TEXT NOT NULL CHECK (currency IN ('MYR', 'MMK', 'SGD', 'USD')),
  condition TEXT NOT NULL CHECK (condition IN ('new', 'like_new', 'good', 'fair', 'parts')),
  location_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('draft', 'pending', 'active', 'paused', 'sold', 'rejected', 'removed')),
  moderation_note TEXT,
  view_count INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  published_at TEXT,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS marketplace_listing_images (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL UNIQUE,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS marketplace_saved_listings (
  user_id TEXT NOT NULL,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, listing_id)
);

CREATE TABLE IF NOT EXISTS marketplace_conversations (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  buyer_user_id TEXT NOT NULL,
  seller_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (buyer_user_id <> seller_user_id),
  UNIQUE (listing_id, buyer_user_id)
);

CREATE TABLE IF NOT EXISTS marketplace_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES marketplace_conversations(id) ON DELETE CASCADE,
  sender_user_id TEXT NOT NULL,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 3000),
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS marketplace_reports (
  id TEXT PRIMARY KEY,
  reporter_user_id TEXT NOT NULL,
  listing_id TEXT REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  reported_user_id TEXT,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'fraud_suspected', 'prohibited_item', 'misleading', 'harassment', 'other')),
  details TEXT NOT NULL DEFAULT '' CHECK (length(details) <= 2000),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  moderator_user_id TEXT,
  resolution_note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS marketplace_seller_reviews (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE RESTRICT,
  reviewer_user_id TEXT NOT NULL,
  seller_user_id TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text TEXT NOT NULL DEFAULT '' CHECK (length(review_text) <= 1500),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (listing_id, reviewer_user_id),
  CHECK (reviewer_user_id <> seller_user_id)
);

CREATE INDEX IF NOT EXISTS idx_marketplace_listings_browse
  ON marketplace_listings(status, category_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_seller
  ON marketplace_listings(seller_user_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_price
  ON marketplace_listings(status, currency, price_minor);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_location
  ON marketplace_listings(status, location_text);
CREATE INDEX IF NOT EXISTS idx_marketplace_images_listing
  ON marketplace_listing_images(listing_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_marketplace_messages_conversation
  ON marketplace_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_marketplace_reports_status
  ON marketplace_reports(status, created_at);
CREATE INDEX IF NOT EXISTS idx_marketplace_reviews_seller
  ON marketplace_seller_reviews(seller_user_id, created_at DESC);

INSERT OR IGNORE INTO marketplace_categories (id, slug, name_en, name_mm, sort_order) VALUES
  ('cat-electronics', 'electronics', 'Electronics', 'အီလက်ထရွန်းနစ်', 10),
  ('cat-phones', 'phones-tablets', 'Phones & Tablets', 'ဖုန်းနှင့် တက်ဘလက်', 20),
  ('cat-fashion', 'fashion', 'Fashion', 'ဖက်ရှင်', 30),
  ('cat-home', 'home-living', 'Home & Living', 'အိမ်သုံးပစ္စည်း', 40),
  ('cat-vehicles', 'vehicles', 'Vehicles', 'ယာဉ်များ', 50),
  ('cat-sports', 'sports-hobbies', 'Sports & Hobbies', 'အားကစားနှင့် ဝါသနာ', 60),
  ('cat-services', 'services', 'Services', 'ဝန်ဆောင်မှုများ', 70),
  ('cat-other', 'other', 'Other', 'အခြား', 999);
