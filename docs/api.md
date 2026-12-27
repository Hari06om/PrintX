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
| 403  | `FORBIDDEN`, `BAD_ORIGIN`, `WRONG_SHOP`, `HTTPS_REQUIRED`, `SHOP_PENDING`, `SHOP_DECLINED`, `ACCOUNT_BLOCKED`, `PASSWORD_CHANGE_REQUIRED`, `SHOP_CLOSED_BY_ADMIN` |
| 404  | `NOT_FOUND`: missing, or not yours                                                         |
| 409  | `SHOP_UNAVAILABLE`, `ACTIVE_LIMIT`, `INVALID_TRANSITION`, `NOT_READY`, `EMAIL_TAKEN`, `REQUEST_PENDING`       |
| 413  | `FILE_TOO_LARGE`                                                                           |
| 422  | `VALIDATION`, `NOT_A_PDF`, `NOT_AN_IMAGE`, `PDF_LOCKED`, `PDF_UNREADABLE`, `OPTION_UNAVAILABLE`, `FILE_INFECTED`, `SPAM_CHECK`: a bot check refused the sign-up |
| 429  | `TOO_MANY_REQUESTS`: a rate limit, or more than 3 uploads at once                         |
| 5xx  | `INTERNAL` (500), `STORAGE_FAILED` (502), `CHECK_UNAVAILABLE` (503): Cloudflare could not be asked, `SCAN_UNAVAILABLE` (503): the virus scanner could not be asked, `SERVER_BUSY` (503): too many uploads at once, try again |

## Accounts

| Endpoint              | Who      | Request                            | Response                                |
| --------------------- | -------- | ---------------------------------- | --------------------------------------- |
| `POST /auth/register` | Public   | `{ name, email, password, turnstileToken? }` | 201 `{ user }`. Always a student        |
| `POST /auth/register-shop` | Public | `{ name, email, password, shopName, location, pricing, turnstileToken? }` | 202 `{ status: "pending" }`. No session |
| `POST /auth/login`    | Public   | `{ email, password }`              | 200 `{ user }`                          |
| `POST /auth/logout`   | Public   |                                    | 204                                     |
| `GET /auth/me`        | Any user |                                    | 200 `{ user }`                          |
| `POST /auth/password` | Any user | `{ currentPassword, newPassword }` | 200 `{ user }`                          |

`turnstileToken` comes from the Cloudflare Turnstile widget. It is required when the server has
`TURNSTILE_SECRET_KEY` and ignored otherwise. A token works once and for 5 minutes.

A shop request creates no shop and no account until the admin approves it. Until then, logging in with the
right password returns `SHOP_PENDING`, and after a refusal `SHOP_DECLINED`. A declined applicant may send a
new request; otherwise it is deleted after 30 days.

`user` is `{ id, name, email, role, shopId?, mustChangePassword? }`.

The account is read on every request. A blocked or deleted account, a session that was logged out, and
sessions from before a password change or reset get 401. While `mustChangePassword` is true, only
`/auth/me`, `/auth/password` and `/auth/logout` work; everything else returns `PASSWORD_CHANGE_REQUIRED`.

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
| `POST /orders/:id/payment` | Student owner | | 201 `{ checkout }` |
| `POST /orders/:id/payment/verify` | Student owner | `{ razorpayPaymentId, signature }` | `{ paymentStatus, order }` |
| `POST /orders/:id/payment/check` | Student owner | | `{ paymentStatus, order }` |
| `GET /orders/:id/file` | Owner or its shop | `?download=1` to save instead of open | The file itself. Active orders only |

`POST /orders` is `multipart/form-data` with `file`, `shopId`, `copies` (1 to 50), `colorMode`
(`bw`, `color`) and optional `sides` (`single`, `double`). The `Idempotency-Key` header must be a
UUID. Repeating a key returns the first order. A price sent by the browser is ignored.

`expired: true` marks an order that the cleanup closed because nobody touched it for `ORDER_EXPIRY_DAYS`.

`collectionCode`, the content of the QR code, is included only for the student and only while the
order is Ready.

### Online payment

`checkout` is `{ keyId, razorpayOrderId, amountPaise, currency }`, what Razorpay's window needs. The
amount is always the saved price. `verify` takes Razorpay's answer after a payment. `check` asks Razorpay
what happened, for a closed window or a lost answer. `paymentStatus` is `pending`, `successful`,
`failed` or `refunded`. An order has `paymentStatus` (`unpaid`, `paid`, `refunded`), `paymentMethod`
(`counter`, `online`) and, for the student, `canPayOnline`.

`onlinePaymentOff: true` means the order could be paid online if the server had Razorpay keys.
`paymentAttempt` is `pending` or `failed` for an unpaid order with an unfinished payment. `/orders/my`
returns these fields too, and a receipt has the `transactionId` of an online payment.

`GET /payments/my?page=1&status=failed` returns the student's own `{ payments, page, hasMore }`, and
`GET /payments/my/summary` the totals, in the shapes described below.

Errors: `ALREADY_PAID` and `PAYMENT_NOT_POSSIBLE` (409), `PAYMENT_NOT_VERIFIED` (422),
`PAYMENT_UNAVAILABLE` (502, Razorpay did not answer).

`POST /payments/webhook` is for Razorpay only. A wrong `X-Razorpay-Signature` gets 400 `BAD_SIGNATURE`.
Repeated and unknown messages get 200 and change nothing.

