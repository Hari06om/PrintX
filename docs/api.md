# PrintX API

Base path `/api` on the backend, `http://localhost:4000/api` in development. Browsers may call it only
from `APP_ORIGIN`, with credentials. JSON in and out, except `POST /orders`, which is a form upload. The session is an
httpOnly cookie, sent automatically. Dates are ISO 8601 in UTC and money is a whole number of paise.

Every error has one shape. The app reacts to `code`; people read `message`.

```json
{
  "error": {
    "code": "VALIDATION",
    "message": "Check the highlighted fields.",
    "details": [{ "field": "copies", "message": "Copies must be a whole number from 1 to 50." }]
  }
}
```

| HTTP | Codes                                                                                      |
| ---- | ------------------------------------------------------------------------------------------ |
| 400  | `BAD_JSON`, `BAD_UPLOAD`, `BAD_REQUEST`                                                    |
| 401  | `UNAUTHENTICATED`, `BAD_CREDENTIALS`                                                       |
| 403  | `FORBIDDEN`, `BAD_ORIGIN`, `WRONG_SHOP`, `HTTPS_REQUIRED`                                                    |
| 404  | `NOT_FOUND`: missing, or not yours                                                         |
| 409  | `SHOP_UNAVAILABLE`, `ACTIVE_LIMIT`, `INVALID_TRANSITION`, `NOT_READY`, `EMAIL_TAKEN`       |
| 413  | `FILE_TOO_LARGE`                                                                           |
| 422  | `VALIDATION`, `NOT_A_PDF`, `NOT_AN_IMAGE`, `PDF_LOCKED`, `PDF_UNREADABLE`, `OPTION_UNAVAILABLE`, `SPAM_CHECK` |
| 429  | `TOO_MANY_REQUESTS`                                                                        |
| 5xx  | `INTERNAL` (500), `STORAGE_FAILED` (502)                                                   |

## Accounts

| Endpoint              | Who      | Request                            | Response                                |
| --------------------- | -------- | ---------------------------------- | --------------------------------------- |
| `POST /auth/register` | Public   | `{ name, email, password }`        | 201 `{ user }`. Always a student        |
| `POST /auth/login`    | Public   | `{ email, password }`              | 200 `{ user }`                          |
| `POST /auth/logout`   | Public   |                                    | 204                                     |
| `GET /auth/me`        | Any user |                                    | 200 `{ user }`                          |
| `POST /auth/password` | Any user | `{ currentPassword, newPassword }` | 200 `{ user }`                          |

`user` is `{ id, name, email, role, shopId?, mustChangePassword? }`.

## Shops

| Endpoint         | Who      | Request             | Response        |
| ---------------- | -------- | ------------------- | --------------- |
| `GET /shops`     | Any user | `?open=true` option | `{ shops }`     |
| `GET /shops/:id` | Any user |                     | `{ shop }`      |

`shop` is `{ id, name, location, isOpen, accepting, waitingCount, maxWaitingOrders,
avgMinutesPerOrder, estimatedWaitMinutes, pricing, supports }`.

## Orders

| Endpoint                      | Who               | Request                                     | Response                     |
| ----------------------------- | ----------------- | ------------------------------------------- | ---------------------------- |
| `POST /orders`                | Student           | See below                                   | 201 `{ order }`              |
| `GET /orders/my`              | Student           | `?page=1&group=active` or `group=past`      | `{ orders, page, hasMore }`  |
| `GET /orders/:id`             | Owner or its shop |                                             | `{ order }`                  |
| `PATCH /orders/:id/cancel`    | Student owner     |                                             | `{ order }`                  |
| `GET /orders/:id/receipt`     | Owner or its shop |                                             | `{ receipt }`                |
| `GET /orders/:id/receipt.pdf` | Owner or its shop |                                             | A PDF download               |
| `GET /orders/:id/file`        | Its shop          |                                             | `{ url, expiresAt }`, 5 min  |

`POST /orders` is `multipart/form-data` with `file`, `shopId`, `copies` (1 to 50), `colorMode`
(`bw`, `color`) and optional `sides` (`single`, `double`). The `Idempotency-Key` header must be a
UUID. Repeating a key returns the first order. A price sent by the browser is ignored.

`collectionCode`, the content of the QR code, is included only for the student and only while the
order is Ready.

## Shop dashboard

The shop always comes from the session, never from the URL.

| Endpoint                        | Request                                                                                                                          | Response                            |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `GET /shop`                     |                                                                                                                                  | `{ shop }`                          |
| `PATCH /shop`                   | Any of `isOpen`, `maxWaitingOrders`, `avgMinutesPerOrder`, `pricing`, `supports`                                                 | `{ shop }`                          |
| `GET /shop/orders`              | `?status=pending,printing&token=248&q=asha&from=…&to=…&page=1`                                                                    | `{ orders, counts, page, hasMore }` |
| `PATCH /shop/orders/:id/status` | `{ status: "printing" \| "ready" \| "not_collected" }`, `{ status: "rejected", reason }`, `{ status: "collected", paymentReceived }` | `{ order }`                         |
| `POST /shop/orders/verify-qr`   | `{ code }`. Finds the order and never collects it                                                                                | `{ order }`                         |

`from` and `to` filter by when the order ended; `to` is exclusive.

## Admin

| Endpoint                                     | Request                                           | Response                                  |
| -------------------------------------------- | ------------------------------------------------- | ----------------------------------------- |
| `GET /admin/shops`                           |                                                   | `{ shops }`, each with its `shopkeepers`  |
| `POST /admin/shops`                          | `{ name, location, maxWaitingOrders?, pricing }`  | 201 `{ shop }`                            |
| `POST /admin/shopkeepers`                    | `{ name, email, shopId }`                         | 201 `{ shopkeeper, temporaryPassword }`   |
| `POST /admin/shopkeepers/:id/reset-password` |                                                   | `{ shopkeeper, temporaryPassword }`       |

`GET /admin/visits` returns `{ visits: { today, last7Days, last30Days, pages: [{ page, count }] } }`.

A temporary password is returned once and only its hash is stored.

## System and live events

`GET /health` returns `{ "ok": true }`.

`POST /visits` with `{ page }` adds one to that page's count for today and returns 204. The app calls it
only after the visitor allows counting.

Socket.io runs on the backend's address. The server picks the rooms from the session and the browser
sends no events. Each event means "something changed": the app then reads the API again.

| Event           | Sent to                    | Payload                                |
| --------------- | -------------------------- | -------------------------------------- |
| `shop:changed`  | Everyone who is logged in  | `{ shopId, waitingCount, accepting }`  |
| `order:changed` | The student and the shop   | `{ orderId, tokenNumber, status }`     |
