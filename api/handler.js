"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { promisify } = require("node:util");
const scrypt = promisify(crypto.scrypt);

const SESSION_COOKIE = "buyfarm_session";
const SESSION_DAYS = 30;
const storageMode = process.env.DATABASE_URL ? "postgres" : process.env.VERCEL ? "unconfigured" : "sqlite";
let pool;
let sqlite;
let sqliteTransactionQueue=Promise.resolve();
if(storageMode === "sqlite"){
  const { DatabaseSync } = require("node:sqlite");
  const databasePath=process.env.BUYFARM_DB_PATH||path.join(__dirname,"..",".data","buyfarm.sqlite");
  if(databasePath!==":memory:")fs.mkdirSync(path.dirname(databasePath),{recursive:true});
  sqlite=new DatabaseSync(databasePath);
  sqlite.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;");
  pool={query:async(text,values=[])=>{
    const sql=String(text).replace(/\$(\d+)/g,"?$1").replace(/\bnow\(\)/gi,"CURRENT_TIMESTAMP");
    const bindings=values.map(value=>value instanceof Date?value.toISOString():value);
    if(/^\s*(SELECT|PRAGMA|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)){
      const rows=sqlite.prepare(sql).all(...bindings);
      return {rows,rowCount:rows.length};
    }
    const result=sqlite.prepare(sql).run(...bindings);
    return {rows:[],rowCount:Number(result.changes)};
  }};
}else if(storageMode === "postgres"){
  const { Pool } = require("pg");
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : false,
    max: 5,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: process.env.NODE_ENV !== "production"
  });
}

