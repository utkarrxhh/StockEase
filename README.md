# StockEase — Inventory, Simplified

A multi-user inventory manager: products, categories, suppliers, stock movements, charts, CSV export.
Plain HTML + CSS + JavaScript (Chart.js for charts), with **Supabase** (PostgreSQL + Auth) as the backend. No build step.

* **Demo mode** – works with no sign-up; sample data lives only in your browser (local storage) and never touches the database.
* **Account mode** – register/login; every user sees only their own data (enforced by the database, not just the page).

## Project layout
```
index.html          page structure + sign-in screen
css/styles.css      all styling (light + dark themes)
js/config.js        YOUR Supabase URL + publishable key (the only file you edit)
js/database.js      talks to Supabase tables / the stock function, friendly error messages
js/auth.js          register, login, logout, password reset
js/app.js           the application (screens, charts, forms, CSV export)
supabase/schema.sql tables, indexes, security rules, stock function
tests/              automated tests
```
Architecture: `Browser (index.html + js/) --HTTPS--> Supabase Auth + PostgREST --> PostgreSQL (RLS)`.

## Database
`profiles`, `categories`, `suppliers`, `products`, `stock_movements`. UUID keys, foreign keys, indexes, non-negative stock/price checks,
SKU unique **per user** (case-insensitive). Products reference categories/suppliers with *composite* foreign keys `(id, user_id)`, so a row can never point at another user's record.
Row-Level Security limits every table to `user_id = auth.uid()`. Product `quantity` cannot be edited directly; it changes only through
`record_stock_movement()`, which locks the row, blocks negative stock, updates the quantity and writes the history in one transaction. `stock_movements` is read-only for users.

## 1. Run locally in VS Code
1. Install [VS Code](https://code.visualstudio.com/) and the **Live Server** extension.
2. Unzip the project, then *File → Open Folder* and choose `stockease`.
3. Right-click `index.html` → **Open with Live Server**. Demo mode works immediately.
(Opening the file by double-click also works for demo mode, but password-reset links need Live Server or a real URL.)

## 2. Create a free Supabase project
1. Sign up at [supabase.com](https://supabase.com) → **New project** → choose a name, a strong database password (save it somewhere private; this app never needs it) and a region.
2. Wait about two minutes until the project is ready.

## 3. Run the SQL migration
Dashboard → **SQL Editor → New query** → paste the whole of `supabase/schema.sql` → **Run**. It must say *Success*. Run it only once on a fresh project.

## 4. Connect the frontend
Dashboard → **Project Settings → API** (or *API Keys*). Copy the **Project URL** and the **publishable** key (older projects call it the `anon` key) into `js/config.js`.
**Never** paste a `secret` or `service_role` key anywhere in this project. The publishable key is designed to be public; the security rules in the database protect the data.

Then, in **Authentication → URL Configuration**, set *Site URL* to where the app runs (`http://127.0.0.1:5500` for Live Server, later your Vercel address) and add the same address under *Redirect URLs* so confirmation and reset emails return to the app.
(For quick testing you may turn off *Confirm email* in Authentication → Providers → Email.)

## 5. Test sign-in and data isolation
1. Reload the app, click **Create account**, register `a@example.com`, confirm the email, then sign in. Add a product, a category and a stock-in movement.
2. Sign out. Register a second account `b@example.com` and sign in: you should see **none** of A's data.
3. In B, add a product with the same SKU as A's. It must be accepted (SKUs are unique per user). Within one account, a duplicate SKU must be rejected.
4. Try a stock-out larger than the quantity: it must be refused.
5. Click **Forgot password?**, request a reset, open the email link and set a new password.
6. In demo mode (sign out → *Explore demo*), edit anything, then check Supabase **Table Editor**: no demo rows appear.

## 6. Automated tests (optional)
Needs [Node.js](https://nodejs.org). In a terminal: `cd tests`, `npm install`, `npm test`.
They cover the demo app, the cloud code paths with a **mock** Supabase client, and `schema.sql` on a local PostgreSQL engine (isolation, constraints, stock function).
They do **not** test a live Supabase project, real emails, or real browsers.

## 7. Upload to GitHub
1. Create an account at github.com, click **New repository**, name it `stockease` (leave it empty).
2. In VS Code open a terminal in the project folder and run:
```
git init
git add .
git commit -m "StockEase"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/stockease.git
git push -u origin main
```
`.gitignore` already excludes secrets and `node_modules`. Only the public URL and publishable key are in `config.js`.

## 8. Deploy on Vercel
1. Sign in at [vercel.com](https://vercel.com) with GitHub → **Add New → Project** → import `stockease`.
2. Framework preset: **Other**. Leave build command and output directory empty (it is a static site). Click **Deploy**.
3. Copy the resulting address (`https://….vercel.app`) into Supabase **Authentication → URL Configuration** (Site URL and Redirect URLs).
Because the site is static, the two public Supabase values are read from `js/config.js` (commit changes to it), not from Vercel environment variables.

## Known limitations
* Purchase orders, notifications, settings screen, product images and the command palette are not implemented.
* Opening stock on a new product is recorded as a stock-in movement named "Opening stock".
* Currency is shown in INR only; no exchange-rate conversion.
* Movement history loads the latest 500 records. Tables are not server-paginated.
* Live Supabase behaviour (email delivery, redirects, your project's settings) is not covered by the bundled tests; follow section 5 to verify it yourself.
