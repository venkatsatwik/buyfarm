CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 80),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  google_sub TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx ON users (google_sub) WHERE google_sub IS NOT NULL;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  pincode TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wishlist (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  items JSONB NOT NULL,
  total INTEGER NOT NULL CHECK (total >= 0),
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Placed',
  delivery JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_user_created_idx ON orders(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Other',
  unit TEXT NOT NULL DEFAULT 'each',
  color TEXT NOT NULL DEFAULT '#78a66c',
  image TEXT,
  price INTEGER NOT NULL CHECK (price >= 0),
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);
ALTER TABLE products ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Other';
ALTER TABLE products ADD COLUMN IF NOT EXISTS unit TEXT NOT NULL DEFAULT 'each';
ALTER TABLE products ADD COLUMN IF NOT EXISTS color TEXT NOT NULL DEFAULT '#78a66c';
ALTER TABLE products ADD COLUMN IF NOT EXISTS image TEXT;
CREATE TABLE IF NOT EXISTS product_reviews (
  id UUID PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id,product_id)
);
ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES orders(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS product_reviews_created_idx ON product_reviews(created_at DESC);
CREATE INDEX IF NOT EXISTS product_reviews_order_idx ON product_reviews(order_id);
CREATE TABLE IF NOT EXISTS order_reviews (
  order_id UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_reviews_user_idx ON order_reviews(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS order_review_ratings (
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL,
  product_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(order_id, product_id)
);
CREATE INDEX IF NOT EXISTS order_review_ratings_product_idx ON order_review_ratings(product_id);
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS product_id_sequence (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  next_id INTEGER NOT NULL
);
INSERT INTO products(id,name,category,unit,color,price,featured,active) VALUES
  (1,'Cocoa','Grains','100 g','#6c3d29',190,0,1),(2,'Brown Rice','Grains','1 kg','#9f8357',130,0,1),(3,'Red Apples','Fruits','1 kg','#c84d43',90,1,1),(4,'Basmati Rice','Grains','1 kg','#b99b66',70,0,1),(5,'Corn','Vegetables','1 kg','#dcb84b',50,0,1),
  (6,'Oats','Grains','1 kg','#a88d68',170,0,1),(7,'Soy Beans','Grains','1 kg','#dad0ad',40,0,1),(8,'Quinoa','Grains','1 kg','#c7b78f',170,0,1),(9,'Oranges','Fruits','1 kg','#e48b38',85,1,1),(10,'Bananas','Fruits','1 kg','#dcb84b',127,0,1),
  (11,'Strawberries','Fruits','100 g','#c94b45',19,0,1),(12,'Blueberries','Fruits','150 g','#4d5f96',490,0,1),(13,'Tomatoes','Vegetables','1 kg','#d85b43',45,1,1),(14,'Potatoes','Vegetables','1 kg','#c79a63',127,0,1),(15,'Carrots','Vegetables','1 kg','#e58a3b',78,1,1),
  (16,'Onions','Vegetables','1 kg','#b87362',55,0,1),(17,'Cabbage','Vegetables','1 kg','#91b86a',12,0,1),(18,'Broccoli','Vegetables','1 kg','#4f8054',55,0,1),(19,'Spinach','Vegetables','1 kg','#4a7d4e',24,0,1),(20,'Cucumbers','Vegetables','1 kg','#78a66c',32,0,1)
ON CONFLICT(id) DO UPDATE SET
  name=CASE WHEN products.name='' THEN excluded.name ELSE products.name END,
  category=CASE WHEN products.category='Other' THEN excluded.category ELSE products.category END,
  unit=CASE WHEN products.unit='each' THEN excluded.unit ELSE products.unit END,
  color=CASE WHEN products.color='#78a66c' THEN excluded.color ELSE products.color END;
INSERT INTO app_settings(key,value) VALUES ('default-catalog-seeded','1') ON CONFLICT(key) DO NOTHING;
INSERT INTO product_id_sequence(id,next_id) SELECT 1,COALESCE(MAX(id),0)+1 FROM products ON CONFLICT(id) DO NOTHING;

CREATE TABLE IF NOT EXISTS delivery_options (
  id TEXT PRIMARY KEY,
  fee INTEGER NOT NULL CHECK (fee >= 0),
  eta TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1
);
INSERT INTO delivery_options(id,fee,eta,enabled) VALUES
  ('standard',0,'3–5 days',1),('express',29,'1–2 days',1)
ON CONFLICT(id) DO NOTHING;
