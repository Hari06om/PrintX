# PrintX

Campus printing, without the waiting-room confusion.

PrintX is a full-stack web app. Students upload a file, see the price, get a token and follow the queue from their phone. Shopkeepers print from one live queue and hand each printout over against a QR code or token.

**Stack:** React 19 · Vite 8 · Tailwind CSS 4 · Express 5 · MongoDB (Mongoose 9) · Socket.io · Cloudinary

**Live site:** add the Render address after deploying (the first load can take a minute)
**Demo video:** add the link

|                                             Shops                                             |                                       Queue                                        |
| :-------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------: |
| ![Shop list with prices, waiting orders and which shops are open](docs/screenshots/shops.png) | ![Shopkeeper's queue with one order open for printing](docs/screenshots/queue.png) |

|                                            New order                                             |                                        Waiting                                        |                                       Ready                                        |                                         Collect                                          |                                Receipt                                 |
| :----------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------: | :--------------------------------------------------------------------: |
| ![New order form with a PDF, two copies and the estimated price](docs/screenshots/new-order.png) | ![Waiting order showing its token and place in the queue](docs/screenshots/order.png) | ![Ready order with the QR code to show at the counter](docs/screenshots/ready.png) | ![Shopkeeper confirming payment and handover after a scan](docs/screenshots/collect.png) | ![Receipt of a collected and paid order](docs/screenshots/receipt.png) |

## Contents

**Start here**

- [1. Overview](#1-overview)
- [2. Getting started](#2-getting-started)
- [3. Technology choices](#3-technology-choices)
- [4. Architecture](#4-architecture)
- [5. Folder structure](#5-folder-structure)
- [6. Complete workflow](#6-complete-workflow)

**How it is built**

- [7. Frontend](#7-frontend)
- [8. Backend](#8-backend)
- [9. Database](#9-database)
- [10. Accounts and access](#10-accounts-and-access)
- [11. REST API](#11-rest-api)

**Core features**

- [12. Placing an order](#12-placing-an-order)
- [13. Order lifecycle](#13-order-lifecycle)
- [14. Live updates](#14-live-updates)
- [15. Files and storage](#15-files-and-storage)
- [16. Collection and receipts](#16-collection-and-receipts)

**Quality and operations**

- [17. Validation and error handling](#17-validation-and-error-handling)
- [18. Security and privacy](#18-security-and-privacy)
- [19. Performance and scalability](#19-performance-and-scalability)
- [20. Testing, deployment and limitations](#20-testing-deployment-and-limitations)

New to the project? Read sections 1, 2, 4 and 6. Preparing for a technical discussion? Sections 12 to 19 hold the interesting problems.

---

## 1. Overview

**What it is.** Students usually stand in line without knowing how long it is, files arrive through chat apps and USB drives, and prices are worked out by hand. PrintX replaces that with one shared record per order that both sides see.

**Why it matters.** The student walks to the shop once, when the printout is ready. The shopkeeper gets the file, options, price and customer name in one place.

**How it works.** Every account has one of three roles, and each role gets its own screens:

| Role       | Can do                                                                                                                                                                                | How the account is made                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Student    | See shops, upload and order, follow the queue, preview and download their own file while the order is active, cancel before printing, show the QR code, open receipts                 | Public sign-up                                                                           |
| Shopkeeper | Work through the queue, open files, change statuses, reject with a reason, hand over, change shop settings                                                                            | By registering a shop that the admin approves, or by the admin with a temporary password |
| Admin      | Add, edit and close shops; add, move and remove shopkeepers; reset their passwords; block accounts; see orders, payments and totals, but never files or their names; see visit totals | By the seed script; there is no screen for this                                          |

**Features in the code**

- **Ordering:** PDF, JPG and PNG up to 10 MB, page counting, 1 to 50 copies, colour, double-sided, exact price
- **Queue:** tokens, place in the queue, estimated wait, waiting limits, live updates
- **Handover:** QR code with a token fallback, "payment received" record, receipt on screen and as PDF
- **Shop tools:** open/closed switch, rates, limits, order search by token, name and date
- **Public site:** home, privacy and terms pages, 404 page, cookie choices, link preview image, sitemap, `robots.txt`, dark mode

**Technologies.** The whole stack; see [section 3](#3-technology-choices).

**In practice.** Asha uploads lecture notes in the library, sees "You are 3rd in the queue", keeps studying, and leaves only when her phone says the token is ready.

## 2. Getting started

**What it is.** Two ways to run the project: a demo that needs no accounts, and a full setup with your own services.

**Why it matters.** A reviewer can try the real app quickly, while a developer can use the same services as production.

### Demo

You need only Node.js 22.9 or later.

```bash
npm install
npm run demo     # the first run downloads MongoDB
```

Open http://localhost:5173. Every demo account uses the password `printx-demo`:

| Role       | Email                                                        |
| ---------- | ------------------------------------------------------------ |
| Student    | `student@printx.test`, `student2@printx.test`                |
| Shopkeeper | `shop@printx.test` (Block 34), `shop2@printx.test` (Library) |
| Admin      | `admin@printx.test`                                          |

To see live updates, open a student in one browser and a shopkeeper in a private window.

**How it works.** `backend/src/scripts/demo.js` starts a real but temporary MongoDB replica set with `mongodb-memory-server`, creates a random session secret, stores files locally and runs the seed. The database is lost when it stops.

### With your own accounts

You need a [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (the free one works) and a [Cloudinary](https://cloudinary.com) account.

```bash
npm install
cp backend/.env.example backend/.env     # Windows: copy backend\.env.example backend\.env
# fill in backend/.env, then:
npm run seed                             # demo shops and accounts, safe to run again
npm run dev                              # open http://localhost:5173
```

In Cloudinary, turn on **Settings → Security → Allow delivery of PDF and ZIP files**. Free accounts block PDFs until you do.

### Commands

| Command                   | What it does                                                                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`             | API on port 4000 and the app on port 5173, using `backend/.env`                                                                                |
| `npm run demo`            | The same, with a temporary database and local files                                                                                            |
| `npm run build`           | Builds the app into `frontend/dist`                                                                                                            |
| `npm start`               | Serves the API and the built app from one address                                                                                              |
| `npm test`                | All backend and frontend tests                                                                                                                 |
| `npm run lint`            | ESLint and Prettier. `npm run format` fixes formatting                                                                                         |
| `npm run seed`            | Creates demo shops and accounts                                                                                                                |
| `npm run cleanup`         | Closes forgotten orders if `ORDER_EXPIRY_DAYS` is set, and retries failed file deletions. The server also does this at start and every 6 hours |
| `npm run cleanup:preview` | Counts what the cleanup would close and delete. Changes nothing                                                                                |

Run one side alone with `npm run dev -w backend` or `npm run dev -w frontend`. `npm start -w backend` runs the API without the app.

### Environment variables

Each side has its own file. Git ignores both `.env` files.

**`backend/.env`** (required, copied from `backend/.env.example`). The server checks these at start and names any that need attention:

| Name                                     | Meaning                                                                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                               | `production` on the host. Makes the session cookie HTTPS-only                                                                |
| `PORT`                                   | API port, 4000 by default. Leave it out on Render                                                                            |
| `APP_ORIGIN`                             | Address of the frontend without a final slash. CORS allows only this one. If it is wrong, every form fails with `BAD_ORIGIN` |
| `MONGODB_URI`                            | Connection string, with `/printx` as the database                                                                            |
| `JWT_SECRET`                             | At least 32 characters: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`                           |
| `CLOUDINARY_URL`                         | From the Cloudinary dashboard                                                                                                |
| `TURNSTILE_SECRET_KEY`                   | Optional. Secret key of the bot check on sign-up, see [Bot check](#bot-check). Empty means off                               |
| `STORAGE_DRIVER`                         | Optional. `local` keeps files on disk. Refused in production                                                                 |
| `ORDER_EXPIRY_DAYS`                      | Optional, 1 to 365. Closes orders nobody touched for this many days and deletes their files. Empty means never               |
| `CLAMAV_HOST`, `CLAMAV_PORT`             | Optional. A ClamAV server that scans uploads, port 3310 by default. Once set, uploads are refused while it cannot be reached |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Optional. Keys for online payment, see [Online payment](#online-payment). Empty means payment at the counter only            |
| `RAZORPAY_WEBHOOK_SECRET`                | A secret you choose, at least 16 characters. Required in production when the keys are set                                    |
| `SEED_…_PASSWORD`                        | Student, shopkeeper and admin demo passwords, used only by the seed                                                          |

**`frontend/.env`** (optional, see `frontend/.env.example`). Everything here ends up in the browser, so it must never hold a secret:

| Name                      | Meaning                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `VITE_API_URL`            | Backend address without `/api`. Empty means `http://localhost:4000` in development and the same address in a build |
| `VITE_SITE_URL`           | Full site address for link previews and the sitemap. On Render, leave it empty: the build uses `APP_ORIGIN`        |
| `VITE_TURNSTILE_SITE_KEY` | Site key of the bot check on sign-up. Set it together with `TURNSTILE_SECRET_KEY`                                  |
| `VITE_CONTACT_EMAIL`      | Shown on the privacy and terms pages. Empty means "ask at a shop counter"                                          |

### Bot check

Sign-up can use [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/). It is off until both keys are set:

1. In Cloudflare, create a Turnstile widget for the domain of the site.
2. Set `TURNSTILE_SECRET_KEY` for the backend and `VITE_TURNSTILE_SITE_KEY` for the frontend build.
3. Build again and restart. The site key is part of the build.

Always set or remove both, because sign-up does not work with only one. With only the secret, the server refuses every sign-up. With only the site key, the server's content security policy blocks the widget, so the form cannot be sent, while the API itself checks nothing. Never use the test keys in production: they let everyone pass. To try it on your computer, use Cloudflare's test keys from the two `.env.example` files. [Section 18](#18-security-and-privacy) explains how it works.

### Online payment

Students can pay with [Razorpay](https://razorpay.com/docs/payments/). It is off until the keys are set, and paying at the counter always works.

1. In the Razorpay dashboard, switch to **Test Mode** and create an API key under _Account & Settings → API Keys_.
2. Put the key ID and secret into `backend/.env` as `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Never put the secret into `frontend/.env`.
3. Choose a long random `RAZORPAY_WEBHOOK_SECRET`.
4. Under _Webhooks_, add `<APP_ORIGIN of the backend>/api/payments/webhook` with that same secret and these events: `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, `refund.failed`. Razorpay needs a public HTTPS address, so on your own computer use a tunnel or go without: PrintX then asks Razorpay itself.
5. Restart the backend. No new frontend build is needed.

For real money, create live keys and a second webhook in Live Mode. All payments go to the one Razorpay account that owns the keys. Passing each shop its share is done outside PrintX.

**Technologies.** npm workspaces, concurrently, mongodb-memory-server, Node's own `--env-file-if-exists`.

**In practice.** A new contributor can run the demo first, then move to `npm run dev` when their work needs Atlas or Cloudinary.

## 3. Technology choices

**What it is.** The main libraries, and the job each one does here.

**Why it matters.** Each dependency should earn its place. The reasons below describe how the code uses it.

### Frontend

| Technology                   | Job in PrintX               | Why it fits                                                              |
| ---------------------------- | --------------------------- | ------------------------------------------------------------------------ |
| React 19                     | User interface              | Components shared by three roles                                         |
| Vite 8                       | Dev server and build        | Splits code by page and gives assets hashed names                        |
| React Router 7               | Pages and role guards       | Nested routes put one guard around many pages                            |
| TanStack Query 5             | Server data and caching     | Most state belongs to the server, so caching and refetching are the need |
| React Hook Form              | Forms                       | Small rule objects, and server errors under the right field              |
| Tailwind CSS 4               | Styling                     | Design values live in one theme in `styles/index.css`                    |
| socket.io-client             | Live updates                | Reconnects by itself                                                     |
| pdf-lib                      | Page count for the estimate | Runs in the browser; the backend uses the same library                   |
| qrcode.react, @zxing/browser | Draw and scan QR codes      | Both run in the browser, so no QR image is stored                        |
| sonner, lucide-react         | Notifications and icons     | Small, single-purpose                                                    |

### Backend

| Technology                       | Job in PrintX                | Why it fits                                                                               |
| -------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------- |
| Express 5                        | HTTP API                     | Errors from `async` handlers reach the error handler without wrappers                     |
| MongoDB with Mongoose 9          | Data                         | An order is one document with its options, history and price; transactions guard counters |
| Zod 4                            | Input and environment checks | One schema both checks input and drops unknown fields                                     |
| jsonwebtoken, bcryptjs           | Sessions and password hashes | The cookie only names the account; bcrypt is slow on purpose                              |
| multer                           | File upload                  | Enforces the size limit while reading                                                     |
| pdf-lib                          | Page count and receipt PDF   | One library reads and writes PDFs                                                         |
| Cloudinary                       | File storage                 | Private files with links that expire                                                      |
| Socket.io                        | Live events                  | Rooms send an order event only to the people it concerns                                  |
| helmet, cors, express-rate-limit | Protection                   | Standard headers, one allowed origin, limits per endpoint                                 |

**How it works together.** Both sides are plain JavaScript modules in one npm workspace. They share no code and meet only through HTTP and Socket.io.

**In practice.** One `npm install` sets up everything, yet the two sides can be hosted separately.

## 4. Architecture

**What it is.** A React single-page app and a layered Express API, with MongoDB as the source of truth.

**Why it matters.** With clear layers, a rule such as "a shop never passes its limit" lives in one place, however many screens use it.

```mermaid
flowchart LR
  subgraph Browser
    UI["React pages"] --> Hooks["Hooks and TanStack Query"]
    Hooks --> Client["services/api.js"]
    Live["useLiveQueue"] -. "refetch" .-> Hooks
  end
  subgraph Server["Node.js server"]
    Routes --> Middleware --> Controllers --> Services --> Models
    Sockets["Socket.io"]
    Services -. "something changed" .-> Sockets
  end
  Client -- "REST, JSON, cookie" --> Routes
  Sockets -. "events" .-> Live
  Models --> DB[("MongoDB")]
  Services --> Files["Cloudinary"]
  Middleware -. "optional bot check" .-> CF["Cloudflare Turnstile"]
```

A second drawing is in [docs/architecture.svg](docs/architecture.svg).

**How it works**

| Layer      | Responsibility                                    | Must not                     |
| ---------- | ------------------------------------------------- | ---------------------------- |
| Route      | URL, and which middleware runs in which order     | Contain logic                |
| Middleware | Session, role, limits, upload, validation         | Know the rules for orders    |
| Controller | Turn a request into a service call and a response | Decide anything about orders |
| Service    | Business rules and transactions                   | See `req` or `res`           |
| Model      | Shape of the data and its indexes                 | Call other layers            |

One small exception: `storage.local.js`, the development file store, also answers its own download requests.

**How the parts communicate**

| From → to          | Channel               | Carries                                              |
| ------------------ | --------------------- | ---------------------------------------------------- |
| Browser → API      | HTTPS, JSON           | All reads and changes; the session cookie goes along |
| Browser → API      | Multipart upload      | The file and print options, with progress            |
| API → browser      | Socket.io             | Small hints that something changed                   |
| API → MongoDB      | Mongoose              | Queries and transactions                             |
| API → Cloudinary   | Cloudinary SDK, HTTPS | Upload, read, delete                                 |
| Shop browser → API | HTTPS, session cookie | The file itself, streamed by the API                 |

**Development and production.** In development the two sides run on ports 5173 and 4000, and CORS allows only `APP_ORIGIN`. In production, `npm start` serves the built app and the API from one address, so the login cookie stays first-party. Shortened from `app.js`:

```js
app.use('/api', createApi());
if (frontendDir) {
  app.use('/assets', express.static(path.join(frontendDir, 'assets'), ASSET_CACHE));
  app.use(express.static(frontendDir));
  app.get('/{*path}', (req, res) =>
    res.status(isPage(req.path) ? 200 : 404).sendFile(path.join(frontendDir, 'index.html')),
  );
}
```

**Technologies.** React, Express, Mongoose, Socket.io.

**In practice.** When a shopkeeper presses "Mark ready", the change goes down the layers once, and every connected screen that shows the order updates.

## 5. Folder structure

**What it is.** One repository with two workspaces.

**Why it matters.** Folders are named after what they do, so you can guess where something lives.

```text
PrintX/
├── package.json               commands for both sides
├── eslint.config.js, .prettierrc
├── docs/                      API reference, architecture, blueprint, screenshots, AI notes
├── frontend/
│   ├── index.html             page shell and link preview tags
│   ├── vite.config.js
│   ├── site.plugin.js         writes robots.txt and sitemap.xml, preloads fonts
│   ├── public/                icons and the link preview image
│   └── src/
│       ├── main.jsx           starts the app and sets up its providers
│       ├── router.jsx         every page and who may open it
│       ├── pages/             public, auth, student, shop, admin
│       ├── components/        ui, layout, site, orders, shop, admin
│       ├── hooks/             server data and browser helpers
│       ├── context/           logged-in user and live connection
│       ├── services/api.js    requests to the backend
│       ├── config/api.js      the backend address
│       ├── utils/             formatting, form rules, consent, theme
│       ├── assets/            images
│       └── styles/index.css   Tailwind theme
└── backend/
    ├── src/
    │   ├── index.js           starts the server and stops it cleanly
    │   ├── app.js             builds the Express app
    │   ├── socket.js          live events
    │   ├── validators.js      request schemas (Zod)
    │   ├── config/            env, db, cors, list of pages
    │   ├── routes/            URLs and who may use them
    │   ├── middleware/        session, limits, upload, bot checks, https, errors
    │   ├── controllers/       request in, response out
    │   ├── services/          business rules
    │   ├── models/            User, Shop, Order, PageVisit
    │   ├── scripts/           seed, demo, cleanup
    │   └── utils/             AppError, text, audit log, tasks in turn
    └── tests/
```

**How it works.** Some jobs belong to exactly one file. This keeps changes small:

| Job                               | Only file                                    |
| --------------------------------- | -------------------------------------------- |
| Send HTTP requests to the backend | `frontend/src/services/api.js`               |
| Know the backend address          | `frontend/src/config/api.js`                 |
| Change an order's status          | `backend/src/services/transition.service.js` |
| Talk to Cloudinary                | `backend/src/services/storage.service.js`    |
| Turn errors into responses        | `backend/src/middleware/errors.js`           |

**Technologies.** npm workspaces, ESLint, Prettier.

**In practice.** Moving from Cloudinary to another store means changing one service file, not every place that handles a file.

## 6. Complete workflow

**What it is.** One order from upload to handover.

**Why it matters.** It shows how all the parts meet, and it is the journey the main API test follows.

```mermaid
sequenceDiagram
  actor S as Student
  participant W as React app
  participant A as API
  participant D as MongoDB
  participant C as Cloudinary
  actor K as Shopkeeper
  S->>W: Choose shop, file and options
  W->>W: Count pages, show estimate
  W->>A: POST /api/orders
  A->>A: Check session, limits, input and file
  A->>C: Store private file
  A->>D: Transaction: place, token, order
  A-->>K: Live event, queue refreshes
  A-->>W: Order with token and final price
  K->>A: Open file, start printing
  K->>A: Mark ready
  A-->>S: Live event, QR code appears
  S->>K: Show QR code and pay
  K->>A: Scan, then confirm handover
  A->>D: Status collected
  A->>C: Delete file
  A-->>S: Order shows as collected
```

**How it works, step by step**

1. **Sign up or log in.** The server sets a session cookie, and the app opens the home screen of the role.
2. **Choose a shop.** Shops that accept orders come first, then those with the shortest queue.
3. **Upload.** The browser checks type and size and counts pages for an estimate.
4. **Place the order.** The server checks everything again, stores the file, and reserves a place and token.
5. **Follow.** The order page shows the place in the queue and the estimated wait.
6. **Print.** The shopkeeper previews or downloads the file and presses "Start printing", then "Mark ready".
7. **Collect.** The student shows the QR code. The shopkeeper compares the details, ticks payment and confirms.
8. **Finish.** The file is deleted. The order and its receipt stay in the student's history.

**Other endings.** A student can cancel before printing starts. A shop can reject with a reason the student sees, or close an order that nobody collected.

**Technologies.** Almost everything in section 3 takes part.

**In practice.** If the student's phone is dead, the shopkeeper types the token instead of scanning. The rest is the same.

## 7. Frontend

**What it is.** A single-page React app with public pages and one set of screens per role.

**Why it matters.** Students may be on phones and shopkeepers at a computer, so the same app has to suit both and show current data on each.

**How it works**

_Start-up._ `main.jsx` applies the saved theme and wraps the app in its providers: TanStack Query, then the logged-in user, then the router.

_Routing._ Role checks are routes themselves, so one guard covers a group of pages. The backend checks again; these guards are only for convenience. Shortened from `router.jsx`:

```jsx
const only = (roles, children) => ({ element: <ProtectedRoute roles={roles} />, children });

only(['shopkeeper'], [{ path: '/shop/queue', element: <QueuePage /> }]);
```

| Page                                                   | Who                 |
| ------------------------------------------------------ | ------------------- |
| `/`, `/privacy`, `/terms`                              | Everyone            |
| `/login`, `/register`, `/register/shop`                | Visitors            |
| `/password`                                            | Any logged-in user  |
| `/shops`, `/shops/:id/order`, `/orders`, `/orders/:id` | Student             |
| `/orders/:id/receipt`                                  | Student, shopkeeper |
| `/shop/queue`, `/shop/collect`, `/shop/settings`       | Shopkeeper          |
| `/admin`, `/admin/people`, `/admin/orders`             | Admin               |

Someone who is logged in and opens `/` goes straight to the home screen of their role.

_Where state lives_

| State                        | Kept in                                 |
| ---------------------------- | --------------------------------------- |
| Data from the server         | TanStack Query cache                    |
| Logged-in user               | The same cache, shared by `AuthContext` |
| Live connection on or off    | `LiveContext`                           |
| Form fields                  | React Hook Form                         |
| Selected queue tab and order | The URL, so a reload keeps them         |
| Theme and consent            | `localStorage`                          |

_Server data._ Components call hooks, never `fetch`:

```js
export function useOrder(id) {
  return useQuery({
    queryKey: ['orders', id],
    queryFn: () => api(`/orders/${id}`).then((r) => r.order),
    enabled: Boolean(id),
    refetchInterval: useLiveInterval(),
  });
}
```

When the logged-in person changes, cached orders of the previous one are removed.

_Interface._ Shared pieces in `components/ui` include buttons, fields, modals, loading placeholders and empty states. Below 640 px, a role with several screens gets tabs at the bottom. Dark mode sets `data-theme` on the page. There is a "Skip to content" link, and reduced motion is respected.

**Technologies.** React, React Router, TanStack Query, React Hook Form, Tailwind CSS, Vite.

**In practice.** On the shop's screen the open order is part of the address, so an accidental refresh during a rush does not lose it.

## 8. Backend

**What it is.** An Express 5 API under `/api`, which can also serve the built frontend.

**Why it matters.** Anyone can change what their browser sends. Every price, limit and permission is therefore decided here.

**How it works.** A typical request passes these steps. Each route adds only the ones it needs:

```mermaid
flowchart LR
  H["helmet"] --> S["https rule"] --> C["cors"] --> J["JSON and cookies"] --> O["origin check"]
  O --> A["session and role"] --> L["rate limit"] --> V["validation"]
  V --> K["controller"] --> B["service"]
  B -- "AppError" --> E["error handler"]
```

The order inside a route is deliberate. A stranger is refused before the server accepts 10 MB from them:

```js
router.post(
  '/',
  student,
  uploadLimiter,
  uploadPdfField,
  validate(createOrderSchema),
  orders.create,
);
```

Controllers stay thin, and services know nothing about HTTP:

```js
export async function cancel(req, res) {
  const order = await changeStatus({ orderId: req.params.id, to: 'cancelled', user: req.user });
  res.json({ order: await toOrderView(order, req.user) });
}
```

_Start and stop._ `index.js` checks the environment, connects to MongoDB, waits until the indexes exist, then starts listening. It retries failed file deletions at start and every 6 hours. On `SIGTERM` or `SIGINT` it closes sockets and HTTP, then the database.

**Technologies.** Express, helmet, cors, cookie-parser, compression, Zod, multer.

**In practice.** A missing `JWT_SECRET` stops the server at start with a clear message, instead of failing at the first login.

## 9. Database

**What it is.** Seven MongoDB collections: the four below, `Payment` for online payments, `ShopRequest` for shops that wait for approval, and `RevokedSession` for sessions that were logged out. They are defined with Mongoose.

**Why it matters.** Important promises, such as unique tokens, are guarded by indexes in the database and not only by code.

```mermaid
erDiagram
  USER ||--o{ ORDER : places
  SHOP ||--o{ ORDER : receives
  SHOP ||--o{ USER : "is run by"
  USER {
    string name
    string email UK
    string passwordHash
    string role
    ObjectId shopId "shopkeepers only"
    number activeOrderCount
    boolean mustChangePassword
  }
  SHOP {
    string name
    string location
    boolean isOpen
    number maxWaitingOrders
    number waitingCount
    number nextTokenNumber
    number avgMinutesPerOrder
    object pricing
    object supports
  }
  ORDER {
    ObjectId studentId FK
    ObjectId shopId FK
    string requestId
    number tokenNumber
    string status
    object file
    number pageCount
    number copies
    object options
    number unitPricePaise
    number totalPricePaise
    object shopSnapshot
    string paymentStatus
    string collectionCode
    array statusHistory
  }
  PAGEVISIT {
    string day
    string page
    number count
  }
```

**How it works**

| Design                                    | Reason                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Money in whole paise                      | ₹2.50 is stored as `250`, so adding prices causes no rounding errors                                          |
| Price and shop name copied into the order | An old receipt stays right when the shop changes its rates                                                    |
| Counters on shop and user                 | `waitingCount` can be checked and raised in one update                                                        |
| Hidden fields                             | `passwordHash`, `file.publicId` and `collectionCode` are `select: false`: queries leave them out unless asked |
| `statusHistory`                           | Shows when each step happened and who made the change                                                         |

Order indexes, with the job each one has:

```js
orderSchema.index({ shopId: 1, status: 1, createdAt: 1 }); // shop queue
orderSchema.index({ studentId: 1, createdAt: -1 }); // My orders
orderSchema.index({ shopId: 1, tokenNumber: 1 }, { unique: true }); // no duplicate token
orderSchema.index({ studentId: 1, requestId: 1 }, { unique: true }); // no double order
orderSchema.index({ collectionCode: 1 }, { unique: true }); // QR lookup
orderSchema.index({ shopId: 1, endedAt: -1 }); // finished orders
```

**Technologies.** MongoDB, Mongoose. Transactions need a replica set, which Atlas provides and the demo and tests start themselves.

**In practice.** Two shops can both have token 12, but one shop never has two of them.

## 10. Accounts and access

**What it is.** Login with email and password, a session cookie, and role checks.

**Why it matters.** Files and orders are personal. Knowing an order's address must not be enough to open it.

**How it works**

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as MongoDB
  B->>A: POST /api/auth/login
  A->>A: Limit attempts, check input
  A->>D: Find user by email
  A->>A: Compare password with bcrypt
  A-->>B: Session cookie, 8 hours
  B->>A: Later request, cookie sent by the browser
  A->>D: Read the account: role, shop, blocked or not, session ended or not
  A->>D: Query that includes the owner
```

1. **Passwords** are hashed with bcrypt at cost 12. For an unknown email, a dummy hash is compared, so the response time gives no easy hint about which emails exist.
2. **The session** is a signed JWT that only names the account. The role, the shop and the account status are read from the database on every request, so a change works at once. Logging out ends that session, and a new password ends all others, even for a copied cookie. It lives in a cookie that page scripts cannot read:

   ```js
   const cookieOptions = () => ({
     httpOnly: true,
     sameSite: 'lax',
     path: '/',
     secure:
       process.env.NODE_ENV === 'production' ||
       Boolean(process.env.APP_ORIGIN?.startsWith('https:')),
   });
   ```

3. **Roles** are checked per route with `requireRole`. Public sign-up always creates a student, whatever role is sent.
4. **Ownership** is part of the query, so a forgotten check cannot leak an order. Someone else's order is simply "not found":

   ```js
   export function ownerFilter(user) {
     if (user.role === 'student') return { studentId: user.id };
     if (user.role === 'shopkeeper' && user.shopId) return { shopId: user.shopId };
     throw new AppError(403, 'FORBIDDEN', 'You do not have access to this.');
   }
   ```

5. **Shopkeepers** register their shop at `/register/shop` with their own password. Nothing works until the admin approves the request; then the shop and the account are created together, and the shop starts closed. Declined requests are deleted after 30 days. The admin can also add a shopkeeper directly, with a random temporary password that is shown once and replaced at first login.
6. **A temporary password** opens nothing but the password change and logout. The API refuses everything else with `PASSWORD_CHANGE_REQUIRED`.
7. **Blocking.** The admin can block an account (`suspended`) or remove a shopkeeper (`deactivated`). Sessions and live connections end at once, orders and payments stay, and both can be undone under People. Nobody can block an admin or become one on screen.
8. **Moving** a shopkeeper ends their sessions too, so they see only the new shop.
9. **Closing a shop** as the admin sets `closedByAdmin`. Its shopkeepers can finish the queue but cannot open it again.

**Technologies.** jsonwebtoken, bcryptjs, cookie-parser, Zod.

**In practice.** A shopkeeper from the Library who guesses the address of a Block 34 order gets a 404, the same as for an order that never existed.

## 11. REST API

**What it is.** A JSON API under `/api`. The full reference, with request and response shapes, is in [docs/api.md](docs/api.md).

**Why it matters.** The app reads and changes all its data through it, so it is the contract between the two sides.

| Endpoint                                                              | Who             | Purpose                                      |
| --------------------------------------------------------------------- | --------------- | -------------------------------------------- |
| `POST /auth/register`, `/auth/login`, `/auth/logout`                  | Public          | Accounts and session                         |
| `GET /auth/me`, `POST /auth/password`                                 | Any user        | Current user, change password                |
| `GET /shops`, `GET /shops/:id`                                        | Any user        | Shops with price, queue and wait             |
| `POST /orders`                                                        | Student         | Place an order (multipart)                   |
| `GET /orders/my`                                                      | Student         | Own orders, 20 per page                      |
| `PATCH /orders/:id/cancel`                                            | Student         | Cancel before printing                       |
| `GET /orders/:id`, `…/receipt`, `…/receipt.pdf`                       | Student or shop | Order and receipt                            |
| `POST /orders/:id/payment`, `…/verify`, `…/check`                     | Student         | Pay online and confirm it                    |
| `GET /orders/:id/file`                                                | Student or shop | The file itself, while the order is active   |
| `GET /shop`, `PATCH /shop`                                            | Shopkeeper      | Own shop and settings                        |
| `GET /shop/orders`                                                    | Shopkeeper      | Queue and search                             |
| `PATCH /shop/orders/:id/status`                                       | Shopkeeper      | Move an order on                             |
| `POST /shop/orders/verify-qr`                                         | Shopkeeper      | Find the order of a scanned code             |
| `GET /payments/my`, `…/summary`                                       | Student         | Own online payments                          |
| `GET /shop/payments`, `…/summary`                                     | Shopkeeper      | Online payments of the own shop              |
| `POST /auth/register-shop`                                            | Public          | Ask for a shop account                       |
| `GET /admin/shop-requests`, `…/:id/approve`, `…/:id/decline`          | Admin           | Decide on new shops                          |
| `GET /admin/shops`, `POST /admin/shops`, `PATCH …/:id`                | Admin           | Shops and their people; edit or close a shop |
| `POST /admin/shopkeepers`, `…/:id/reset-password`, `PATCH …/:id/shop` | Admin           | Shopkeeper accounts; move to another shop    |
| `GET /admin/users`                                                    | Admin           | Everyone with an account                     |
| `PATCH /admin/users/:id/status`                                       | Admin           | Block or unblock an account                  |
| `GET /admin/orders`, `GET /admin/orders/summary`                      | Admin           | Orders, payments and totals, without files   |
| `GET /admin/payments`, `…/summary`                                    | Admin           | Online payments of every shop                |
| `POST /payments/webhook`                                              | Razorpay        | Signed payment and refund updates            |
| `GET /admin/visits`                                                   | Admin           | Visit and sign-up totals                     |
| `POST /visits`                                                        | Public          | Add one to a page or sign-up counter         |
| `GET /health`                                                         | Public          | Health check                                 |

**How it works.** Order lists fetch 21 rows to show 20. The extra row tells whether there is another page, without counting everything. Every failure has the same shape:

```json
{
  "error": {
    "code": "VALIDATION",
    "message": "Check the highlighted fields.",
    "details": [{ "field": "copies", "message": "Copies must be a whole number from 1 to 50." }]
  }
}
```

The app reacts to `code`; people read `message`.

**Technologies.** Express Router, Zod, multer.

**In practice.** Shopkeeper requests under `/shop` never name the shop. It comes from the session, so there is nothing to tamper with.

## 12. Placing an order

**What it is.** The most demanding operation: file check, price, queue place, token and order must all succeed, or nothing should remain.

**Why it matters.** At a busy moment several students want the last place, and phones on weak Wi-Fi send things twice.

**How it works**

```mermaid
flowchart TD
  A["Request with Idempotency-Key"] --> B{"Key seen before?"}
  B -- yes --> Z["Return the first order"]
  B -- no --> C["Check file, count pages"]
  C --> D["Store file"]
  D --> E["Transaction starts"]
  E --> F{"Shop open and below its limit?"}
  F -- no --> X["Undo, delete file, answer 409"]
  F -- yes --> G{"Student below 3 active?"}
  G -- no --> X
  G -- yes --> H["Compute price, save order"]
  H --> I["Commit, then send live event"]
```

_The last place._ Checking and counting are one database update, so two students cannot both pass the check:

```js
const shop = await Shop.findOneAndUpdate(
  {
    _id: input.shopId,
    isOpen: true,
    $expr: { $lt: ['$waitingCount', '$maxWaitingOrders'] },
  },
  { $inc: { waitingCount: 1, nextTokenNumber: 1 } },
  { session, returnDocument: 'before' }, // "before" holds the token this request reserved
);
```

_Double clicks._ The form creates one random key when it opens and sends it with every attempt. A unique index on student and key means a repeat returns the first order.

_Price._ `rate × pages × copies`, in paise. The server uses its own page count and the shop's saved rates; a price sent by the browser is ignored. Double-sided costs the same per page.

_Clean-up._ Files cannot be part of a database transaction. The upload therefore happens first, which keeps the transaction short, and the file of a refused order is deleted. If that deletion fails too, the server logs the file's name.

_The limit of 3._ `activeOrderCount` covers waiting and printing orders. It goes down as soon as an order is ready.

**Technologies.** MongoDB transactions and atomic updates, `crypto.randomUUID`, multer, pdf-lib.

**In practice.** Ten students order at once at a shop with three places: three get different tokens, seven read "This shop is full or closed." `race.test.js` tests exactly this.

## 13. Order lifecycle

**What it is.** Seven statuses and one table of allowed changes.

**Why it matters.** With a single table, no screen or endpoint can move an order in a way nobody planned.

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> printing: shop
  pending --> cancelled: student
  pending --> rejected: shop
  printing --> ready: shop
  printing --> rejected: shop
  ready --> collected: shop
  ready --> not_collected: shop
  collected --> [*]
  not_collected --> [*]
  cancelled --> [*]
  rejected --> [*]
```

**How it works.** `transition.service.js` is the only file that changes a status:

```js
export const RULES = {
  cancelled: { role: 'student', from: ['pending'], freesSlot: true, ends: true },
  printing: { role: shop, from: ['pending'], freesSlot: false, ends: false },
  ready: { role: shop, from: ['printing'], freesSlot: true, ends: false },
  rejected: { role: shop, from: ['pending', 'printing'], freesSlot: true, ends: true },
  collected: { role: shop, from: ['ready'], freesSlot: false, ends: true },
  not_collected: { role: shop, from: ['ready'], freesSlot: false, ends: true },
};
```

- The update asks for the expected old status, so of two conflicting changes at the same moment only one wins. The other gets 409 `INVALID_TRANSITION`.
- `freesSlot` lowers the shop's and student's counters in the same transaction.
- `ends` records the end time and deletes the file after the transaction.

_Queue place and wait._ The place is the number of waiting or printing orders with a lower token, plus one. The wait on the order page is that place times the shop's average minutes per order, 3 by default. The wait is an estimate; the place is exact.

**Technologies.** Mongoose transactions, conditional updates.

**In practice.** A student presses "Cancel" as the shopkeeper presses "Start printing". One succeeds, and the other sees "This order has already moved on."

## 14. Live updates

**What it is.** Screens update by themselves through Socket.io.

**Why it matters.** The queue is only useful if nobody has to reload it.

**How it works.** Events are hints. The app receives "something changed" and reads the API again, so MongoDB stays the only truth and a lost event does no lasting harm.

| Event           | Sent to                   | Contains                              |
| --------------- | ------------------------- | ------------------------------------- |
| `shop:changed`  | Everyone who is logged in | Shop, waiting count, accepting or not |
| `order:changed` | The student and the shop  | Order, token, status                  |

The server reads the session cookie when a socket connects and picks the rooms itself:

```js
const { id, role, shopId } = socket.data.user;
socket.join(['shops', `user:${id}`]);
if (role === 'shopkeeper') socket.join(`shop:${shopId}`);
```

The browser marks matching cached data as old, and TanStack Query fetches it again:

```js
socket.on('shop:changed', () => refresh('shops', 'orders', 'shop'));
```

_When the connection drops,_ queries ask every 15 seconds instead. On reconnecting, everything refreshes to cover missed events. Offline, a banner says the queue shown is the last known one. Events are sent only after the database change is saved, and a failed event never fails the change.

**Technologies.** Socket.io, TanStack Query.

**In practice.** When the shopkeeper presses "Mark ready", Asha's open page shows "Token 12 is ready to collect." and the QR code. This needs the page to be open; there are no push notifications.

## 15. Files and storage

**What it is.** Checking, storing, sharing and deleting uploaded files.

**Why it matters.** People print certificates and applications. The file should be available only to the student and the chosen shop, and only as long as needed.

**How it works**

| Step      | What happens                                                                                                                                                                                                                                                                                    |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Check     | The browser checks name and size. The server checks that name, declared type and content agree, that a PDF is readable and has no password, and scans for viruses if ClamAV is set up. A PDF is read in a separate process with little memory and time, so a harmful one cannot stop the server |
| Store     | Random name, private `authenticated` type in Cloudinary                                                                                                                                                                                                                                         |
| Share     | The API streams the file to the student who sent it and to the shopkeepers of that shop. The admin gets neither the file nor its name. No storage link reaches the browser                                                                                                                      |
| Delete    | When the order is collected, cancelled, rejected or not collected                                                                                                                                                                                                                               |
| Forgotten | With `ORDER_EXPIRY_DAYS`, an order nobody touched for that long is closed: Pending and Printing as cancelled, Ready as not collected                                                                                                                                                            |
| Retry     | A failed deletion of an ended order is tried again at server start and every 6 hours. The file of an active order is never deleted                                                                                                                                                              |

A photo renamed to `.pdf` is refused, because name and content must agree:

```js
const head = buffer.subarray(0, 1024).toString('latin1');
if (!head.includes('%PDF-')) {
  throw new AppError(422, 'NOT_A_PDF', 'This file is not a PDF.');
}
```

`file.deletedAt` is set only when the store confirms the deletion, so ended orders without it are exactly the ones to retry.

For development, `STORAGE_DRIVER=local` keeps files on disk. Production refuses this setting.

**Technologies.** multer (in memory), pdf-lib, Cloudinary, Node `crypto`.

**In practice.** The shopkeeper opens the file from the order and it appears in a new tab. The address in that tab works only for the student and the logged-in shopkeepers of that shop, and only until the order ends.

## 16. Collection and receipts

**What it is.** Handing over the right printout, recording payment, and a digital receipt.

**Why it matters.** Printouts look alike. A QR code tied to one order avoids mix-ups, and a separate confirmation avoids mistakes.

**How it works**

1. Each order gets a random 24-byte code. The API sends it only to the student and only while the order is ready.
2. The student's browser draws the QR code, always dark on white, also in dark mode.
3. The shopkeeper's camera reads it with ZXing, or they type the token.
4. The server finds the order and checks the shop and status. **It does not collect it.**
5. The shopkeeper compares name, file and pages, ticks "received at the counter" if paid, and confirms.

Shortened from `ConfirmCollection.jsx`:

```js
const confirm = () => update.mutate({ id: order.id, status: 'collected', paymentReceived: paid });
```

| Scan result                 | Response                               |
| --------------------------- | -------------------------------------- |
| Not a PrintX code           | 404 `NOT_FOUND`                        |
| Another shop's order        | 403 `WRONG_SHOP`                       |
| Not ready, or already ended | 409 `NOT_READY`, with token and status |

_Payment at the counter_ is recorded with the tick. If the box is not ticked, the receipt keeps saying "Pay at counter". An order that was paid online shows "Take no money" instead of the box.

_Payment online_ is one `Payment` document per order:

- Students pay from the order page or from _To pay_ in My orders, and find every payment under _Payments_. The receipt shows the transaction ID.
- The amount comes from the saved order. The browser cannot send one.
- An order becomes paid only after the server checked the signature and Razorpay's own record: same order, same amount, captured.
- The browser, the webhook and the cleanup all end in the same step, `settle`. It changes a payment once, so repeats and races are harmless.
- When a paid order is cancelled, rejected or closed by the cleanup, the full amount goes back. The same happens to money that arrives after the order ended or was paid at the counter. An order the student never collects is not refunded.
- A payment nobody finishes counts as failed after 3 days. If the money still arrives, it is accepted.
- A refund that fails is tried again at every cleanup, at start and every 6 hours.

_Receipts_ use only the values saved in the order. They can be printed from the browser or downloaded as a PDF made on the server.

**Technologies.** qrcode.react, @zxing/browser, pdf-lib, Node `crypto`.

**In practice.** Scanning the code of a collected order does no harm: the shopkeeper reads that the token was already collected.

## 17. Validation and error handling

**What it is.** Checks on both sides and one shape for every API error.

**Why it matters.** Browser checks give fast, friendly answers. Server checks give safety. People should learn what to do next.

**How it works**

_Validation._ Zod schemas describe each request body and drop fields that are not listed, which is why a sent `role` or `price` has no effect:

```js
export const validate = (schema) => (req, _res, next) => {
  req.body = schema.parse(req.body ?? {}); // unknown keys are dropped
  next();
};
```

_Expected failures_ are thrown as `AppError(status, code, message)`. One handler turns them, and errors from Zod, multer and JSON parsing, into the shape shown in [section 11](#11-rest-api). Anything unexpected is logged in full, and the browser sees only "Something went wrong. Please try again."

| Status | Meaning in PrintX                                             |
| ------ | ------------------------------------------------------------- |
| 400    | The request cannot be read                                    |
| 401    | Not logged in, or wrong email or password                     |
| 403    | Not allowed                                                   |
| 404    | Missing, or not yours                                         |
| 409    | The situation changed: shop full, order moved on, email taken |
| 413    | File over 10 MB                                               |
| 422    | Fields, file or spam check not accepted                       |
| 429    | Too many attempts                                             |
| 5xx    | Server, storage or spam check service failed                  |

_In the app_

| Situation            | What the person sees                                               |
| -------------------- | ------------------------------------------------------------------ |
| Wrong field          | Message with that field                                            |
| Data did not load    | Message with a retry button                                        |
| Action failed        | Message on the page, or a notification that stays until closed     |
| Upload stopped       | Settings stay; "Try again" uses the same key, so no double order   |
| Session ended        | Login page, as soon as a request is refused                        |
| A page fails to load | A screen with a retry button, for example after a new version      |
| Unknown address      | The 404 page, sent with status 404 when the backend serves the app |

Reads are retried up to twice, but not after a 4xx answer, because asking again would not change it.

**Technologies.** Zod, React Hook Form, TanStack Query, sonner.

**In practice.** A password-protected PDF is noticed in the browser before the upload, with advice to remove the password.

## 18. Security and privacy

**What it is.** Several layers, so that one mistake does not open everything.

**Why it matters.** The app holds names, emails and documents, and has a public sign-up form.

**How it works**

| Risk                                    | Protection                                                                                                                                                |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stolen database                         | Passwords are bcrypt hashes; files are stored elsewhere                                                                                                   |
| Script reads the session                | `httpOnly` cookie, content security policy from helmet                                                                                                    |
| Another site sends requests (CSRF)      | `sameSite: lax`, and writes from another origin are refused                                                                                               |
| Reading others' orders                  | Owner is part of the query                                                                                                                                |
| Copied session, blocked account         | Account and session are checked in the database on every request                                                                                          |
| Harmful upload                          | Name, type and content must agree; PDFs are read in a separate process with limits; optional ClamAV scan; the file opens under a policy that runs nothing |
| Guessing passwords                      | 10 attempts per 15 minutes for each address and email, 300 for each address                                                                               |
| Finding out at login who has an account | Same message and similar timing for a wrong email and a wrong password                                                                                    |
| Harmful search text                     | Escaped before it is used in a regular expression                                                                                                         |
| Plain http                              | When `APP_ORIGIN` is https, pages redirect to https and writes are refused                                                                                |
| Unsafe configuration                    | The server refuses to start                                                                                                                               |

_Rate limits_

| Action              | Limit              | Counted per             |
| ------------------- | ------------------ | ----------------------- |
| Login, sign-up      | 10 in 15 minutes   | Network address + email |
| Login               | 300 in 15 minutes  | Network address         |
| Sign-up             | 60 in an hour      | Network address         |
| Password change     | 10 in 15 minutes   | User                    |
| Files, receipt PDFs | 200 in 10 minutes  | User                    |
| Online payment      | 40 in 10 minutes   | User                    |
| Orders              | 15 in 10 minutes   | User                    |
| Uploads at once     | 3, and 12 in total | User, whole server      |
| Visit counter       | 1000 in 10 minutes | Network address         |

A campus often shares one network address. That is why the strict login limit also counts the email, and the limit for the address alone is high enough for several classes. Both are in `limits.js`.

Passwords are hashed one at a time in a worker thread, so a burst of logins waits in line while the rest of the site keeps answering.

_Bots at sign-up_ meet up to three checks:

1. A hidden field that people never see and simple bots fill in.
2. The rate limits above.
3. **Cloudflare Turnstile, optional** ([setup](#bot-check)). The browser gets a one-time token, and the server asks Cloudflare whether it is valid. The script loads only when someone starts using the form. If Cloudflare cannot be reached, sign-up answers 503 instead of skipping the check; login and orders go on.

_Visit counting_ starts only after a "yes" in the banner; until someone answers, a browser's Global Privacy Control signal counts as "no". The database holds one number per day for each kind of page, for sign-up clicks and for completed sign-ups. It holds nothing about the person, and ids are removed before anything is sent:

```js
const withoutIds = (path) => path.replace(/[a-f\d]{24}/gi, ':id');
```

**Technologies.** helmet, cors, express-rate-limit, bcryptjs, jsonwebtoken, Cloudflare Turnstile.

**In practice.** The admin sees sign-up clicks and completed sign-ups without knowing who any visitor was. The numbers are a guide, not a conversion rate: not everyone agrees to counting, and someone can sign up without clicking a sign-up button first. Known gaps are listed in [section 20](#known-limitations).

## 19. Performance and scalability

**What it is.** What keeps the app quick today, and what would have to change for it to grow.

**Why it matters.** Phones on shared Wi-Fi need small downloads. The project contains no load test, so this section describes measures and gives no figures.

**How it works today**

| Area     | Measure                                                                    |
| -------- | -------------------------------------------------------------------------- |
| Download | Visitors load only public pages; role screens load when needed             |
| Download | pdf-lib loads only when a PDF is chosen                                    |
| Download | Static files are compressed; hashed assets may be cached for a year        |
| Display  | WebP photos, lazy loading, fonts of the first screen preloaded             |
| Network  | Data counts as fresh for 10 seconds; polling only while the socket is down |
| Database | Indexes match the main lists; `lean()` list reads; 20 orders per page      |
| Database | File work stays outside transactions                                       |

Code splitting is one line per page:

```jsx
const QueuePage = lazy(() => import('./pages/shop/QueuePage.jsx'));
```

**What growing would take**

| Part              | Today                                  | With several servers or much more data               |
| ----------------- | -------------------------------------- | ---------------------------------------------------- |
| Sessions          | Cookie, checked in MongoDB             | Works as it is                                       |
| Places and tokens | Guarded in MongoDB                     | Works as it is                                       |
| Files             | Cloudinary                             | Works as it is                                       |
| Live events       | One process sends to its own sockets   | Needs a shared Socket.io adapter and sticky sessions |
| Rate limits       | In memory                              | Need a shared store                                  |
| Uploads           | Up to 10 MB in memory each, 12 at once | Direct uploads to storage would save memory          |
| Search by name    | Reads the shop's customers first       | Would need another approach for very long histories  |

**Technologies.** Vite, React `lazy`, TanStack Query, compression, MongoDB indexes.

**In practice.** The app is built to run as one server. The parts that protect correctness do not depend on that; live events and rate limits do.

## 20. Testing, deployment and limitations

**What it is.** How changes are checked and released, the main decisions, and what the app does not do.

**Why it matters.** Knowing the limits of a system is part of understanding it.

### Tests

**How it works.** `npm test` runs Vitest on both sides. Backend tests that need data use a real temporary MongoDB with transactions.

| File                               | Covers                                                                                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api.test.js`                      | Accounts, access rules, orders, the whole journey, lists, settings, admin                                                                                |
| `permissions.test.js`              | Every route with every role. A new route without a rule fails                                                                                            |
| `admin.test.js`                    | People, moving and removing shopkeepers, closing shops, order list and totals                                                                            |
| `session.test.js`                  | Blocked accounts, ended sessions, temporary passwords                                                                                                    |
| `files.test.js`, `storage.test.js` | Opening files, cleanup, upload rules, virus scan, storage failures                                                                                       |
| `race.test.js`                     | Last place, double clicks, cancel against print, clean-up after failures                                                                                 |
| `socket.test.js`                   | Socket login and who receives which event                                                                                                                |
| `cors.test.js`                     | Only the frontend's address is allowed                                                                                                                   |
| `hardening.test.js`                | Search input, reset against password change, live connections of expired sessions, harmful PDFs, login bursts, uploads at once, cookie and cache headers |
| `launch.test.js`                   | HTTPS, 404 pages, bot protection, visit counting                                                                                                         |
| `unit.test.js`                     | Price, file checks, status rules, schemas, environment, receipt PDF                                                                                      |
| `*.test.js(x)` (frontend)          | Order and sign-up forms, file picker, scanner, cookie banner, badges, rules, formatting                                                                  |

```js
const results = await Promise.allSettled([place(a, shop), place(b, shop)]);
expect(won(results)).toHaveLength(1); // one of two students gets the last place
```

### Deploy to Render

1. **Atlas:** create a database user with a long random password. Under Network Access allow `0.0.0.0/0`, because Render's free service has no fixed address.
2. **Render:** New → Web Service → connect this repository. Leave the root directory empty.
3. Build command `npm ci --include=dev && npm run build`, start command `npm start`, health check path `/api/health`.
4. Add the backend variables with `NODE_ENV=production`, `APP_ORIGIN` set to the `https://` Render address, and `VITE_CONTACT_EMAIL`. For the bot check, add both [Turnstile keys](#bot-check).
5. Run `npm run seed` once from your computer with the production `MONGODB_URI` and new passwords.
6. Complete one order with a phone and a laptop. The camera needs HTTPS, so test scanning here.

The free service sleeps after 15 minutes. Open the site a few minutes before a demo.

**Hosting the two sides separately** also works: run `npm start -w backend` on one host, build the frontend with `VITE_API_URL` set to that address, and set `APP_ORIGIN` to the frontend's address. The frontend host must send every path to `index.html`. It also sets its own 404 status and content security policy; with the bot check on, that policy must allow `https://challenges.cloudflare.com` for scripts and frames. Use two subdomains of one domain you own, such as `app.example.com` and `api.example.com`. On unrelated domains, including two `onrender.com` addresses, the browser does not send the login cookie.

### Main technical decisions

| Question                              | Decision                                                 | Benefit and cost                                                    |
| ------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------- |
| How to stop overbooking?              | Atomic update inside a transaction                       | Correct under pressure; needs a replica set                         |
| JWT or stored sessions?               | JWT in an `httpOnly` cookie, checked against the account | Blocking and logout work at once; costs two small reads per request |
| Send data over the socket?            | Only hints; data comes from the API                      | One truth and one place for access rules; costs an extra request    |
| Does a scan collect the order?        | No, the shopkeeper confirms                              | Prevents mistakes; costs one more tap                               |
| Keep files as a history?              | No, delete when the order ends                           | Privacy; printing again needs a new upload                          |
| Does double-sided cost less?          | No, the rate is per printed page                         | Simple, predictable price                                           |
| Photo renamed to `.pdf`?              | Refused                                                  | The shop always gets what the name says                             |
| What counts as "Finished today"?      | The day the order ended                                  | Matches the day's work at the counter, not when orders were placed  |
| Count visits with an outside service? | No, own daily totals after consent                       | Private; far less detail                                            |

### Known limitations

- Malware or another person at the shop computer can see an opened file.
- Emails are not verified, and students cannot reset a forgotten password themselves.
- Without `CLAMAV_HOST`, uploads are not scanned. Even a scan finds only known malware.
- Automatic closing is off until `ORDER_EXPIRY_DAYS` is set, 7 is recommended. Until then the files of forgotten orders are kept.
- All online payments go to one Razorpay account. PrintX shows what each shop earned but does not pay it out.
- A partial refund made in the Razorpay dashboard is only logged. The payment stays "Successful".
- Rate limits reset when the server restarts.
- The visit counter is public, so a script can inflate the visit and sign-up numbers up to its rate limit.
- The 300 logins in 15 minutes are shared by everyone on one network address, so a script on campus Wi-Fi can use them up and keep others there from logging in.
- PDFs are checked one at a time, for at most 10 seconds each. Harmful files can make other uploads wait, and on a very small server a very complex PDF can be reported as damaged.
- Receipt numbers are `PX-` plus the token, so two shops can issue the same number.
- The receipt PDF writes "Rs" for ₹ and "?" for letters its built-in fonts lack. "Print or save as PDF" shows both correctly.

**Not built, only planned:** shopkeeper OTP, Word files, one-time downloads, automatic printer status.

### Contributing

- Create a small branch from `main` for each change.
- Run `npm run lint` and `npm test` before opening a pull request.
- Say what changed, why and how it was tested. Add a screenshot for visual changes.
- A change to order status, counters or permissions needs a test.
- Never commit secrets, real student files or real phone numbers.

**Technologies.** Vitest, Supertest, Testing Library, mongodb-memory-server, Render.

**In practice.** After a change to the queue, run `race.test.js` first. It checks the promises that are hardest to test by hand.

---

More: [API reference](docs/api.md) · [Blueprint](docs/blueprint.pdf) · [How AI was used](docs/ai-notes.md)
