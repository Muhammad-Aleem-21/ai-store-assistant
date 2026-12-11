# AI Store Assistant

An admin app for running an online store with AI built in. Add products, track stock, and let AI write
descriptions and SEO titles, recommend products, flag low stock, and answer customer questions. You review,
edit and save everything the AI suggests.

**Stack:** Node.js + Express, MongoDB (Mongoose), JWT login, React (Vite). AI via **Groq** and **Google Gemini** free tiers.

## Quick start

You need Node.js 18+ (22 recommended) and a MongoDB database (local, or a free MongoDB Atlas cluster).

```bash
# 1. install everything
npm run install-all

# 2. configure the server
cp server/.env.example server/.env
#    then edit server/.env: MONGODB_URI, JWT_SECRET, GROQ_API_KEY, GEMINI_API_KEY

# 3. (optional) create an admin account + 12 sample products
npm run seed

# 4. run it: two terminals
npm run dev:server     # API on http://localhost:5000
npm run dev:client     # App on http://localhost:5173
```

Open http://localhost:5173.

- If you ran the seed, log in with the admin email and password from `server/.env` (defaults: `admin@store.com` / `ChangeMe123!`). Change that password.
- If you did not run the seed, the login page asks you to create the first admin account.

### Free API keys

| Service | Where to get a key | Env variable |
| --- | --- | --- |
| Groq | https://console.groq.com/keys | `GROQ_API_KEY` |
| Google Gemini | https://aistudio.google.com/apikey | `GEMINI_API_KEY` |

You can use just one. Free-tier model names and limits change over time: if you get a "model not found" error, set
`GROQ_MODEL` or `GEMINI_MODEL` in `server/.env` to a model that is currently listed as free.

### One-server production run

```bash
npm run build     # builds the React app into client/dist
npm start         # the API also serves the built app on http://localhost:5000
```

Set `TRUST_PROXY=1` if you host it behind a proxy, so rate limits see each visitor's real IP.

## How it covers the task

| # | Requirement | Where |
| --- | --- | --- |
| 1 | AI-powered store management assistant | Whole app |
| 2 | Add products, prices, categories, stock | Products page; `server/routes/products.js` |
| 3 | AI analyzes product and store data | Prompts get real product/stats data: `server/services/prompts.js`, `stats.js` |
| 4 | Descriptions + SEO titles | AI Studio > Description & SEO (title ≤60, meta ≤155, keywords) |
| 5 | Recommendations from customer preferences | AI Studio > Recommendations (only picks real, in-stock products) |
| 6 | Low-stock analysis + inventory actions | AI Studio > Low-stock actions (days of stock left, urgency, reorder qty) |
| 7 | Answers to customer product questions | AI Studio > Customer Q&A (answers only from product data, flags low confidence) |
| 8 | Manage, edit, save AI suggestions | Every result is editable; Save, Apply to product, Delete; Suggestions page lists them all |
| 9 | MongoDB storage + authentication | Users, Products, AiResults collections; JWT login, bcrypt passwords |
| 10 | Admin dashboard | Stats, category breakdown, low-stock list, top sellers, AI activity, AI insights |

### How the AI is used

- **Two providers, automatic fallback.** Quick writing jobs (descriptions, Q&A) go to Groq first; bigger analysis jobs
  (recommendations, inventory, insights) go to Gemini first. If one fails or hits its free-tier rate limit, the other is tried.
- **Numbers come from the database, not the AI.** Stock levels, days-left and product names are filled in by the server.
  Recommended product IDs are checked against real products, so the AI cannot invent a product.
- **Draft, then you decide.** Each generation is saved as a *draft*. *Save* keeps it, *Apply to product* writes the
  description/SEO fields (or Q&A) onto the product. Nothing changes a product until you click Apply.
- **Customer text is treated as data.** Questions and preferences are fenced off in the prompt, and the AI is told to
  answer only from your product data.

## API overview

All routes except `/api/health` and `/api/auth/*` need `Authorization: Bearer <token>`.

```
POST /api/auth/login            POST /api/auth/register   (first account only)
GET  /api/auth/me               POST /api/auth/users      (admin: add staff)

GET/POST        /api/products            GET /api/products/categories
GET/PUT/DELETE  /api/products/:id        PATCH /api/products/:id/stock

POST /api/ai/description | recommendations | inventory | faq | insights
GET  /api/ai/status

GET  /api/ai-results            GET/PUT/DELETE /api/ai-results/:id
POST /api/ai-results/:id/apply

GET  /api/dashboard
```

## Tests

```bash
npm test
```

Covers the AI layer (provider routing, fallback, bad JSON, missing keys), output cleaning, and API auth guards.
These run without a database or API keys.

## Notes

- Prices show in USD by default. Set `VITE_CURRENCY=PKR` (or another code) in `client/.env` and rebuild to change that.
- The AI Studio product picker lists up to 100 products (sorted by name).
- "Units sold, last 30 days" is entered by hand on each product. It powers the days-of-stock-left and
  estimated-revenue numbers. This app does not take orders, so it cannot count sales itself.