const schemaSql = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), full_name TEXT NOT NULL,
  email TEXT NOT NULL, password_hash TEXT NOT NULL, google_sub TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home', full_name TEXT NOT NULL, phone TEXT NOT NULL,
  address TEXT NOT NULL, pincode TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS wishlist (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, product_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (user_id, product_id)
);
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  items JSONB NOT NULL, total INTEGER NOT NULL CHECK (total >= 0), payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Placed', delivery JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_user_created_idx ON orders(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'Other',
  unit TEXT NOT NULL DEFAULT 'each', color TEXT NOT NULL DEFAULT '#78a66c', image TEXT,
  price INTEGER NOT NULL CHECK (price >= 0), featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS product_reviews (
  id UUID PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), comment TEXT NOT NULL DEFAULT '',
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(user_id,product_id)
);
CREATE INDEX IF NOT EXISTS product_reviews_created_idx ON product_reviews(created_at DESC);
CREATE TABLE IF NOT EXISTS order_reviews (
  order_id UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comment TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_reviews_user_idx ON order_reviews(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS order_review_ratings (
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL, product_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(order_id, product_id)
);
CREATE INDEX IF NOT EXISTS order_review_ratings_product_idx ON order_review_ratings(product_id);
CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS product_id_sequence (id INTEGER PRIMARY KEY CHECK(id=1), next_id INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS delivery_options (
  id TEXT PRIMARY KEY, fee INTEGER NOT NULL CHECK (fee >= 0), eta TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 1
);
`;
let schemaReady;
const ensureSchema = () => schemaReady ||= (storageMode === "sqlite" ? (()=>{
  const sqliteSchema=schemaSql.replace(/\bUUID\b/gi,"TEXT").replace(/\bTIMESTAMPTZ\b/gi,"TEXT").replace(/\bJSONB\b/gi,"TEXT").replace(/DEFAULT\s+gen_random_uuid\(\)/gi,"DEFAULT (lower(hex(randomblob(16))))").replace(/DEFAULT\s+now\(\)/gi,"DEFAULT CURRENT_TIMESTAMP");
  sqlite.exec(sqliteSchema);
  const userColumns=sqlite.prepare("PRAGMA table_info(users)").all().map(column=>column.name);
  if(!userColumns.includes("google_sub"))sqlite.exec("ALTER TABLE users ADD COLUMN google_sub TEXT");
  const productColumns=sqlite.prepare("PRAGMA table_info(products)").all().map(column=>column.name);
  for(const [name,definition] of [["name","TEXT NOT NULL DEFAULT ''"],["category","TEXT NOT NULL DEFAULT 'Other'"],["unit","TEXT NOT NULL DEFAULT 'each'"],["color","TEXT NOT NULL DEFAULT '#78a66c'"],["image","TEXT"]])if(!productColumns.includes(name))sqlite.exec(`ALTER TABLE products ADD COLUMN ${name} ${definition}`);
  const reviewColumns=sqlite.prepare("PRAGMA table_info(product_reviews)").all().map(column=>column.name);
  if(!reviewColumns.includes("order_id"))sqlite.exec("ALTER TABLE product_reviews ADD COLUMN order_id TEXT REFERENCES orders(id) ON DELETE SET NULL");
  sqlite.exec("CREATE INDEX IF NOT EXISTS product_reviews_order_idx ON product_reviews(order_id)");
  sqlite.exec("INSERT OR IGNORE INTO order_reviews(order_id,user_id,comment,created_at) SELECT order_id,user_id,COALESCE(group_concat(DISTINCT NULLIF(comment,'')),''),MIN(created_at) FROM product_reviews WHERE order_id IS NOT NULL GROUP BY order_id,user_id");
  sqlite.exec("INSERT OR IGNORE INTO order_review_ratings(order_id,user_id,product_id,product_name,rating,created_at) SELECT r.order_id,r.user_id,r.product_id,COALESCE(p.name,''),r.rating,MIN(r.created_at) FROM product_reviews r LEFT JOIN products p ON p.id=r.product_id WHERE r.order_id IS NOT NULL GROUP BY r.order_id,r.user_id,r.product_id,p.name,r.rating");
  sqlite.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx ON users (google_sub) WHERE google_sub IS NOT NULL");
  return Promise.resolve();
})() : pool.query(schemaSql).then(()=>pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT")).then(()=>pool.query("CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx ON users (google_sub) WHERE google_sub IS NOT NULL")).then(async()=>{
  await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT ''");
  await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Other'");
  await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS unit TEXT NOT NULL DEFAULT 'each'");
  await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS color TEXT NOT NULL DEFAULT '#78a66c'");
  await pool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS image TEXT");
  await pool.query("ALTER TABLE product_reviews ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES orders(id) ON DELETE SET NULL");
  await pool.query("CREATE INDEX IF NOT EXISTS product_reviews_order_idx ON product_reviews(order_id)");
  await pool.query("INSERT INTO order_reviews(order_id,user_id,comment,created_at) SELECT order_id,user_id,COALESCE(string_agg(DISTINCT NULLIF(comment,''),' · '),''),MIN(created_at) FROM product_reviews WHERE order_id IS NOT NULL GROUP BY order_id,user_id ON CONFLICT(order_id) DO NOTHING");
  await pool.query("INSERT INTO order_review_ratings(order_id,user_id,product_id,product_name,rating,created_at) SELECT r.order_id,r.user_id,r.product_id,COALESCE(p.name,''),r.rating,MIN(r.created_at) FROM product_reviews r LEFT JOIN products p ON p.id=r.product_id WHERE r.order_id IS NOT NULL GROUP BY r.order_id,r.user_id,r.product_id,p.name,r.rating ON CONFLICT(order_id,product_id) DO NOTHING");
})).then(async()=>{
  await pool.query("INSERT INTO app_settings(key,value) VALUES('store-accepting-orders','1') ON CONFLICT(key) DO NOTHING");
  const seeded=await pool.query("SELECT value FROM app_settings WHERE key='default-catalog-seeded'");
  if(!seeded.rows.length){
    for(const [id,product] of catalog)await pool.query("INSERT INTO products(id,name,category,unit,color,price,featured,active) VALUES($1,$2,$3,$4,$5,$6,$7,1) ON CONFLICT(id) DO UPDATE SET name=CASE WHEN products.name='' THEN excluded.name ELSE products.name END,category=CASE WHEN products.category='Other' THEN excluded.category ELSE products.category END,unit=CASE WHEN products.unit='each' THEN excluded.unit ELSE products.unit END,color=CASE WHEN products.color='#78a66c' THEN excluded.color ELSE products.color END",[id,product.name,product.category,product.unit,product.color,product.price,[3,9,13,15].includes(id)?1:0]);
    await pool.query("INSERT INTO app_settings(key,value) VALUES('default-catalog-seeded','1') ON CONFLICT(key) DO NOTHING");
  }
  const productSequence=await pool.query("SELECT COALESCE(MAX(id),0)+1 AS next_id FROM products");
  await pool.query("INSERT INTO product_id_sequence(id,next_id) VALUES(1,$1) ON CONFLICT(id) DO NOTHING",[Number(productSequence.rows[0].next_id)]);
  await pool.query("INSERT INTO delivery_options(id,fee,eta,enabled) VALUES('standard',0,'3–5 days',1) ON CONFLICT(id) DO NOTHING");
  await pool.query("INSERT INTO delivery_options(id,fee,eta,enabled) VALUES('express',29,'1–2 days',1) ON CONFLICT(id) DO NOTHING");
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
}).catch(error => { schemaReady = null; throw error; });

const catalog = new Map([
  [1,{name:"Cocoa",price:190,category:"Grains",unit:"100 g",color:"#6c3d29"}],[2,{name:"Brown Rice",price:130,category:"Grains",unit:"1 kg",color:"#9f8357"}],[3,{name:"Red Apples",price:90,category:"Fruits",unit:"1 kg",color:"#c84d43"}],[4,{name:"Basmati Rice",price:70,category:"Grains",unit:"1 kg",color:"#b99b66"}],
  [5,{name:"Corn",price:50,category:"Vegetables",unit:"1 kg",color:"#dcb84b"}],[6,{name:"Oats",price:170,category:"Grains",unit:"1 kg",color:"#a88d68"}],[7,{name:"Soy Beans",price:40,category:"Grains",unit:"1 kg",color:"#dad0ad"}],[8,{name:"Quinoa",price:170,category:"Grains",unit:"1 kg",color:"#c7b78f"}],
  [9,{name:"Oranges",price:85,category:"Fruits",unit:"1 kg",color:"#e48b38"}],[10,{name:"Bananas",price:127,category:"Fruits",unit:"1 kg",color:"#dcb84b"}],[11,{name:"Strawberries",price:19,category:"Fruits",unit:"100 g",color:"#c94b45"}],[12,{name:"Blueberries",price:490,category:"Fruits",unit:"150 g",color:"#4d5f96"}],
  [13,{name:"Tomatoes",price:45,category:"Vegetables",unit:"1 kg",color:"#d85b43"}],[14,{name:"Potatoes",price:127,category:"Vegetables",unit:"1 kg",color:"#c79a63"}],[15,{name:"Carrots",price:78,category:"Vegetables",unit:"1 kg",color:"#e58a3b"}],[16,{name:"Onions",price:55,category:"Vegetables",unit:"1 kg",color:"#b87362"}],
  [17,{name:"Cabbage",price:12,category:"Vegetables",unit:"1 kg",color:"#91b86a"}],[18,{name:"Broccoli",price:55,category:"Vegetables",unit:"1 kg",color:"#4f8054"}],[19,{name:"Spinach",price:24,category:"Vegetables",unit:"1 kg",color:"#4a7d4e"}],[20,{name:"Cucumbers",price:32,category:"Vegetables",unit:"1 kg",color:"#78a66c"}]
]);

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

async function body(req,maxBytes=1024*64) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > maxBytes) throw Object.assign(new Error("Request is too large."), { status: 413 });
  }
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw Object.assign(new Error("Invalid JSON request."), { status: 400 }); }
}

function parseProductImage(dataUrl) {
  const match=String(dataUrl||"").match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!match)throw Object.assign(new Error("Choose a valid JPEG, PNG or WebP cover image."),{status:400});
  const contentType=match[1],buffer=Buffer.from(match[2],"base64");
  if(buffer.length<16||buffer.length>2.5*1024*1024)throw Object.assign(new Error("Product images must be 2.5 MB or smaller."),{status:400});
  const valid=contentType==="image/png"?buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):contentType==="image/jpeg"?buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff:buffer.toString("ascii",0,4)==="RIFF"&&buffer.toString("ascii",8,12)==="WEBP";
  if(!valid)throw Object.assign(new Error("The selected file does not match its image type."),{status:400});
  const extension={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[contentType];
  return {buffer,contentType,extension};
}
async function saveProductImage(dataUrl) {
  const {buffer,contentType,extension}=parseProductImage(dataUrl);
  if(process.env.VERCEL||process.env.BLOB_STORE_ID||process.env.BLOB_READ_WRITE_TOKEN){
    if(process.env.VERCEL&&!process.env.BLOB_STORE_ID&&!process.env.BLOB_READ_WRITE_TOKEN)throw Object.assign(new Error("Product image storage is not connected. Connect a public Vercel Blob store to this project, then retry."),{status:503});
    const {put}=require("@vercel/blob");
    const blob=await put(`products/${crypto.randomUUID()}.${extension}`,buffer,{access:"public",addRandomSuffix:true,contentType,cacheControlMaxAge:60*60*24*30});
    return blob.url;
  }
  const filename=`${crypto.randomUUID()}.${extension}`,directory=path.join(__dirname,"..",".data","product-images");
  await fs.promises.mkdir(directory,{recursive:true});
  await fs.promises.writeFile(path.join(directory,filename),buffer,{flag:"wx"});
  return `/product-images/${filename}`;
}
async function deleteProductImage(image) {
  if(typeof image!=="string"||!image)return;
  if(/^\/product-images\/[a-f0-9-]{36}\.(?:jpg|png|webp)$/i.test(image)){
    const filename=image.split("/").pop();
    await fs.promises.unlink(path.join(__dirname,"..",".data","product-images",filename)).catch(error=>{if(error.code!=="ENOENT")throw error;});
  }else{
    let url;try{url=new URL(image);}catch{return;}
    if(url.protocol==="https:"&&url.hostname.endsWith(".public.blob.vercel-storage.com")){
      const {del}=require("@vercel/blob");await del(image,{access:"public"});
    }
  }
}
function productRecord(row) {
  return {id:Number(row.id),name:row.name,category:row.category,unit:row.unit,color:row.color,image:row.image||"",price:Number(row.price),featured:Boolean(Number(row.featured)),active:Boolean(Number(row.active)),rating:Number(row.rating||0),reviewCount:Number(row.review_count||0)};
}

function cookies(req) {
  return Object.fromEntries(String(req.headers.cookie || "").split(";").map(part => {
    const at = part.indexOf("=");
    return at < 0 ? ["", ""] : [part.slice(0, at).trim(), decodeURIComponent(part.slice(at + 1).trim())];
  }));
}
function setSessionCookie(req, res, token) {
  res.setHeader("Set-Cookie", sessionCookieValue(req,token));
}
function sessionCookieValue(req,token) {
  const secure = process.env.NODE_ENV === "production" || req.headers["x-forwarded-proto"] === "https";
  const flags = `Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? "; Secure" : ""}`;
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; ${flags}`;
}
function clearSessionCookie(req, res) {
  const secure = process.env.NODE_ENV === "production" || req.headers["x-forwarded-proto"] === "https";
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`);
}
function tokenHash(token) { return crypto.createHash("sha256").update(token).digest("hex"); }
function emailValid(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254; }
function decodeJson(value) { if(typeof value!=="string")return value;try{return JSON.parse(value);}catch{return value;} }
async function inTransaction(work) {
  if(storageMode==="sqlite"){
    const previous=sqliteTransactionQueue;
    let release;
    sqliteTransactionQueue=new Promise(resolve=>{release=resolve;});
    await previous;
    try{sqlite.exec("BEGIN IMMEDIATE");const result=await work(pool);sqlite.exec("COMMIT");return result;}
    catch(error){try{sqlite.exec("ROLLBACK");}catch{}throw error;}
    finally{release();}
  }
  const client=await pool.connect();
  try{await client.query("BEGIN");const result=await work(client);await client.query("COMMIT");return result;}
  catch(error){await client.query("ROLLBACK").catch(()=>{});throw error;}
  finally{client.release();}
}
const orderStatuses = new Set(["Placed","Confirmed","Preparing","Out for delivery","Delivered","Cancelled"]);
function adminEmailConfigured() { return emailValid(String(process.env.BUYFARM_ADMIN_EMAIL || "")); }
function adminKeyConfigured() { return /^[A-Za-z0-9_-]{43,}$/.test(String(process.env.BUYFARM_ADMIN_KEY || "")); }
function adminKeyMatches(req) {
  const expected=String(process.env.BUYFARM_ADMIN_KEY || ""),provided=String(req.headers["x-buyfarm-admin-key"] || "");
  if(!adminKeyConfigured()||provided.length!==expected.length)return false;
  return crypto.timingSafeEqual(Buffer.from(provided),Buffer.from(expected));
}
function ownerEmailMatches(user) { return adminEmailConfigured() && String(user.email).toLowerCase()===String(process.env.BUYFARM_ADMIN_EMAIL).trim().toLowerCase(); }
function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[character])); }
async function sendOrderNotification(order,user) {
  if(!process.env.RESEND_API_KEY||!process.env.RESEND_FROM_EMAIL||!adminEmailConfigured())return;
  const items=decodeJson(order.items)||[];
  const itemRows=items.map(item=>`<tr><td style="padding:8px;border-bottom:1px solid #e5ece5">${escapeHtml(item.name)} × ${Number(item.quantity)||0}</td><td style="padding:8px;border-bottom:1px solid #e5ece5;text-align:right">₹${(Number(item.price)||0).toLocaleString("en-IN")}</td></tr>`).join("");
  const orderRef=String(order.id).slice(0,8).toUpperCase();
  const html=`<div style="font-family:Arial,sans-serif;color:#183e28;max-width:600px;margin:auto"><p style="color:#2d7a4b;font-weight:bold;letter-spacing:.12em">BUYFARM · NEW ORDER</p><h1 style="font-size:26px">Order ${escapeHtml(orderRef)} received</h1><p>${escapeHtml(user.full_name)} (${escapeHtml(user.email)}) placed an order.</p><table style="width:100%;border-collapse:collapse">${itemRows}<tr><td style="padding:12px 8px;font-weight:bold">Total</td><td style="padding:12px 8px;text-align:right;font-weight:bold">₹${(Number(order.total)||0).toLocaleString("en-IN")}</td></tr></table><p>Payment method: ${escapeHtml(order.payment_method)}</p><p>Open the BuyFarm owner dashboard to view delivery details and update its status.</p></div>`;
  try {
    const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":`Bearer ${process.env.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.RESEND_FROM_EMAIL,to:[process.env.BUYFARM_ADMIN_EMAIL],subject:`BuyFarm order ${orderRef} · ₹${Number(order.total)||0}`,html}),signal:AbortSignal.timeout(5000)});
    if(!response.ok)console.warn("BuyFarm order email was not accepted by Resend (HTTP",response.status+").");
  } catch { console.warn("BuyFarm order email could not be delivered; the order remains saved in the owner dashboard."); }
}
async function sendOrderReviewNotification(review,ratings,user,order) {
  if(!process.env.RESEND_API_KEY||!process.env.RESEND_FROM_EMAIL||!adminEmailConfigured())return;
  const orderRef=String(order.id).slice(0,8).toUpperCase();
  const ratingRows=ratings.map(item=>{
    const rating=Number(item.rating)||0,stars="★".repeat(rating)+"☆".repeat(5-rating);
    return `<li style="margin:8px 0"><strong>${escapeHtml(item.product_name)}</strong> · <span style="color:#b47a1b">${stars}</span> · ${rating}/5</li>`;
  }).join("");
  const comment=String(review.comment||"").trim();
  const commentBlock=comment?`<blockquote style="margin:16px 0;padding:14px 18px;border-left:3px solid #83b887;background:#f3f8f1">${escapeHtml(comment)}</blockquote>`:"<p>No written comment was added.</p>";
  const html=`<div style="font-family:Arial,sans-serif;color:#183e28;max-width:600px;margin:auto"><p style="color:#2d7a4b;font-weight:bold;letter-spacing:.12em">BUYFARM · ORDER REVIEW</p><h1 style="font-size:24px">Review for delivered order ${escapeHtml(orderRef)}</h1><p>${escapeHtml(user.full_name)} (${escapeHtml(user.email)}) rated these items:</p><ul>${ratingRows}</ul><h2>Customer comment</h2>${commentBlock}<p>Open the BuyFarm owner dashboard to review customer feedback.</p></div>`;
  try{
    const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.RESEND_FROM_EMAIL,to:[process.env.BUYFARM_ADMIN_EMAIL],subject:`BuyFarm order review · ${orderRef} · ${ratings.length} item${ratings.length===1?"":"s"}`,html}),signal:AbortSignal.timeout(5000)});
    if(!response.ok)console.warn("BuyFarm order review email was not accepted by Resend (HTTP",response.status+").");
  }catch{console.warn("BuyFarm order review email could not be delivered; the review remains saved in the owner dashboard.");}
}