## Shop dashboard

The shop always comes from the session, never from the URL.

| Endpoint                        | Request                                                                                                                          | Response                            |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `GET /shop`                     |                                                                                                                                  | `{ shop }`                          |
| `PATCH /shop`                   | Any of `isOpen`, `maxWaitingOrders`, `avgMinutesPerOrder`, `pricing`, `supports`                                                 | `{ shop }`                          |
| `GET /shop/orders`              | `?status=pending,printing&token=248&q=asha&from=…&to=…&page=1`                                                                    | `{ orders, counts, page, hasMore }` |
| `PATCH /shop/orders/:id/status` | `{ status: "printing" \| "ready" \| "not_collected" }`, `{ status: "rejected", reason }`, `{ status: "collected", paymentReceived }` | `{ order }`                         |
| `GET /shop/payments` | `?from=…&to=…&status=successful&q=asha&page=1` | `{ payments, page, hasMore }` |
| `GET /shop/payments/summary` | `?from=…&to=…` | `{ summary }` |
| `POST /shop/orders/verify-qr`   | `{ code }`. Finds the order and never collects it                                                                                | `{ order }`                         |

For orders, `from` and `to` filter by when the order ended; for payments, by the date of the
transaction. `to` is exclusive.

A payment is `{ id, orderId, tokenNumber, studentName, shop, amountPaise, currency, status,
method, testMode, transactionId, razorpayOrderId, transactionDate, verifiedAt, failure, refund }`. It never
holds an email or the signature. The admin also gets `studentId` and `shopkeepers`. Its `summary` is `{ receivedPaise, refundedPaise, successful, pending,
failed, refunded }`, where the last four are counts.

## Admin

| Endpoint                                     | Request                                           | Response                                  |
| -------------------------------------------- | ------------------------------------------------- | ----------------------------------------- |
| `GET /admin/shops`                           |                                                   | `{ shops }`, each with its `shopkeepers`  |
| `POST /admin/shops` | `{ name, location, maxWaitingOrders?, pricing }` | 201 `{ shop }` |
| `PATCH /admin/shops/:id` | Any of `name`, `location`, `maxWaitingOrders`, `pricing`, `closedByAdmin` | `{ shop }` |
| `GET /admin/shop-requests` | | `{ requests }`, oldest first, at most 100 |
| `POST /admin/shop-requests/:id/approve` | | 201 `{ shop }`. The shop starts closed |
| `POST /admin/shop-requests/:id/decline` | | 204 |
| `POST /admin/shopkeepers`                    | `{ name, email, shopId }`                         | 201 `{ shopkeeper, temporaryPassword }`   |
| `POST /admin/shopkeepers/:id/reset-password` | | `{ shopkeeper, temporaryPassword }` |
| `PATCH /admin/shopkeepers/:id/shop` | `{ shopId }` | `{ shopkeeper }`. They must log in again |
| `GET /admin/users` | `?role=student&blocked=true&q=asha&page=1` | `{ users, page, hasMore }` |
| `PATCH /admin/users/:id/status` | `{ status: "active" \| "suspended" \| "deactivated" }` | `{ user }` |
| `GET /admin/orders` | `?from=…&to=…&shopId=…&status=ready&payment=paid&q=asha&page=1` | `{ orders, page, hasMore }` |
| `GET /admin/orders/summary` | `?from=…&to=…&shopId=…` | `{ summary }` |
| `GET /admin/payments` | As for the shop, and `shopId=…&shopkeeperId=…&studentId=…` | `{ payments, page, hasMore }` |
| `GET /admin/payments/summary` | `?from=…&to=…&shopId=…&shopkeeperId=…&studentId=…` | `{ summary }` |

`GET /admin/visits` returns `{ visits: { today, last7Days, last30Days, pages: [{ page, count }],
events: { signup_click, signup_done } } }`. `pages` and `events` cover 30 days, and events are not part
of the page totals.

`from` and `to` filter by when the order was placed; `to` is exclusive. `summary` is `{ orders, collected,
paidPaise, unrecordedPaise, shops }`; "unrecorded" was collected without a payment being ticked. Admin
order lists never hold a file, a file name or a file ID, and `/orders/:id` refuses the admin.

`closedByAdmin: true` also closes the shop. Until it is false again, a shopkeeper who opens it gets
`SHOP_CLOSED_BY_ADMIN`.

`suspended` means blocked and `deactivated` means removed from the shop; `active` undoes both. Blocking
ends the account's sessions at once and keeps its orders. Admin accounts cannot be blocked this way.

A temporary password is returned once and only its hash is stored.

## System and live events

`GET /health` returns `{ "ok": true }`.

`POST /visits` with `{ page }` adds one to that page's count for today and returns 204. With
`{ event }` instead, it counts `signup_click` or `signup_done`. Anything else is a 422. The app calls it
only after the visitor allows counting.

Socket.io runs on the backend's address. The server picks the rooms from the session and the browser
sends no events. Each event means "something changed": the app then reads the API again.

| Event           | Sent to                    | Payload                                |
| --------------- | -------------------------- | -------------------------------------- |
| `shop:changed`  | Everyone who is logged in  | `{ shopId, waitingCount, accepting }`  |
| `order:changed` | The student and the shop   | `{ orderId, tokenNumber, status }`     |
