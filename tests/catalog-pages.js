"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const publicRoot = path.join(root, "public");
const pages = fs.readdirSync(publicRoot).filter(name => name.endsWith(".html"));
for (const page of pages) {
  const source = fs.readFileSync(path.join(publicRoot, page), "utf8");
  for (const match of source.matchAll(/\b(?:href|src)="([^"#]+)"/g)) {
    const url = match[1];
    if (/^(?:[a-z]+:|\/\/)/i.test(url)) continue;
    const relative = url.split(/[?#]/)[0];
    if (!relative) continue;
    const target = path.resolve(publicRoot, relative.replace(/^\//, ""));
    assert.ok(fs.existsSync(target), `${page} links to missing ${url}`);
  }
  for (const nav of source.matchAll(/<nav\b[^>]*class="[^"]*\bmain-nav\b[^"]*"[^>]*>([\s\S]*?)<\/nav>/g)) {
    assert.match(nav[1], /href="orders\.html(?:\?[^\"]*)?"/, `${page} must link to My orders`);
  }
}
for (const [page, category] of [["productsvegpickles.html", "Veg Pickles"], ["productsnonvegpickles.html", "Non-Veg Pickles"], ["productssnacks.html", "Snacks"]]) {
  const source = fs.readFileSync(path.join(publicRoot, page), "utf8");
  assert.ok(source.includes(`data-category="${category}"`), `${page} must show its category`);
}
const cart = fs.readFileSync(path.join(publicRoot, "cart.html"), "utf8");
assert.match(cart, /id="cartPlaceOrder"/);
assert.doesNotMatch(cart, /cartProceedButton|delivery.speed|name="(?:speed|deliverySpeed)"/i);
assert.doesNotMatch(fs.readFileSync(path.join(publicRoot, "admin.html"), "utf8"), /data-owner-tab="delivery"/);

const database = path.join(os.tmpdir(), `buyfarm-catalog-${require("node:crypto").randomUUID()}.sqlite`);
try {
  const check = spawnSync(process.execPath, ["-e", `
    const {DatabaseSync}=require('node:sqlite');
    const db=new DatabaseSync(process.env.BUYFARM_DB_PATH);
    db.exec("CREATE TABLE products(id INTEGER PRIMARY KEY,name TEXT NOT NULL,category TEXT NOT NULL,unit TEXT NOT NULL,color TEXT NOT NULL,image TEXT,price INTEGER NOT NULL,featured INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1)");
    const insert=db.prepare("INSERT INTO products(id,name,category,unit,color,image,price) VALUES(?,?,?,?,?,?,?)");
    insert.run(3,'Red Apples','Fruits','1 kg','#c84d43',null,90);
    insert.run(21,'Homemade Mango Pickle','Vegetables','500 g','#78a66c','https://example.com/mango.png',250);
    db.close();
    const handler=require('./api/handler');
    const req={method:'GET',url:'/api/products',headers:{},async *[Symbol.asyncIterator](){}};
    const res={statusCode:200,setHeader(){},end(body){this.body=body}};
    handler(req,res).then(async()=>{const check=new DatabaseSync(process.env.BUYFARM_DB_PATH);const records=check.prepare('SELECT id,name,category,image,price,active FROM products ORDER BY id').all();check.close();process.stdout.write(JSON.stringify({status:res.statusCode,records,...JSON.parse(res.body)}));await handler.close()}).catch(error=>{console.error(error);process.exitCode=1});
  `], { cwd: root, encoding: "utf8", env: { ...process.env, DATABASE_URL: "", VERCEL: "", BUYFARM_DB_PATH: database } });
  assert.equal(check.status, 0, check.stderr);
  const migrated = JSON.parse(check.stdout);
  assert.equal(migrated.status, 200);
  assert.equal(migrated.products.length, 0, "old-category products are hidden until reviewed by the owner");
  const custom = migrated.records.find(product => product.id === 21);
  assert.equal(custom.name, "Homemade Mango Pickle");
  assert.equal(custom.category, "Veg Pickles");
  assert.equal(custom.image, "https://example.com/mango.png", "custom cover is preserved");
  assert.equal(custom.price, 250);
  assert.equal(custom.active, 0);
} finally {
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(database + suffix, { force: true });
}
console.log(`Page links and navigation checked across ${pages.length} HTML pages. Existing catalogue migration passed.`);
