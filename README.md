# BuyFarm

BuyFarm is a responsive farm-produce shop with customer accounts, saved addresses, wishlists, order history, and a local cart.

## Project layout

```text
public/              Storefront pages, CSS, browser JavaScript, and images
api/                 Vercel serverless API entry point and request handlers
db/                  PostgreSQL schema and migrations
tests/               API smoke checks
server.js            Local Node.js development server
package.json         Runtime dependencies and commands
vercel.json          Vercel static output configuration
.data/               Local SQLite database and uploaded product covers (ignored by Git)
```

## Pages

- `public/index.html`: storefront and featured products
- `public/products.html` and the three `public/products*.html` pages: search, categories, and product cards
- `public/login.html` and `public/register.html`: server-backed customer accounts
- `public/account.html`: customer profile and saved delivery addresses
- `public/wishlist.html`: saved products
- `public/cart.html` and `public/payend.html`: full-page cart checkout and order confirmation (`buyonline.html` and `payment.html` redirect to the cart for old links)
- `public/orders.html`: account order history
- `public/admin.html`: separate owner dashboard for orders, products, reviews, store availability, and printable bills
- `public/contactus.html`: saves support messages with a reference number

## Account and data storage

Customer accounts, password hashes, Google identity links, sessions, saved addresses, wishlists, orders, contact messages, products, and reviews are stored in local SQLite during development or PostgreSQL when `DATABASE_URL` is set. Passwords are hashed with Node's `scrypt`; the plain password is never stored in the browser or database. A random session token is stored in an `HttpOnly`, `SameSite=Lax` cookie, while only its hash is stored in the database. The cart remains on the current device in local storage, and adding a product now saves the cart then asks the customer to sign in.

The owner can add products from the dashboard with a required JPEG, PNG, or WebP cover image (maximum 2.5 MB), edit price/trending/availability, or permanently delete a product. Deletion removes the product from the catalogue and customer wishlists; historical order reviews keep their product-name snapshots in the owner dashboard. Signed-in customers can review an order after it is marked Delivered. They submit once per order, rate each item separately, and can add one optional comment for the whole order. The review form disappears after submission and cannot be edited. Ratings appear on product cards, and each order review appears once in the owner's Reviews tab.

Checkout proceeds from the cart into a full-page basket and address chooser. Customers can choose a saved address or enter a new one; saving is optional, duplicate addresses are reused, and saved addresses use the signed-in customer's account name.

Development uploads are saved in `.data/product-images` and served by `server.js`. Add `.data/` to your local backups, but do not commit it to Git. For Vercel, connect a **public Vercel Blob store** to the project; product image uploads are stored there and served from their public URLs. The API rejects uploads until Blob is connected, so production images do not disappear with Vercel's temporary filesystem.

The catalogue uses Veg Pickles, Non-Veg Pickles, and Snacks. Add products with cover images from the owner dashboard. Original sample products are hidden during migration and can be managed from the dashboard. Existing uploaded products and order records are retained.

Orders accept cash on delivery with free delivery. Customers choose an address from the cart and place the order there. The server checks current product prices when saving the order. The order appears in the customer's history and owner dashboard.

## Receiving and managing orders

Every order is stored in PostgreSQL in production (or local SQLite during development) with its customer, product snapshot, total, payment choice, delivery details, and status. Customers can only read their own order history. The owner dashboard at `/admin.html` can read all orders, update status, print a bill with the customer's name/contact/address/items, and edit products and trending selections. Customer order history polls for status changes every 20 seconds while open.

Owner access requires both a signed-in account whose email matches `BUYFARM_ADMIN_EMAIL` and a private `BUYFARM_ADMIN_KEY` of at least 32 random bytes. The key is entered in the dashboard and stays in the current browser tab's session storage. This second check is needed because BuyFarm account registration does not verify email ownership. Generate a key with `node -p "require('node:crypto').randomBytes(32).toString('base64url')"`. Keep it out of source control and never put it in frontend code.

Order and review email alerts use Resend. Configure `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `BUYFARM_ADMIN_EMAIL` on the server. Resend requires a permitted sender; for production, use an address on a domain verified with Resend. Each new order email includes the customer name/email, items, amount, and payment choice; delivery address and phone remain in the protected dashboard. A delivered-order review sends one owner email with the shared comment and each item's rating. Reviews remain in the dashboard if Resend is unavailable. The dashboard shows whether owner email alerts are configured.

Optional SMS alerts use Twilio. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, and the owner's `BUYFARM_ADMIN_PHONE`. The customer gets an SMS when the owner changes order status; the owner gets an SMS for new orders and status changes. Twilio trial accounts may only message verified recipients. Without these credentials, orders still appear in the dashboard and customer order progress still updates there; the site does not claim that a text was sent.

Google sign-in is optional and the button appears only when all three server settings are present: `BUYFARM_GOOGLE_CLIENT_ID`, `BUYFARM_GOOGLE_CLIENT_SECRET`, and `BUYFARM_GOOGLE_REDIRECT_URI`. The server uses an authorization-code flow with state, nonce, PKCE, and server-side Google ID-token signature/claim checks; no Google access or ID token is stored. Register the exact callback URI in the Google Cloud OAuth web client (for Vercel, use `https://buyfarm.vercel.app/api/handler?__path=%2Fapi%2Fauth%2Fgoogle%2Fcallback`). The redirect URI must match exactly.

The “Use my current location” action asks the browser for permission. If `GOOGLE_MAPS_API_KEY` is configured, the server sends the coordinates to Google's reverse-geocoding service and fills the address and postal code; otherwise the customer can enter the address manually. Keep this key server-side and restrict it to the Geocoding API.

## Run locally

1. Install Node.js 22.13 or newer. Copy `.env.example` to `.env`, set the owner email, and generate a private `BUYFARM_ADMIN_KEY` using the command in that file.
2. For a quick local run, leave `DATABASE_URL` commented out. BuyFarm creates `.data/buyfarm.sqlite` and keeps account data across server restarts. To use PostgreSQL locally, set `DATABASE_URL` to its connection string and set `DATABASE_SSL=true` if your database requires verified TLS.
3. Install dependencies and start the site:

```text
pnpm install
pnpm start
```

Open `http://localhost:4173`. The API creates its tables on first use. `db/init.sql` is provided for PostgreSQL schema review or pre-creation.

## Deployment plan

For Vercel, connect PostgreSQL and a **public Blob store** to the project before deploying. Vercel provides the server credentials for the connected Blob store. `vercel.json` publishes the `public/` directory while `api/` contains the serverless API. Vercel's serverless filesystem is temporary, so local `.data/buyfarm.sqlite` and local product uploads are for development only. Also set `BUYFARM_ADMIN_EMAIL` and `BUYFARM_ADMIN_KEY`. Configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` if order/review email alerts are required; otherwise they remain visible in the owner dashboard. Add `TWILIO_*` / `BUYFARM_ADMIN_PHONE`, `GOOGLE_MAPS_API_KEY`, and `BUYFARM_GOOGLE_*` only if you enable those integrations. Keep secrets in Vercel's server-side Environment Variables and out of Git and browser JavaScript. Vercel redeploys after environment variable changes. `api/[...path].js` routes the customer and owner APIs; `db/init.sql` describes the PostgreSQL tables. Docker is optional for local or self-hosted runs and is not required for Vercel.

## Checks

Run the API smoke checks with `pnpm test`. They exercise registration, password hashing, login, sessions across a process restart, wishlist and address storage, product and cover image creation/deletion, ratings and review alerts, orders and owner email alerts, and support messages using a temporary SQLite database.
