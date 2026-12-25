# PrintX

Campus printing, without the waiting-room confusion.

**Live site:** add the Render address after deploying (the first load can take a minute)
**Demo video:** add the link

## The problem and who it is for

Students stand in line without knowing how long it is, files arrive through chat apps and USB
drives, and prices are worked out by hand. With PrintX a student uploads a file, sees the exact
price, gets a token and follows the queue from a phone. The shopkeeper works through the same orders
on a dashboard and hands each printout over against a QR code or token.

## Features

**Core:** accounts and roles, live shop list, PDF upload with page count and price, tokens, order
tracking and cancelling, shop queue, status changes, rejection with a reason, waiting limits, shop
settings, private files with automatic deletion.

**Main additions:** live queue over Socket.io, QR collection with a token fallback, digital receipt.

**Extras:** estimated wait, old-order search, dark mode, admin screens, JPG and PNG uploads, receipt
PDF download, double-sided printing.

**Public pages:** home page, privacy policy, terms, cookie choices, anonymous visit counts for the admin, link preview image, sitemap and `robots.txt`.

**Planned:** online payment, shopkeeper OTP, Word files, one-time downloads, automatic printer status.

## Screenshots

|                                             Shops                                             |                                       Queue                                        |
| :-------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------: |
| ![Shop list with prices, waiting orders and which shops are open](docs/screenshots/shops.png) | ![Shopkeeper's queue with one order open for printing](docs/screenshots/queue.png) |

|                                            New order                                             |                                        Waiting                                        |                                       Ready                                        |                                         Collect                                          |                                Receipt                                 |
| :----------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------: | :--------------------------------------------------------------------: |
| ![New order form with a PDF, two copies and the estimated price](docs/screenshots/new-order.png) | ![Waiting order showing its token and place in the queue](docs/screenshots/order.png) | ![Ready order with the QR code to show at the counter](docs/screenshots/ready.png) | ![Shopkeeper confirming payment and handover after a scan](docs/screenshots/collect.png) | ![Receipt of a collected and paid order](docs/screenshots/receipt.png) |

## Try it in one minute

This needs only Node.js 22.9 or later. It starts a real but temporary MongoDB, keeps files on your
computer and forgets everything when it stops.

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

## Run it with your own accounts

You need a [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (the free one works) and a
[Cloudinary](https://cloudinary.com) account.

```bash
npm install
cp backend/.env.example backend/.env     # Windows: copy backend\.env.example backend\.env
# fill in backend/.env, then:
npm run seed                             # demo shops and accounts, safe to run again
npm run dev                              # open http://localhost:5173
```

In Cloudinary, turn on **Settings → Security → Allow delivery of PDF and ZIP files**. Free accounts
block PDFs until you do.

| Command           | What it does                                                                            |
| ----------------- | --------------------------------------------------------------------------------------- |
| `npm run dev`     | API on port 4000 and the app on port 5173, using `backend/.env`                         |
| `npm run demo`    | The same, with a temporary database and local files                                     |
| `npm run build`   | Builds the app into `frontend/dist`                                                     |
| `npm start`       | Serves the API and the built app from one address                                       |
| `npm test`        | All backend and frontend tests                                                          |
| `npm run lint`    | ESLint and Prettier. `npm run format` fixes formatting                                  |
| `npm run seed`    | Creates demo shops and accounts                                                         |
| `npm run cleanup` | Retries failed file deletions now. The server also does this at start and every 6 hours |

Run one side alone with `npm run dev -w backend` or `npm run dev -w frontend`. `npm start -w backend`
runs the API without the app.

## Environment variables

Each side has its own file. Git ignores both `.env` files.

**`backend/.env`** (required, copied from `backend/.env.example`)

| Name              | Meaning                                                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`        | `production` on the host. Makes the session cookie HTTPS-only                                                                |
| `PORT`            | API port. Leave it out on Render                                                                                             |
| `APP_ORIGIN`      | Address of the frontend without a final slash. CORS allows only this one. If it is wrong, every form fails with `BAD_ORIGIN` |
| `MONGODB_URI`     | Atlas connection string, with `/printx` as the database                                                                      |
| `JWT_SECRET`      | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`                                                   |
| `CLOUDINARY_URL`  | From the Cloudinary dashboard                                                                                                |
| `STORAGE_DRIVER`  | Optional. `local` keeps files on disk. Refused in production                                                                 |
| `SEED_…_PASSWORD` | Student, shopkeeper and admin demo passwords, used only by the seed                                                          |

The backend checks these at start and names any that are missing.

**`frontend/.env`** (optional, see `frontend/.env.example`)

| Name                 | Meaning                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `VITE_API_URL`       | Backend address without `/api`. Empty means `http://localhost:4000` in development and the same address in a build |
| `VITE_SITE_URL`      | Full site address for link previews and the sitemap. On Render, leave it empty: the build uses `APP_ORIGIN`        |
| `VITE_CONTACT_EMAIL` | Shown on the privacy and terms pages. Empty means "ask at a shop counter"                                          |

Everything in the frontend file ends up in the browser, so it must never hold a secret.

## Deploy to Render

1. **Atlas:** create a database user. Under Network Access allow `0.0.0.0/0`, because Render's free
   service has no fixed address. Use a long random password.
2. **Render:** New → Web Service → connect this repository. Leave the root directory empty.
3. Build command `npm ci --include=dev && npm run build`, start command `npm start`, health check
   path `/api/health`.
4. Add the backend variables above with `NODE_ENV=production`, `VITE_CONTACT_EMAIL` and `APP_ORIGIN` set to the
   `https://` Render address.
5. Run `npm run seed` once from your computer with the production `MONGODB_URI` and new passwords.
6. Complete one order with a phone and a laptop. The camera needs HTTPS, so test scanning here.

The free service sleeps after 15 minutes. Open the site a few minutes before a demo.

**Hosting the two sides separately** also works: run `npm start -w backend` on one host, build the
frontend with `VITE_API_URL` set to that address, and set `APP_ORIGIN` to the frontend's address. The
frontend host must send every path to `index.html`. Use two subdomains of one domain you own, such as
`app.example.com` and `api.example.com`. On unrelated domains, including two `onrender.com`
addresses, the browser does not send the login cookie.

## Architecture

![Architecture](docs/architecture.svg)

- The frontend and backend share no code. They meet only through the REST API and Socket.io.
- In development they run on ports 5173 and 4000, and CORS allows only `APP_ORIGIN`. In production
  `npm start` serves the frontend build and the API from one domain, so login cookies stay first-party.
- Requests pass route → middleware → controller → service → model. All business rules live in
  services, which never see `req` or `res`.
- Taking a queue place, issuing a token and saving the order is one MongoDB transaction. The capacity
  check and the increment are the same update, so two students cannot take the last place.
- `transition.service.js` is the only file that changes an order's status, from one table of rules.
- Socket events only say "something changed". The app then reads the API, so MongoDB stays the truth.

```
PrintX/
├── frontend/              React app
│   ├── public/            favicon
│   └── src/
│       ├── assets/        images
│       ├── components/    ui, layout, orders, shop, admin
│       ├── config/        api.js: the backend address, in one place
│       ├── context/       session and live connection
│       ├── hooks/         server data (TanStack Query) and browser helpers
│       ├── pages/         auth, student, shop, admin
│       ├── services/      api.js: every request goes through here
│       ├── styles/        Tailwind theme
│       ├── utils/         formatting, status names, rules
│       └── router.jsx     routes and role guards
├── backend/               Express API
│   ├── src/
│   │   ├── config/        env.js, db.js, cors.js
│   │   ├── routes/        URLs and who may use them
│   │   ├── controllers/   request in, response out
│   │   ├── services/      business rules
│   │   ├── models/        User, Shop, Order
│   │   ├── middleware/    session, errors, limits, upload
│   │   ├── utils/
│   │   ├── scripts/       seed, cleanup, demo
│   │   ├── validators.js  request schemas (Zod)
│   │   └── socket.js      live events
│   └── tests/
├── docs/                  blueprint, API reference, architecture, screenshots, AI notes
└── package.json           commands that run both sides
```

## Tech stack

React 19, Vite 8, React Router 7, TanStack Query 5, React Hook Form, Tailwind CSS 4, Socket.io,
Node.js, Express 5, MongoDB with Mongoose 9, Zod 4, Cloudinary, pdf-lib, Vitest.

## API

Accounts under `/api/auth`, shops under `/api/shops`, student orders under `/api/orders`, the
dashboard under `/api/shop` and admin under `/api/admin`. See [docs/api.md](docs/api.md).

## Tests

`npm test` runs against a real temporary MongoDB with transactions. The tests prove that:

- a shop never passes its limit, tokens never repeat, and one of two students gets the last place;
- a double-click makes one order, and cancel against print has one winner;
- the price uses saved rates and ignores one sent by the browser;
- students cannot use shop endpoints, and nobody can read another person's or shop's order;
- a QR code works once, only at its own shop, only while Ready, and scanning alone collects nothing;
- a failed save leaves no file, place or token behind;
- only the frontend's address passes CORS.

## Decisions where the blueprint left room

| Question                          | Decision                                                                                            |
| --------------------------------- | --------------------------------------------------------------------------------------------------- |
| Folder names?                     | `frontend/` and `backend/`, where the blueprint says `client/` and `server/`                        |
| Does double-sided cost less?      | No. The rate is per printed page                                                                    |
| How is waiting time estimated?    | Orders ahead × the shop's average minutes per order, set in Settings (default 3)                    |
| Photo renamed to `.pdf`?          | Refused. A file's name and content must agree                                                       |
| Temporary passwords?              | Shown to the admin once. The shopkeeper must replace it at first login, so there is a password page |
| Collected without payment ticked? | The receipt keeps saying "Pay at counter", because no payment was recorded                          |
| "Finished today"                  | Filters by when the order ended, not when it was placed                                             |

## Security and known limitations

Passwords use bcrypt. Sessions are httpOnly cookies. Every query includes the owner, so someone
else's order is simply "not found". Files are private and deleted when the order ends. Limits:

- A leaked file link works for anyone until it expires, up to 5 minutes.
- A stolen session works until it expires, up to 8 hours. Logging out or changing the password does
  not cancel a copied token.
- Malware or another person at the shop computer can see an opened file.
- A valid PDF is not proven to be free of malware.
- Rate limits are kept in memory. They reset on restart and need shared storage with several servers.
- After an admin resets a password, the app sends the shopkeeper to the password page, but the API
  itself still accepts the temporary password.

**Bots:** sign-up has a hidden field that only bots fill in, and one network address can create at most
60 accounts an hour. This stops simple scripts, not a determined attacker; that would need a CAPTCHA.

**HTTPS:** when `APP_ORIGIN` starts with `https://`, plain http pages redirect and plain http writes are
refused. In production the server does not start with an `http://` address, except on localhost.

**Visit counts** start only after a visitor allows them. The database holds a number per page and day,
nothing about the person. The admin page shows the totals.

## Known bugs and fixes

- The downloaded receipt PDF writes "Rs" for ₹ and "?" for letters outside Latin script, because
  built-in PDF fonts lack them. "Print or save as PDF" shows both correctly.
- Receipt numbers are `PX-` plus the token, so two shops can issue the same number.

Fixed ones are described in the AI notes below.

## Contributing

- Create a small branch from `main` for each change.
- Run `npm run lint` and `npm test` before opening a pull request.
- Say what changed, why and how it was tested. Add a screenshot for visual changes.
- A change to order status, counters or permissions needs a test.
- Never commit secrets, real student files or real phone numbers.

## How AI was used

See [docs/ai-notes.md](docs/ai-notes.md) for examples: what was asked, received, checked and changed.