function smsPhone(value) {
  const raw=String(value||"").trim();
  if(raw.startsWith("+"))return `+${raw.slice(1).replace(/\D/g,"")}`;
  const digits=raw.replace(/\D/g,"");
  if(digits.length===10)return `${process.env.BUYFARM_DEFAULT_COUNTRY_CODE||"+91"}${digits}`;
  if(digits.length===12&&digits.startsWith("91"))return `+${digits}`;
  return "";
}
async function sendSms(to, message) {
  const sid=String(process.env.TWILIO_ACCOUNT_SID||""),token=String(process.env.TWILIO_AUTH_TOKEN||""),from=String(process.env.TWILIO_FROM_NUMBER||"");
  const recipient=smsPhone(to);
  if(!sid||!token||!from||!recipient)return false;
  try {
    const response=await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,{
      method:"POST",headers:{Authorization:`Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({From:from,To:recipient,Body:message}),signal:AbortSignal.timeout(5000)
    });
    if(!response.ok)console.warn("BuyFarm SMS provider did not accept a notification (HTTP",response.status+").");
    return response.ok;
  } catch { console.warn("BuyFarm SMS notification failed; the order remains saved.");return false; }
}
async function sendNewOrderSms(order) {
  if(!process.env.BUYFARM_ADMIN_PHONE)return;
  await sendSms(process.env.BUYFARM_ADMIN_PHONE,`BuyFarm order ${String(order.id).slice(0,8).toUpperCase()} received · ₹${Number(order.total)||0}. Sign in to the owner dashboard for details.`);
}
async function sendOrderStatusSms(order) {
  const delivery=decodeJson(order.delivery)||{},ref=String(order.id).slice(0,8).toUpperCase();
  const customer=delivery.phone?sendSms(delivery.phone,`BuyFarm order ${ref}: ${order.status}. Track your order in My orders.`):Promise.resolve(false);
  const admin=process.env.BUYFARM_ADMIN_PHONE?sendSms(process.env.BUYFARM_ADMIN_PHONE,`BuyFarm order ${ref} updated: ${order.status}.`):Promise.resolve(false);
  await Promise.all([customer,admin]);
}

function googleConfig() {
  return {clientId:String(process.env.BUYFARM_GOOGLE_CLIENT_ID||""),clientSecret:String(process.env.BUYFARM_GOOGLE_CLIENT_SECRET||""),redirectUri:String(process.env.BUYFARM_GOOGLE_REDIRECT_URI||"")};
}
function googleReady() { const config=googleConfig();return Boolean(config.clientId&&config.clientSecret&&config.redirectUri.startsWith("https://")); }
const googleStateCookie="buyfarm_google_state";
function cookieFlags(req,maxAge=600) {
  const secure=process.env.NODE_ENV==="production"||req.headers["x-forwarded-proto"]==="https";
  return `Path=/api/handler; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure?"; Secure":""}`;
}
function setGoogleStateCookie(req,res,value) { res.setHeader("Set-Cookie",`${googleStateCookie}=${encodeURIComponent(value)}; ${cookieFlags(req)}`); }
function clearGoogleStateCookie(req) { const secure=process.env.NODE_ENV==="production"||req.headers["x-forwarded-proto"]==="https";return `${googleStateCookie}=; Path=/api/handler; HttpOnly; SameSite=Lax; Max-Age=0${secure?"; Secure":""}`; }
function sameSecret(a,b) { const left=Buffer.from(String(a||"")),right=Buffer.from(String(b||""));return left.length===right.length&&left.length>0&&crypto.timingSafeEqual(left,right); }
function safeOauthReturn(value) {
  const allowed=new Set(["index.html","products.html","productsfruits.html","productsgrains.html","productsvegetables.html","cart.html","orders.html","account.html","wishlist.html","admin.html"]);
  const page=String(value||"").replace(/^\/+/,"").split(/[?#]/)[0];
  return allowed.has(page)?page:"account.html";
}
let googleJwksCache=null;
async function googleJwks(force=false) {
  if(!force&&googleJwksCache&&googleJwksCache.expires>Date.now())return googleJwksCache.keys;
  const response=await fetch("https://www.googleapis.com/oauth2/v3/certs",{signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw new Error("Google public keys are unavailable.");
  const result=await response.json();
  googleJwksCache={keys:result.keys||[],expires:Date.now()+3600000};
  return googleJwksCache.keys;
}
async function verifyGoogleIdToken(token,expectedNonce,clientId) {
  const parts=String(token||"").split(".");
  if(parts.length!==3)throw new Error("Google returned an invalid identity token.");
  const decodePart=value=>JSON.parse(Buffer.from(value,"base64url").toString("utf8"));
  const header=decodePart(parts[0]),claims=decodePart(parts[1]);
  if(header.alg!=="RS256"||!header.kid)throw new Error("Google returned an unsupported identity token.");
  let keys=await googleJwks(),jwk=keys.find(key=>key.kid===header.kid&&key.kty==="RSA");
  if(!jwk){keys=await googleJwks(true);jwk=keys.find(key=>key.kid===header.kid&&key.kty==="RSA");}
  if(!jwk||!crypto.verify("RSA-SHA256",Buffer.from(`${parts[0]}.${parts[1]}`),crypto.createPublicKey({key:jwk,format:"jwk"}),Buffer.from(parts[2],"base64url")))throw new Error("Google identity token signature is invalid.");
  const audiences=Array.isArray(claims.aud)?claims.aud:[claims.aud];
  const now=Math.floor(Date.now()/1000);
  if(!["https://accounts.google.com","accounts.google.com"].includes(claims.iss)||!audiences.includes(clientId)||(claims.azp&&claims.azp!==clientId)||(audiences.length>1&&claims.azp!==clientId)||!claims.sub||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now+60||!sameSecret(claims.nonce,expectedNonce)||!emailValid(String(claims.email||""))||!(claims.email_verified===true||claims.email_verified==="true"))throw new Error("Google identity could not be verified.");
  return claims;
}
async function googleUser(claims) {
  const linkedAccount=await pool.query("SELECT id,full_name,email,google_sub FROM users WHERE google_sub=$1 LIMIT 1",[claims.sub]);
  if(linkedAccount.rows[0])return {id:linkedAccount.rows[0].id,full_name:linkedAccount.rows[0].full_name,email:linkedAccount.rows[0].email};
  const existing=await pool.query("SELECT id,full_name,email,google_sub FROM users WHERE lower(email)=lower($1) LIMIT 1",[claims.email]);
  if(!existing.rows[0]){
    const error=new Error("This Google email does not have a BuyFarm account yet.");
    error.code="GOOGLE_ACCOUNT_NOT_FOUND";
    error.email=String(claims.email||"");
    error.name=String(claims.name||"").trim().slice(0,80);
    throw error;
  }
  const user=existing.rows[0];
  if(user.google_sub&&user.google_sub!==claims.sub)throw new Error("This email is connected to a different Google account.");
  if(!user.google_sub){
    const linked=await pool.query("UPDATE users SET google_sub=$1 WHERE id=$2 AND google_sub IS NULL RETURNING google_sub",[claims.sub,user.id]);
    if(!linked.rows.length){const latest=await pool.query("SELECT google_sub FROM users WHERE id=$1",[user.id]);if(latest.rows[0]?.google_sub!==claims.sub)throw new Error("This email is connected to a different Google account.");}
  }
  return {id:user.id,full_name:user.full_name,email:user.email};
}

async function currentUser(req) {
  const token = cookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const result = await pool.query(
    "SELECT u.id, u.full_name, u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()",
    [tokenHash(token)]
  );
  return result.rows[0] || null;
}
async function createSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiry = new Date(Date.now() + SESSION_DAYS * 86400000);
  await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,$3)", [tokenHash(token), userId, expiry]);
  setSessionCookie(req, res, token);
}
async function passwordHash(password, salt) {
  const key = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return key.toString("hex");
}

function parsePath(req) {
  try { return new URL(req.url, "http://buyfarm.local"); } catch { return new URL("/", "http://buyfarm.local"); }
}
function validAddress(input) {
  return input && typeof input === "object" && String(input.fullName || input.name || "").trim().length >= 2 &&
    /^\d{10}$/.test(String(input.phone || "").replace(/\D/g, "")) &&
    String(input.address || "").trim().length >= 5 && /^\d{6}$/.test(String(input.pincode || ""));
}

async function route(req, res) {
  const url = parsePath(req);
  const routedPath = url.pathname === "/api/handler" ? url.searchParams.get("__path") : null;
  const requestPath = typeof routedPath === "string" && routedPath.startsWith("/api/")
    ? new URL(routedPath, "http://buyfarm.local").pathname
    : url.pathname;
  const path = requestPath.replace(/\/$/, "") || "/";
  const method = req.method || "GET";
  if (method === "OPTIONS") { res.statusCode = 204; res.end(); return; }
  try {
    if (path === "/api/health" && method === "GET") {
      if(storageMode === "unconfigured")return send(res,503,{ok:false,error:"Set DATABASE_URL in the hosting environment before enabling account storage."});
      if(storageMode === "sqlite")return send(res,200,{ok:true,database:"local SQLite"});
      try{await pool.query("SELECT 1");return send(res,200,{ok:true,database:"connected"});}
      catch{return send(res,503,{ok:false,error:"BuyFarm could not reach PostgreSQL. Check DATABASE_URL and start the database."});}
    }
    if(path==="/api/auth/providers"&&method==="GET")return send(res,200,{google:storageMode!=="unconfigured"&&googleReady()});
    if(path==="/api/auth/google/start"&&method==="GET"){
      if(storageMode==="unconfigured"||!googleReady()){res.statusCode=302;res.setHeader("Location","/login.html?oauth=unconfigured");res.end();return;}
      const state=crypto.randomBytes(32).toString("base64url"),nonce=crypto.randomBytes(32).toString("base64url"),verifier=crypto.randomBytes(32).toString("base64url");
      const oauthState=JSON.stringify({state,nonce,verifier,returnPage:safeOauthReturn(url.searchParams.get("return"))});
      setGoogleStateCookie(req,res,oauthState);
      const config=googleConfig(),authorization=new URL("https://accounts.google.com/o/oauth2/v2/auth");
      const challenge=crypto.createHash("sha256").update(verifier).digest("base64url");
      authorization.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:"code",scope:"openid email profile",state,nonce,code_challenge:challenge,code_challenge_method:"S256"}).toString();
      res.statusCode=302;res.setHeader("Location",authorization.toString());res.end();return;
    }
    if(storageMode === "unconfigured")return send(res,503,{error:"PostgreSQL is required for account and order storage on the hosting platform. Set DATABASE_URL."});
    await ensureSchema();

    if(path==="/api/auth/google/callback"&&method==="GET"){
      const redirectTo=(page,params={})=>{const query=new URLSearchParams(params).toString();res.statusCode=303;res.setHeader("Set-Cookie",clearGoogleStateCookie(req));res.setHeader("Location",`/${page}${query?`?${query}`:""}`);res.end();};
      let saved={};
      try {
        saved=JSON.parse(cookies(req)[googleStateCookie]||"{}");
        if(url.searchParams.has("error")||!url.searchParams.get("code")||!sameSecret(url.searchParams.get("state"),saved.state)||!saved.nonce||!saved.verifier)throw new Error("Google sign-in was cancelled or its security check failed.");
        const config=googleConfig(),tokenResponse=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:url.searchParams.get("code"),client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:config.redirectUri,grant_type:"authorization_code",code_verifier:saved.verifier}),signal:AbortSignal.timeout(7000)});
        const tokenData=await tokenResponse.json().catch(()=>({}));
        if(!tokenResponse.ok||!tokenData.id_token)throw new Error("Google could not complete sign-in.");
        const claims=await verifyGoogleIdToken(tokenData.id_token,saved.nonce,config.clientId),user=await googleUser(claims);
        const token=crypto.randomBytes(32).toString("base64url"),expiry=new Date(Date.now()+SESSION_DAYS*86400000);
        await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,$3)",[tokenHash(token),user.id,expiry]);
        const landingPage=ownerEmailMatches(user)?"admin.html":safeOauthReturn(saved.returnPage);
        res.statusCode=303;res.setHeader("Set-Cookie",[sessionCookieValue(req,token),clearGoogleStateCookie(req)]);res.setHeader("Location",`/${landingPage}?oauth=success`);res.end();return;
      } catch(error) {
        console.warn("BuyFarm Google sign-in failed:",error.message);
        if(error.code==="GOOGLE_ACCOUNT_NOT_FOUND"){
          redirectTo("register.html",{oauth:"unregistered",email:error.email,name:error.name,return:safeOauthReturn(saved.returnPage)});return;
        }
        redirectTo("login.html",{oauth:"failed"});return;
      }
    }

    if(path==="/api/products"&&method==="GET"){
      const result=await pool.query("SELECT p.id,p.name,p.category,p.unit,p.color,p.image,p.price,p.featured,p.active,COALESCE(r.rating,0) AS rating,COALESCE(r.review_count,0) AS review_count FROM products p LEFT JOIN (SELECT product_id,AVG(rating) AS rating,COUNT(*) AS review_count FROM (SELECT product_id,rating FROM product_reviews WHERE order_id IS NULL UNION ALL SELECT product_id,rating FROM order_review_ratings) all_ratings GROUP BY product_id) r ON r.product_id=p.id ORDER BY p.id");
      return send(res,200,{products:result.rows.map(productRecord)});
    }
    if(path==="/api/store-status"&&method==="GET"){
      const result=await pool.query("SELECT value FROM app_settings WHERE key='store-accepting-orders'");
      return send(res,200,{acceptingOrders:result.rows[0]?.value!=="0"});
    }
    if(path==="/api/delivery-options"&&method==="GET"){
      const result=await pool.query("SELECT id,fee,eta,enabled FROM delivery_options ORDER BY CASE id WHEN 'standard' THEN 0 ELSE 1 END");
      return send(res,200,{options:result.rows.map(row=>({id:row.id,label:row.id==="standard"?"Standard":"Express",fee:Number(row.fee),eta:row.eta,enabled:Boolean(Number(row.enabled))}))});
    }
    if(path==="/api/location/reverse"&&method==="POST"){
      if(!await currentUser(req))return send(res,401,{error:"Sign in before using address lookup."});
      const input=await body(req),latitude=Number(input.lat),longitude=Number(input.lon);
      if(!Number.isFinite(latitude)||latitude < -90||latitude>90||!Number.isFinite(longitude)||longitude < -180||longitude>180)return send(res,400,{error:"The browser returned an invalid location."});
      if(!process.env.GOOGLE_MAPS_API_KEY)return send(res,503,{error:"Address lookup needs a Google Maps Geocoding key. You can enter your address manually."});
      const endpoint=new URL("https://maps.googleapis.com/maps/api/geocode/json");
      endpoint.search=new URLSearchParams({latlng:`${latitude},${longitude}`,key:process.env.GOOGLE_MAPS_API_KEY}).toString();
      const response=await fetch(endpoint,{signal:AbortSignal.timeout(6000)}),data=await response.json().catch(()=>({}));
      const result=data.results?.[0];
      if(!response.ok||data.status!=="OK"||!result)return send(res,502,{error:"We could not find a street address for that location. Enter it manually."});
      const pincode=result.address_components?.find(component=>component.types?.includes("postal_code"))?.long_name||"";
      return send(res,200,{address:String(result.formatted_address||""),pincode:/^\d{6}$/.test(pincode)?pincode:""});
    }

    if (path === "/api/contact" && method === "POST") {
      const input = await body(req);
      const name=String(input.name||"").trim(), email=String(input.email||"").trim().toLowerCase(), message=String(input.message||"").trim();
      if(name.length<2||name.length>80||!emailValid(email)||message.length<10||message.length>4000) return send(res,400,{error:"Enter your name, a valid email, and a message of at least 10 characters."});
      const user=await currentUser(req);
      const result=await pool.query("INSERT INTO contact_messages(user_id,name,email,message) VALUES($1,$2,$3,$4) RETURNING id",[user?.id||null,name,email,message]);
      return send(res,201,{ok:true,reference:result.rows[0].id.slice(0,8).toUpperCase()});
    }

    if (path === "/api/auth/register" && method === "POST") {
      const input = await body(req);
      const name = String(input.name || "").trim();
      const email = String(input.email || "").trim().toLowerCase();
      const password = String(input.password || "");
      if (name.length < 2 || name.length > 80) return send(res, 400, { error: "Enter your name (2–80 characters)." });
      if (!emailValid(email)) return send(res, 400, { error: "Enter a valid email address." });
      if (password.length < 10 || password.length > 128) return send(res, 400, { error: "Use a password with 10–128 characters." });
      const salt = crypto.randomBytes(16).toString("hex");
      const hash = await passwordHash(password, salt);
      let created;
      try {
        created = await pool.query("INSERT INTO users(full_name,email,password_hash) VALUES($1,$2,$3) RETURNING id,full_name,email", [name,email,`${salt}:${hash}`]);
      } catch (error) {
        if (error.code === "23505" || error.errcode === 2067 || /UNIQUE constraint failed/i.test(error.message||"")) return send(res, 409, { error: "An account with this email already exists. Sign in instead." });
        throw error;
      }
      await createSession(req, res, created.rows[0].id);
      return send(res, 201, { user: created.rows[0], isAdmin: ownerEmailMatches(created.rows[0]) });
    }

    if (path === "/api/auth/login" && method === "POST") {
      const input = await body(req);
      const email = String(input.email || "").trim().toLowerCase();
      const password = String(input.password || "");
      if(!emailValid(email)||password.length>128)return send(res,401,{error:"Email or password is incorrect."});
      const result = await pool.query("SELECT id,full_name,email,password_hash FROM users WHERE lower(email)=lower($1)", [email]);
      const user = result.rows[0];
      const [salt, expected] = user?.password_hash.split(":") || ["", ""];
      const actual = user ? await passwordHash(password, salt) : await passwordHash(password || "invalid", "00000000000000000000000000000000");
      const ok = Boolean(user && expected.length === actual.length && crypto.timingSafeEqual(Buffer.from(expected,"hex"), Buffer.from(actual,"hex")));
      if (!ok) return send(res, 401, { error: "Email or password is incorrect." });
      await createSession(req, res, user.id);
      return send(res, 200, { user: { id:user.id, full_name:user.full_name, email:user.email }, isAdmin: ownerEmailMatches(user) });
    }

    if (path === "/api/auth/logout" && method === "POST") {
      const token = cookies(req)[SESSION_COOKIE];
      if (token) await pool.query("DELETE FROM sessions WHERE token_hash=$1", [tokenHash(token)]);
      clearSessionCookie(req, res);
      return send(res, 200, { ok: true });
    }

    if (path === "/api/auth/me" && method === "GET") {
      const user = await currentUser(req);
      return send(res, user ? 200 : 401, user ? { user, isAdmin: ownerEmailMatches(user) } : { error: "Sign in to continue." });
    }

    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: "Sign in to continue." });

    const orderReviewMatch=path.match(/^\/api\/orders\/((?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}))\/reviews$/i);
    if(orderReviewMatch&&method==="POST"){
      const orderResult=await pool.query("SELECT id,status,items FROM orders WHERE id=$1 AND user_id=$2",[orderReviewMatch[1],user.id]);
      if(!orderResult.rows.length)return send(res,404,{error:"That order could not be found in your account."});
      const order=orderResult.rows[0];
      if(order.status!=="Delivered")return send(res,409,{error:"You can review this order after it has been marked delivered."});
      const alreadyReviewed=await pool.query("SELECT order_id FROM order_reviews WHERE order_id=$1 AND user_id=$2",[order.id,user.id]);
      if(alreadyReviewed.rows.length)return send(res,409,{error:"You have already reviewed this delivered order."});
      const input=await body(req),comment=String(input.comment||"").trim(),orderItems=decodeJson(order.items);
      if(comment.length>1000)return send(res,400,{error:"Keep your order review under 1,000 characters."});
      const purchased=new Map((Array.isArray(orderItems)?orderItems:[]).map(item=>[Number(item.id),String(item.name||"Product")]));
      if(!Array.isArray(input.ratings)||input.ratings.length!==purchased.size)return send(res,400,{error:"Choose a 1–5 star rating for every item in this order."});
      const ratingByProduct=new Map();
      for(const entry of input.ratings){
        const id=Number(entry.productId),rating=Number(entry.rating);
        if(!Number.isSafeInteger(id)||!purchased.has(id))return send(res,403,{error:"You can only rate products included in this delivered order."});
        if(!Number.isInteger(rating)||rating<1||rating>5)return send(res,400,{error:"Choose a 1–5 star rating for every item in this order."});
        if(ratingByProduct.has(id))return send(res,400,{error:"Rate each item in this order once."});
        ratingByProduct.set(id,rating);
      }
      if(ratingByProduct.size!==purchased.size)return send(res,400,{error:"Choose a rating for every item in this order."});
      const ratingRows=[...ratingByProduct].map(([product_id,rating])=>({product_id,product_name:purchased.get(product_id),rating}));
      const saved=await inTransaction(async transaction=>{
        const inserted=await transaction.query("INSERT INTO order_reviews(order_id,user_id,comment) VALUES($1,$2,$3) ON CONFLICT(order_id) DO NOTHING RETURNING order_id,comment,created_at",[order.id,user.id,comment]);
        if(!inserted.rows.length)return null;
        for(const rating of ratingRows)await transaction.query("INSERT INTO order_review_ratings(order_id,user_id,product_id,product_name,rating) VALUES($1,$2,$3,$4,$5)",[order.id,user.id,rating.product_id,rating.product_name,rating.rating]);
        return inserted.rows[0];
      });
      if(!saved)return send(res,409,{error:"You have already reviewed this delivered order."});
      const products=await Promise.all(ratingRows.map(async item=>{
        const aggregate=await pool.query("SELECT COALESCE(AVG(rating),0) AS rating,COUNT(*) AS review_count FROM (SELECT product_id,rating FROM product_reviews WHERE order_id IS NULL UNION ALL SELECT product_id,rating FROM order_review_ratings) all_ratings WHERE product_id=$1",[item.product_id]);
        return {id:item.product_id,rating:Number(aggregate.rows[0].rating||0),reviewCount:Number(aggregate.rows[0].review_count||0)};
      }));
      await sendOrderReviewNotification(saved,ratingRows,user,order);
      return send(res,201,{review:saved,ratings:ratingRows,products});
    }
    const legacyReviewMatch=path.match(/^\/api\/products\/(\d{1,10})\/reviews$/);
    if(legacyReviewMatch&&method==="POST")return send(res,409,{error:"Reviews are available from My orders after delivery is complete."});

    if (path === "/api/admin/orders" || path.startsWith("/api/admin/orders/")) {
      if(!adminEmailConfigured()||!adminKeyConfigured())return send(res,503,{error:"Owner access is not configured. Set BUYFARM_ADMIN_EMAIL and a 32-byte BUYFARM_ADMIN_KEY."});
      if(!ownerEmailMatches(user)||!adminKeyMatches(req))return send(res,403,{error:"This account does not have owner access."});
      if(path === "/api/admin/orders" && method === "GET") {
        const filter=url.searchParams.get("status");
        if(filter && filter!=="all" && !orderStatuses.has(filter))return send(res,400,{error:"Choose a valid order status."});
        const result=await pool.query(
          "SELECT o.id,o.user_id,o.items,o.total,o.payment_method,o.status,o.delivery,o.created_at,u.full_name AS customer_name,u.email AS customer_email FROM orders o JOIN users u ON u.id=o.user_id WHERE ($1='all' OR o.status=$1) ORDER BY o.created_at DESC LIMIT 250",
          [filter||"all"]
        );
        return send(res,200,{orders:result.rows.map(order=>({...order,items:decodeJson(order.items),delivery:decodeJson(order.delivery)})),statuses:[...orderStatuses],emailAlertsConfigured:Boolean(process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL&&adminEmailConfigured()),smsAlertsConfigured:Boolean(process.env.TWILIO_ACCOUNT_SID&&process.env.TWILIO_AUTH_TOKEN&&process.env.TWILIO_FROM_NUMBER&&process.env.BUYFARM_ADMIN_PHONE)});
      }
      const match=path.match(/^\/api\/admin\/orders\/([a-zA-Z0-9-]{8,64})$/);
      if(match && method === "PATCH") {
        const input=await body(req),status=String(input.status||"");
        if(!orderStatuses.has(status))return send(res,400,{error:"Choose a valid order status."});
        const previous=await pool.query("SELECT status FROM orders WHERE id=$1",[match[1]]);
        if(!previous.rows.length)return send(res,404,{error:"That order could not be found."});
        const result=await pool.query("UPDATE orders SET status=$1 WHERE id=$2 RETURNING id,items,total,payment_method,status,delivery,created_at",[status,match[1]]);
        const order=result.rows[0];
        if(previous.rows[0].status!==status)await sendOrderStatusSms(order);
        return send(res,200,{order:{...order,items:decodeJson(order.items),delivery:decodeJson(order.delivery)}});
      }
    }

    if(path==="/api/admin/products"||path.startsWith("/api/admin/products/")||path==="/api/admin/reviews"){
      if(!adminEmailConfigured()||!adminKeyConfigured())return send(res,503,{error:"Owner access is not configured. Set BUYFARM_ADMIN_EMAIL and a 32-byte BUYFARM_ADMIN_KEY."});
      if(!ownerEmailMatches(user)||!adminKeyMatches(req))return send(res,403,{error:"This account does not have owner access."});
      if(path==="/api/admin/products"&&method==="GET"){
        const result=await pool.query("SELECT p.id,p.name,p.category,p.unit,p.color,p.image,p.price,p.featured,p.active,COALESCE(r.rating,0) AS rating,COALESCE(r.review_count,0) AS review_count FROM products p LEFT JOIN (SELECT product_id,AVG(rating) AS rating,COUNT(*) AS review_count FROM (SELECT product_id,rating FROM product_reviews WHERE order_id IS NULL UNION ALL SELECT product_id,rating FROM order_review_ratings) all_ratings GROUP BY product_id) r ON r.product_id=p.id ORDER BY p.id");
        return send(res,200,{products:result.rows.map(productRecord)});
      }
      if(path==="/api/admin/products"&&method==="POST"){
        const input=await body(req,4*1024*1024),name=String(input.name||"").trim(),category=String(input.category||"Other"),unit=String(input.unit||"").trim(),price=Number(input.price),allowedCategories=new Set(["Fruits","Vegetables","Grains","Other"]);
        if(name.length<2||name.length>80||!allowedCategories.has(category)||unit.length<1||unit.length>30||!Number.isInteger(price)||price<0||price>1000000)return send(res,400,{error:"Enter a product name, category, unit and whole-number price from ₹0 to ₹10,00,000."});
        if(!input.imageData)return send(res,400,{error:"A cover image is required for every new product."});
        let image;
        try{image=await saveProductImage(input.imageData);}catch(error){if(error.status)return send(res,error.status,{error:error.message});throw error;}
        const next=await pool.query("UPDATE product_id_sequence SET next_id=next_id+1 WHERE id=1 RETURNING next_id-1 AS id"),id=Number(next.rows[0]?.id);
        if(!Number.isSafeInteger(id)||id<1){await deleteProductImage(image).catch(()=>{});return send(res,503,{error:"The product ID counter is unavailable. Refresh the dashboard and try again."});}
        try{
          const result=await pool.query("INSERT INTO products(id,name,category,unit,color,image,price,featured,active) VALUES($1,$2,$3,$4,$5,$6,$7,$8,1) RETURNING id,name,category,unit,color,image,price,featured,active",[id,name,category,unit,"#78a66c",image,price,input.featured?1:0]);
          return send(res,201,{product:productRecord(result.rows[0])});
        }catch(error){await deleteProductImage(image).catch(()=>{});if(error.code==="23505"||error.errcode===2067)return send(res,409,{error:"Another product was added at the same time. Refresh the catalogue and try again."});throw error;}
      }
      if(path==="/api/admin/reviews"&&method==="GET"){
        const [orderReviews,ratingRows,legacyReviews]=await Promise.all([
          pool.query("SELECT r.order_id,r.user_id,r.comment,r.created_at,o.created_at AS order_created_at,u.full_name AS customer_name,u.email AS customer_email FROM order_reviews r JOIN orders o ON o.id=r.order_id JOIN users u ON u.id=r.user_id ORDER BY r.created_at DESC"),
          pool.query("SELECT order_id,product_id,product_name,rating FROM order_review_ratings ORDER BY created_at"),
          pool.query("SELECT r.id,r.product_id,r.user_id,r.rating,r.comment,r.order_id,r.created_at,o.created_at AS order_created_at,p.name AS product_name,u.full_name AS customer_name,u.email AS customer_email FROM product_reviews r JOIN users u ON u.id=r.user_id LEFT JOIN products p ON p.id=r.product_id LEFT JOIN orders o ON o.id=r.order_id WHERE r.order_id IS NULL ORDER BY r.created_at DESC")
        ]);
        const ratingsByOrder=new Map();
        for(const rating of ratingRows.rows){const list=ratingsByOrder.get(rating.order_id)||[];list.push(rating);ratingsByOrder.set(rating.order_id,list);}
        const reviews=[...orderReviews.rows.map(review=>({...review,ratings:ratingsByOrder.get(review.order_id)||[]})),...legacyReviews.rows.map(review=>({...review,ratings:[{product_id:review.product_id,product_name:review.product_name||"Deleted product",rating:review.rating}]}))].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
        return send(res,200,{reviews});
      }
      const match=path.match(/^\/api\/admin\/products\/(\d{1,10})$/);
      if(match&&method==="PATCH"){
        const id=Number(match[1]),input=await body(req),price=Number(input.price),featured=Boolean(input.featured),active=Boolean(input.active);
        if(!Number.isInteger(price)||price<0||price>1000000)return send(res,400,{error:"Enter a whole-number price from ₹0 to ₹10,00,000."});
        const result=await pool.query("UPDATE products SET price=$1,featured=$2,active=$3 WHERE id=$4 RETURNING id,name,category,unit,color,image,price,featured,active",[price,featured?1:0,active?1:0,id]);
        const row=result.rows[0];
        if(!row)return send(res,404,{error:"That product could not be found."});
        return send(res,200,{product:productRecord(row)});
      }
      if(match&&method==="DELETE"){
        const existing=await pool.query("SELECT id,image FROM products WHERE id=$1",[Number(match[1])]);
        if(!existing.rows.length)return send(res,404,{error:"That product could not be found."});
        await pool.query("DELETE FROM wishlist WHERE product_id=$1",[Number(match[1])]);
        await pool.query("DELETE FROM products WHERE id=$1",[Number(match[1])]);
        await deleteProductImage(existing.rows[0].image);
        return send(res,200,{ok:true});
      }
    }

    if(path==="/api/admin/delivery-options"||path.startsWith("/api/admin/delivery-options/")){
      if(!adminEmailConfigured()||!adminKeyConfigured())return send(res,503,{error:"Owner access is not configured. Set BUYFARM_ADMIN_EMAIL and a 32-byte BUYFARM_ADMIN_KEY."});
      if(!ownerEmailMatches(user)||!adminKeyMatches(req))return send(res,403,{error:"This account does not have owner access."});
      if(path==="/api/admin/delivery-options"&&method==="GET"){
        const result=await pool.query("SELECT id,fee,eta,enabled FROM delivery_options ORDER BY CASE id WHEN 'standard' THEN 0 ELSE 1 END");
        return send(res,200,{options:result.rows.map(row=>({id:row.id,label:row.id==="standard"?"Standard":"Express",fee:Number(row.fee),eta:row.eta,enabled:Boolean(Number(row.enabled))}))});
      }
      const match=path.match(/^\/api\/admin\/delivery-options\/(standard|express)$/);
      if(match&&method==="PATCH"){
        const input=await body(req),fee=Number(input.fee),eta=String(input.eta||"").trim(),enabled=Boolean(input.enabled);
        if(!Number.isInteger(fee)||fee<0||fee>100000||eta.length<2||eta.length>60)return send(res,400,{error:"Enter a whole-number fee and a delivery estimate between 2 and 60 characters."});
        const result=await pool.query("UPDATE delivery_options SET fee=$1,eta=$2,enabled=$3 WHERE id=$4 RETURNING id,fee,eta,enabled",[fee,eta,enabled?1:0,match[1]]);
        const row=result.rows[0];
        return send(res,200,{option:{id:row.id,label:row.id==="standard"?"Standard":"Express",fee:Number(row.fee),eta:row.eta,enabled:Boolean(Number(row.enabled))}});
      }
    }

    if (path === "/api/wishlist" && method === "GET") {
      const result = await pool.query("SELECT product_id FROM wishlist WHERE user_id=$1 ORDER BY created_at DESC", [user.id]);
      return send(res, 200, { productIds: result.rows.map(row => row.product_id) });
    }
    if (path === "/api/wishlist" && (method === "POST" || method === "DELETE")) {
      const input = method === "POST" ? await body(req) : {};
      const id = Number(method === "POST" ? input.productId : url.searchParams.get("productId"));
      const product=await pool.query("SELECT id FROM products WHERE id=$1",[id]);
      if (!Number.isInteger(id)||!product.rows.length) return send(res, 400, { error: "Choose a valid product." });
      if (method === "POST") await pool.query("INSERT INTO wishlist(user_id,product_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [user.id,id]);
      else await pool.query("DELETE FROM wishlist WHERE user_id=$1 AND product_id=$2", [user.id,id]);
      return send(res, 200, { ok: true });
    }

    if (path === "/api/addresses" && method === "GET") {
      const result = await pool.query("SELECT id,label,full_name AS name,phone,address,pincode FROM addresses WHERE user_id=$1 ORDER BY created_at DESC", [user.id]);
      return send(res, 200, { addresses: result.rows });
    }
    if (path === "/api/addresses" && method === "POST") {
      const input = await body(req);
      if (!validAddress(input)) return send(res, 400, { error: "Check the name, 10-digit phone, address, and 6-digit pincode." });
      const label=String(input.label||"Home").trim().slice(0,40)||"Home",phone=String(input.phone).replace(/\D/g,""),addressText=String(input.address).trim().replace(/\s+/g," "),pincode=String(input.pincode).trim();
      const normalize=value=>String(value||"").trim().replace(/\s+/g," ").toLocaleLowerCase("en-IN");
      const saved=await inTransaction(async transaction=>{
        if(storageMode==="postgres")await transaction.query("SELECT id FROM users WHERE id=$1 FOR UPDATE",[user.id]);
        const existing=await transaction.query("SELECT id,address,pincode FROM addresses WHERE user_id=$1 ORDER BY created_at DESC",[user.id]);
        const duplicate=existing.rows.find(address=>normalize(address.address)===normalize(addressText)&&String(address.pincode).trim()===pincode);
        if(duplicate){
          const result=await transaction.query("UPDATE addresses SET full_name=$1,phone=$2,label=$3 WHERE id=$4 AND user_id=$5 RETURNING id,label,full_name AS name,phone,address,pincode",[user.full_name,phone,label,duplicate.id,user.id]);
          return {address:result.rows[0],alreadySaved:true};
        }
        const result=await transaction.query("INSERT INTO addresses(user_id,label,full_name,phone,address,pincode) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,label,full_name AS name,phone,address,pincode",[user.id,label,user.full_name,phone,addressText,pincode]);
        return {address:result.rows[0],alreadySaved:false};
      });
      return send(res,saved.alreadySaved?200:201,saved);
    }
    if (path.startsWith("/api/addresses/") && method === "DELETE") {
      const id = path.split("/").pop();
      await pool.query("DELETE FROM addresses WHERE id=$1 AND user_id=$2", [id,user.id]);
      return send(res, 200, { ok: true });
    }

    if (path === "/api/orders" && method === "GET") {
      const result = await pool.query("SELECT id,items,total,payment_method,status,delivery,created_at FROM orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100", [user.id]);
      const orders=result.rows.map(order=>({...order,items:decodeJson(order.items),delivery:decodeJson(order.delivery)}));
      const [reviewResult,ratingResult]=await Promise.all([
        pool.query("SELECT order_id,comment,created_at FROM order_reviews WHERE user_id=$1 ORDER BY created_at DESC",[user.id]),
        pool.query("SELECT order_id,product_id,rating FROM order_review_ratings WHERE user_id=$1 ORDER BY created_at",[user.id])
      ]);
      const ratingsByOrder=new Map();
      for(const rating of ratingResult.rows){const list=ratingsByOrder.get(rating.order_id)||[];list.push(rating);ratingsByOrder.set(rating.order_id,list);}
      const reviews=reviewResult.rows.map(review=>({...review,ratings:ratingsByOrder.get(review.order_id)||[]}));
      return send(res, 200, { orders,reviews });
    }
    if(path==="/api/admin/store-status"){
      if(!adminEmailConfigured()||!adminKeyConfigured())return send(res,503,{error:"Owner access is not configured. Set BUYFARM_ADMIN_EMAIL and a 32-byte BUYFARM_ADMIN_KEY."});
      if(!ownerEmailMatches(user)||!adminKeyMatches(req))return send(res,403,{error:"This account does not have owner access."});
      if(method==="GET"){
        const result=await pool.query("SELECT value FROM app_settings WHERE key='store-accepting-orders'");
        return send(res,200,{acceptingOrders:result.rows[0]?.value!=="0"});
      }
      if(method==="PATCH"){
        const input=await body(req);
        if(typeof input.acceptingOrders!=="boolean")return send(res,400,{error:"Choose whether the store is accepting new orders."});
        const value=input.acceptingOrders?"1":"0";
        await pool.query("INSERT INTO app_settings(key,value) VALUES('store-accepting-orders',$1) ON CONFLICT(key) DO UPDATE SET value=excluded.value",[value]);
        return send(res,200,{acceptingOrders:input.acceptingOrders});
      }
      return send(res,405,{error:"That store setting does not support this request."});
    }

    if (path === "/api/orders" && method === "POST") {
      const storeStatus=await pool.query("SELECT value FROM app_settings WHERE key='store-accepting-orders'");
      if(storeStatus.rows[0]?.value==="0")return send(res,423,{error:"BuyFarm is temporarily not accepting orders. Your cart is still saved. Please check back soon."});
      const input = await body(req);
      const payment = String(input.payment || "");
      const methods = new Set(["Cash on Delivery"]);
      if (!methods.has(payment)) return send(res, 400, { error: "Choose a payment method." });
      if (!validAddress(input.delivery)) return send(res, 400, { error: "Add valid delivery details before placing your order." });
      if (!Array.isArray(input.items) || !input.items.length || input.items.length > 50) return send(res, 400, { error: "Your cart is empty." });
      const quantities = new Map();
      for (const entry of input.items) {
        const id = Number(entry.id), quantity = Number(entry.quantity);
        if (!Number.isInteger(id)||id<1||!Number.isInteger(quantity) || quantity < 1 || quantity > 50) return send(res, 400, { error: "One or more cart items are invalid." });
        const combinedQuantity=(quantities.get(id)||0)+quantity;
        if(combinedQuantity>50)return send(res,400,{error:"You can order up to 50 units of each product."});
        quantities.set(id,combinedQuantity);
      }
      const priced=new Map();
      for(const id of quantities.keys()){
        const product=await pool.query("SELECT name,price,active FROM products WHERE id=$1",[id]);
        if(!product.rows[0]||!Number(product.rows[0].active))return send(res,400,{error:"A product in your cart is currently unavailable. Refresh the catalogue and try again."});
        priced.set(id,product.rows[0]);
      }
      const items = [...quantities].map(([id,quantity]) => ({ id,name:priced.get(id).name,price:Number(priced.get(id).price),quantity }));
      const subtotal = items.reduce((sum,item) => sum + item.price * item.quantity, 0);
      const speed=String(input.delivery.speed||"standard").toLowerCase();
      if(!["standard","express"].includes(speed))return send(res,400,{error:"Choose Standard or Express delivery."});
      const deliveryOption=await pool.query("SELECT fee,eta,enabled FROM delivery_options WHERE id=$1",[speed]);
      if(!deliveryOption.rows[0]||!Number(deliveryOption.rows[0].enabled))return send(res,400,{error:"That delivery option is currently unavailable. Choose the other option."});
      const deliveryFee=Number(deliveryOption.rows[0].fee)||0;
      const total = subtotal + deliveryFee;
      const delivery = { name:String(input.delivery.fullName || input.delivery.name).trim(),phone:String(input.delivery.phone).replace(/\D/g,""),address:String(input.delivery.address).trim(),pincode:String(input.delivery.pincode),speed:speed==="standard"?"Standard":"Express",deliveryFee,eta:String(deliveryOption.rows[0].eta||"") };
      const result = await pool.query("INSERT INTO orders(user_id,items,total,payment_method,status,delivery) VALUES($1,$2,$3,$4,'Placed',$5) RETURNING id,items,total,payment_method,status,delivery,created_at", [user.id,JSON.stringify(items),total,payment,JSON.stringify(delivery)]);
      await Promise.all([sendOrderNotification(result.rows[0],user),sendNewOrderSms(result.rows[0])]);
      return send(res, 201, { order: result.rows[0] });
    }
    return send(res, 404, { error: "That BuyFarm feature was not found." });
  } catch (error) {
    console.error("BuyFarm API error:", error);
    return send(res, error.status || 500, { error: error.status ? error.message : "BuyFarm could not complete that request. Check the database connection and try again." });
  }
}

module.exports = route;
module.exports.close = async () => { if(storageMode === "sqlite")sqlite.close();else if(pool)await pool.end(); };
