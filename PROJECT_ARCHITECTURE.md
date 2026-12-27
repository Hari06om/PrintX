# PrintX project architecture

This map lets you trace any feature from the project root through the browser, the API, the services and the database. It was made by reading the source and parsing every import, on branch `fix/upload-and-login-hardening` at commit `fe715b5`.

- **Generated from the code:** the dependency diagrams in sections 3 and 4, the folder tree and the file index in section 13.
- **Written from the code:** the flows, the API map and the findings.
- **Not opened for this map:** `docs/blueprint.pdf`, and the pictures and fonts, which are only traced to where they are used.

## Contents

1. [The project at a glance](#1-the-project-at-a-glance)
2. [Root structure](#2-root-structure)
3. [Frontend](#3-frontend)
4. [Backend](#4-backend)
5. [Database](#5-database)
6. [API map](#6-api-map)
7. [Accounts, sessions and roles](#7-accounts-sessions-and-roles)
8. [External services](#8-external-services)
9. [Data flow](#9-data-flow)
10. [User flows](#10-user-flows)
11. [What is implemented, partial or missing](#11-what-is-implemented-partial-or-missing)
12. [Findings](#12-findings)
13. [File index](#13-file-index)

## 1. The project at a glance

PrintX is a campus printing app. A student uploads a PDF or photo, sees the price, joins a shop's queue and collects the printout with a QR code. A shopkeeper works through the queue. An admin manages shops, people and totals. Payment happens at the counter.

| Part     | Built with                                                                      |
| -------- | ------------------------------------------------------------------------------- |
| Frontend | React 19, Vite 8, React Router 7, TanStack Query 5, react-hook-form, Tailwind 4 |
| Backend  | Node 22.9 or later, Express 5, Mongoose 9, Zod 4, Socket.IO, multer, pdf-lib    |
| Database | MongoDB as a replica set, because orders use transactions                       |
| Files    | Cloudinary, or a local folder in development                                    |
| Language | Plain JavaScript modules in one npm workspace, no TypeScript                    |

### Complete architecture

```mermaid
flowchart TB
  subgraph Browser["Browser: frontend/src"]
    MAIN["main.jsx"] --> ROUTER["router.jsx"]
    ROUTER --> PAGES["pages/*"]
    PAGES --> COMP["components/*"]
    PAGES --> HOOKS["hooks/*"]
    COMP --> HOOKS
    CTX["context/AuthContext.jsx"] --> APIJS["services/api.js"]
    HOOKS --> APIJS
    LIVE["hooks/useLiveQueue.js"]
  end
  subgraph Server["Node process: backend/src"]
    INDEX["index.js"] --> APP["app.js"]
    APP --> ROUTES["routes/*"]
    ROUTES --> MW["middleware/* and validators.js"]
    ROUTES --> CTRL["controllers/*"]
    CTRL --> SVC["services/*"]
    SVC --> MODELS["models/*"]
    SVC --> SOCKET["socket.js"]
    INDEX --> SOCKET
    INDEX --> CLEAN["scripts/cleanup.js"]
    CLEAN --> SVC
  end
  subgraph Helpers["Kept apart from the server"]
    PDFW["pdf.worker.js: child process"]
    PWW["password.worker.js: worker thread"]
  end
  APIJS -- "HTTPS JSON and uploads with session cookie" --> APP
  LIVE <-- "WebSocket hints" --> SOCKET
  SVC --> PDFW
  SVC --> PWW
  MODELS --> DB[("MongoDB")]
  SVC -- "storage.service.js" --> CLOUD["Cloudinary"]
  SVC -. "scan.service.js, optional" .-> CLAM["ClamAV"]
  MW -. "turnstile.js, optional" .-> TURN["Cloudflare Turnstile"]
  PAGES -. "Turnstile.jsx, optional" .-> TURN
```

Solid arrows are always used, except that `STORAGE_DRIVER=local` replaces Cloudinary with a local folder. Dotted arrows exist in the code but work only when configured.

### How it starts

| Command                        | What runs                                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `npm run dev`                  | Backend `src/index.js` on 4000 and Vite on 5173                                                 |
| `npm run demo`                 | `scripts/demo.js`: temporary MongoDB, local files and seeded accounts, plus Vite                |
| `npm run build`, `npm start`   | Builds `frontend/dist`, then one server delivers both the API and the site through `--frontend` |
| `npm run seed`                 | `scripts/seed.js`: 2 demo shops and 5 demo accounts                                             |
| `npm run cleanup` (`:preview`) | `scripts/cleanup.js` by hand, or only a count of what it would do                               |
| `npm test`, `npm run lint`     | Vitest in both workspaces; ESLint and Prettier                                                  |

`index.js` checks the environment (`loadEnv`), connects and waits for the indexes (`connectDb`), builds the app (`createApp`), starts the sockets (`startSockets`), listens, then runs `cleanup()` at once and every 6 hours.

## 2. Root structure

Every tracked file is listed. `node_modules/`, `frontend/dist/`, `backend/.env` and `backend/.local-uploads/` exist on a working computer but are ignored by git.

```text
PrintX/
    .gitignore  .prettierignore  .prettierrc  README.md  eslint.config.js  package-lock.json
    package.json
    .code0/
        tasks/
            6b2e873f1b66acaa64d1890c.md
    backend/
        .env.example  .gitignore  package.json  vitest.config.js
        src/
            app.js  index.js  socket.js  validators.js
            config/
                cors.js  db.js  env.js  pages.js
            controllers/
                admin.controller.js  auth.controller.js  orders.controller.js
                payments.controller.js  shopAdmin.controller.js  shops.controller.js
                visits.controller.js
            middleware/
                auth.js  errors.js  honeypot.js  https.js  limits.js  turnstile.js
                upload.js
            models/
                Order.js  PageVisit.js  Payment.js  RevokedSession.js  Shop.js
                ShopRequest.js  User.js
            routes/
                admin.js  auth.js  index.js  orders.js  payments.js  shopAdmin.js  shops.js
            scripts/
                cleanup.js  demo.js  seed.js
            services/
                admin.service.js  adminOrders.service.js  auth.service.js
                collection.service.js  order.service.js  orderView.service.js
                password.worker.js  payment.service.js  paymentHistory.service.js
                pdf.service.js  pdf.worker.js  pricing.service.js  razorpay.service.js
                receipt.service.js  scan.service.js  shop.service.js  shopRequest.service.js
                storage.local.js  storage.service.js  transition.service.js
                visit.service.js
            utils/
                AppError.js  audit.js  oneAtATime.js  text.js
        tests/
            admin.test.js  api.test.js  cors.test.js  files.test.js  hardening.test.js
            helpers.js  launch.test.js  payments.test.js  permissions.test.js  race.test.js
            session.test.js  shopRequests.test.js  socket.test.js  storage.test.js
            unit.test.js
    docs/
        ai-notes.md  api.md  architecture.svg  blueprint.pdf
        screenshots/
            collect.png  new-order.png  order.png  queue.png  ready.png  receipt.png
            shops.png
    frontend/
        .env.example  .gitignore  index.html  package.json  site.plugin.js  vite.config.js
        public/
            apple-touch-icon.png  favicon.ico  favicon.svg  social-preview.png
        src/
            main.jsx  router.jsx
            assets/
                empty-tray.svg
                fonts/
                    satoshi-400.woff2  satoshi-500.woff2  satoshi-700.woff2
                photos/
                    README.md and 32 photos (.webp), 21 of them portraits
            components/
                admin/
                    AdminModals.jsx  ManageModals.jsx  ShopRequests.jsx
                    ShopRequests.test.jsx  VisitSummary.jsx
                layout/
                    AccountMenu.jsx  AppLayout.jsx  AppShell.jsx  CookieBanner.jsx
                    CookieBanner.test.jsx  LiveBadge.jsx  Logo.jsx  Notifications.jsx
                    ProtectedRoute.jsx  PublicLayout.jsx  PublicLayout.test.jsx
                    RootLayout.jsx  RouteError.jsx  SessionGate.jsx  SiteFooter.jsx
                    SiteHeader.jsx  StartScreen.jsx  ThemeToggle.jsx
                orders/
                    CollectionQr.jsx  CopiesStepper.jsx  FileButtons.jsx
                    FileButtons.test.jsx  FileDrop.jsx  FileDrop.test.jsx  OrderCard.jsx
                    PriceSummary.jsx  Receipt.jsx  StatusTimeline.jsx
                payments/
                    PayOnline.jsx  PaymentBadge.jsx  PaymentHistory.jsx  labels.js
                    payments.test.jsx
                shop/
                    ConfirmCollection.jsx  NextStep.jsx  OrderPanel.jsx  QrScanner.jsx
                    QrScanner.test.jsx  QueueTable.jsx  RejectModal.jsx  ShopCard.jsx
                    shopState.js
                site/
                    Accordion.jsx  GreenCard.jsx  MintCard.jsx  PortraitCarousel.jsx
                    PortraitRing.jsx  SectionHeading.jsx  SignUpLink.jsx  portraits.js
                ui/
                    ArrowLink.jsx  Badge.jsx  Badge.test.jsx  Button.jsx  Card.jsx
                    DetailList.jsx  EmailInput.jsx  Field.jsx  Modal.jsx  PageHeader.jsx
                    PasswordInput.jsx  PasswordInput.test.jsx  Segmented.jsx  States.jsx
                    Switch.jsx  Total.jsx  styles.js
            config/
                api.js  api.test.js
            context/
                AuthContext.jsx  auth.js  live.js
            hooks/
                useAdmin.js  useDebounced.js  useDismiss.js  useLiveQueue.js
                useLiveQueue.test.jsx  useMediaQuery.js  useOnline.js  useOrders.js
                usePageMeta.js  usePayments.js  useServerErrors.js  useShopQueue.js
                useShops.js  useVisitCounter.js
            pages/
                NotFoundPage.jsx
                admin/
                    AdminOrdersPage.jsx  AdminPage.jsx  AdminPaymentsPage.jsx
                    PeoplePage.jsx  admin.test.jsx
                auth/
                    AuthCard.jsx  ChangePasswordPage.jsx  LoginPage.jsx  RegisterForm.jsx
                    RegisterForm.test.jsx  RegisterPage.jsx  RegisterSection.jsx
                    RegisterShopForm.jsx  RegisterShopForm.test.jsx  RegisterShopPage.jsx
                    SignUpParts.jsx  Turnstile.jsx  rules.js  useBotCheck.jsx
                public/
                    HomePage.jsx  LegalPage.jsx  PrivacyPage.jsx  TermsPage.jsx
                    public.test.jsx
                    home/
                        ClosingSections.jsx  FeatureSections.jsx  HeroSection.jsx
                shop/
                    CollectPage.jsx  PaymentsPage.jsx  QueuePage.jsx  SettingsPage.jsx
                    SettingsPage.test.jsx
                student/
                    MyOrdersPage.jsx  NewOrderPage.jsx  NewOrderPage.test.jsx  OrderPage.jsx
                    PaymentsPage.jsx  ReceiptPage.jsx  ShopsPage.jsx
            services/
                api.js  razorpay.js
            styles/
                index.css
            test/
                setup.js
            utils/
                consent.js  countEvent.js  file.js  format.js  format.test.js  notify.js
                rules.js  rules.test.js  statusMeta.js  theme.js
```

## 3. Frontend

### Providers and guards

`main.jsx` wraps everything in `QueryClientProvider`, then `AuthProvider`, then the router. `Notifications` sits beside the router.

```mermaid
flowchart TB
  Q["QueryClientProvider"] --> A["AuthProvider: context/AuthContext.jsx"]
  Q --> N["Notifications.jsx"]
  A --> R["RootLayout.jsx: visit counter, cookie banner"]
  R --> P["PublicLayout.jsx"]
  P --> P1["HomePage, PrivacyPage, TermsPage, NotFoundPage"]
  R --> S["SessionGate.jsx: waits for GET /auth/me"]
  S --> G["GuestRoute: a logged-in user goes to their home"]
  G --> G1["LoginPage, RegisterPage, RegisterShopPage"]
  S --> PW["ChangePasswordPage"]
  S --> SH["AppShell.jsx: needs a user and an own password, opens the socket"]
  SH --> PR["ProtectedRoute: checks the role"]
  PR --> ST["Student pages"]
  PR --> RC["ReceiptPage: student and shopkeeper"]
  PR --> SK["Shopkeeper pages"]
  PR --> AD["Admin pages"]
```

### Routes

| Address               | Page file                           | Who                 | Loaded    |
| --------------------- | ----------------------------------- | ------------------- | --------- |
| `/`                   | `pages/public/HomePage.jsx`         | Everyone            | At start  |
| `/privacy`, `/terms`  | `PrivacyPage.jsx`, `TermsPage.jsx`  | Everyone            | At start  |
| `*`                   | `pages/NotFoundPage.jsx`            | Everyone            | At start  |
| `/login`              | `pages/auth/LoginPage.jsx`          | Guests              | At start  |
| `/register`           | `pages/auth/RegisterPage.jsx`       | Guests              | At start  |
| `/register/shop`      | `pages/auth/RegisterShopPage.jsx`   | Guests              | At start  |
| `/password`           | `pages/auth/ChangePasswordPage.jsx` | Any logged-in user  | At start  |
| `/shops`              | `pages/student/ShopsPage.jsx`       | Student             | On demand |
| `/shops/:id/order`    | `pages/student/NewOrderPage.jsx`    | Student             | On demand |
| `/orders`             | `pages/student/MyOrdersPage.jsx`    | Student             | On demand |
| `/orders/:id`         | `pages/student/OrderPage.jsx`       | Student             | On demand |
| `/orders/:id/receipt` | `pages/student/ReceiptPage.jsx`     | Student, shopkeeper | On demand |
| `/shop`               | Redirect to `/shop/queue`           | Shopkeeper          | -         |
| `/shop/queue`         | `pages/shop/QueuePage.jsx`          | Shopkeeper          | On demand |
| `/shop/collect`       | `pages/shop/CollectPage.jsx`        | Shopkeeper          | On demand |
| `/shop/settings`      | `pages/shop/SettingsPage.jsx`       | Shopkeeper          | On demand |
| `/admin`              | `pages/admin/AdminPage.jsx`         | Admin               | On demand |
| `/admin/people`       | `pages/admin/PeoplePage.jsx`        | Admin               | On demand |
| `/admin/orders`       | `pages/admin/AdminOrdersPage.jsx`   | Admin               | On demand |

### Component connections

An arrow means "imports". These diagrams leave out the shared `components/ui`, `utils`, icons and small helpers, which the file index lists for every file.

**Student pages**

```mermaid
flowchart LR
  subgraph g_frontend_src_pages_student_PaymentsPage_jsxpages_student["pages/student"]
    pages_student_PaymentsPage_jsx["PaymentsPage.jsx"]
    pages_student_MyOrdersPage_jsx["MyOrdersPage.jsx"]
    pages_student_NewOrderPage_jsx["NewOrderPage.jsx"]
    pages_student_OrderPage_jsx["OrderPage.jsx"]
    pages_student_ReceiptPage_jsx["ReceiptPage.jsx"]
    pages_student_ShopsPage_jsx["ShopsPage.jsx"]
  end
  subgraph g_frontend_src_pages_student_PaymentsPage_jsxcomponents_orders["components/orders"]
    components_orders_OrderCard_jsx["OrderCard.jsx"]
    components_orders_FileButtons_jsx["FileButtons.jsx"]
    components_orders_CopiesStepper_jsx["CopiesStepper.jsx"]
    components_orders_FileDrop_jsx["FileDrop.jsx"]
    components_orders_PriceSummary_jsx["PriceSummary.jsx"]
    components_orders_CollectionQr_jsx["CollectionQr.jsx"]
    components_orders_StatusTimeline_jsx["StatusTimeline.jsx"]
    components_orders_Receipt_jsx["Receipt.jsx"]
  end
  subgraph g_frontend_src_pages_student_PaymentsPage_jsxhooks["hooks"]
    hooks_useOrders_js["useOrders.js"]
    hooks_useShops_js["useShops.js"]
  end
  subgraph g_frontend_src_pages_student_PaymentsPage_jsxservices["services"]
    services_api_js["api.js"]
  end
  subgraph g_frontend_src_pages_student_PaymentsPage_jsxcomponents_shop["components/shop"]
    components_shop_ShopCard_jsx["ShopCard.jsx"]
  end
  pages_student_MyOrdersPage_jsx --> components_orders_OrderCard_jsx
  components_orders_OrderCard_jsx --> components_orders_FileButtons_jsx
  components_orders_FileButtons_jsx --> hooks_useOrders_js
  hooks_useOrders_js --> services_api_js
  pages_student_MyOrdersPage_jsx --> hooks_useOrders_js
  pages_student_NewOrderPage_jsx --> components_orders_CopiesStepper_jsx
  pages_student_NewOrderPage_jsx --> components_orders_FileDrop_jsx
  pages_student_NewOrderPage_jsx --> components_orders_PriceSummary_jsx
  pages_student_NewOrderPage_jsx --> hooks_useOrders_js
  pages_student_NewOrderPage_jsx --> hooks_useShops_js
  hooks_useShops_js --> services_api_js
  pages_student_OrderPage_jsx --> components_orders_CollectionQr_jsx
  pages_student_OrderPage_jsx --> components_orders_FileButtons_jsx
  pages_student_OrderPage_jsx --> components_orders_StatusTimeline_jsx
  pages_student_OrderPage_jsx --> hooks_useOrders_js
  pages_student_ReceiptPage_jsx --> components_orders_Receipt_jsx
  pages_student_ReceiptPage_jsx --> hooks_useOrders_js
  pages_student_ReceiptPage_jsx --> services_api_js
  pages_student_ShopsPage_jsx --> components_shop_ShopCard_jsx
  pages_student_ShopsPage_jsx --> hooks_useShops_js
```

**Shopkeeper pages**

```mermaid
flowchart LR
  subgraph g_frontend_src_pages_shop_PaymentsPage_jsxpages_shop["pages/shop"]
    pages_shop_PaymentsPage_jsx["PaymentsPage.jsx"]
    pages_shop_CollectPage_jsx["CollectPage.jsx"]
    pages_shop_QueuePage_jsx["QueuePage.jsx"]
    pages_shop_SettingsPage_jsx["SettingsPage.jsx"]
  end
  subgraph g_frontend_src_pages_shop_PaymentsPage_jsxcomponents_shop["components/shop"]
    components_shop_ConfirmCollection_jsx["ConfirmCollection.jsx"]
    components_shop_QrScanner_jsx["QrScanner.jsx"]
    components_shop_OrderPanel_jsx["OrderPanel.jsx"]
    components_shop_NextStep_jsx["NextStep.jsx"]
    components_shop_RejectModal_jsx["RejectModal.jsx"]
    components_shop_QueueTable_jsx["QueueTable.jsx"]
  end
  subgraph g_frontend_src_pages_shop_PaymentsPage_jsxhooks["hooks"]
    hooks_useShopQueue_js["useShopQueue.js"]
    hooks_useOrders_js["useOrders.js"]
  end
  subgraph g_frontend_src_pages_shop_PaymentsPage_jsxservices["services"]
    services_api_js["api.js"]
  end
  subgraph g_frontend_src_pages_shop_PaymentsPage_jsxcomponents_orders["components/orders"]
    components_orders_FileButtons_jsx["FileButtons.jsx"]
    components_orders_StatusTimeline_jsx["StatusTimeline.jsx"]
  end
  pages_shop_CollectPage_jsx --> components_shop_ConfirmCollection_jsx
  components_shop_ConfirmCollection_jsx --> hooks_useShopQueue_js
  hooks_useShopQueue_js --> services_api_js
  pages_shop_CollectPage_jsx --> components_shop_QrScanner_jsx
  pages_shop_CollectPage_jsx --> hooks_useShopQueue_js
  pages_shop_QueuePage_jsx --> components_shop_OrderPanel_jsx
  components_shop_OrderPanel_jsx --> hooks_useOrders_js
  hooks_useOrders_js --> services_api_js
  components_shop_OrderPanel_jsx --> hooks_useShopQueue_js
  components_shop_OrderPanel_jsx --> components_orders_FileButtons_jsx
  components_orders_FileButtons_jsx --> hooks_useOrders_js
  components_shop_OrderPanel_jsx --> components_orders_StatusTimeline_jsx
  components_shop_OrderPanel_jsx --> components_shop_NextStep_jsx
  components_shop_NextStep_jsx --> hooks_useShopQueue_js
  components_shop_OrderPanel_jsx --> components_shop_RejectModal_jsx
  components_shop_RejectModal_jsx --> hooks_useShopQueue_js
  pages_shop_QueuePage_jsx --> components_shop_QueueTable_jsx
  components_shop_QueueTable_jsx --> components_orders_FileButtons_jsx
  components_shop_QueueTable_jsx --> components_shop_NextStep_jsx
  pages_shop_QueuePage_jsx --> hooks_useShopQueue_js
  pages_shop_SettingsPage_jsx --> hooks_useShopQueue_js
```

**Admin pages**

```mermaid
flowchart LR
  subgraph g_frontend_src_pages_admin_AdminPaymentsPage_jsxpages_admin["pages/admin"]
    pages_admin_AdminPaymentsPage_jsx["AdminPaymentsPage.jsx"]
    pages_admin_AdminOrdersPage_jsx["AdminOrdersPage.jsx"]
    pages_admin_AdminPage_jsx["AdminPage.jsx"]
    pages_admin_PeoplePage_jsx["PeoplePage.jsx"]
  end
  subgraph g_frontend_src_pages_admin_AdminPaymentsPage_jsxhooks["hooks"]
    hooks_useAdmin_js["useAdmin.js"]
  end
  subgraph g_frontend_src_pages_admin_AdminPaymentsPage_jsxservices["services"]
    services_api_js["api.js"]
  end
  subgraph g_frontend_src_pages_admin_AdminPaymentsPage_jsxcomponents_admin["components/admin"]
    components_admin_AdminModals_jsx["AdminModals.jsx"]
    components_admin_ManageModals_jsx["ManageModals.jsx"]
    components_admin_ShopRequests_jsx["ShopRequests.jsx"]
    components_admin_VisitSummary_jsx["VisitSummary.jsx"]
  end
  pages_admin_AdminPaymentsPage_jsx --> hooks_useAdmin_js
  hooks_useAdmin_js --> services_api_js
  pages_admin_AdminOrdersPage_jsx --> hooks_useAdmin_js
  pages_admin_AdminPage_jsx --> components_admin_AdminModals_jsx
  components_admin_AdminModals_jsx --> hooks_useAdmin_js
  pages_admin_AdminPage_jsx --> components_admin_ManageModals_jsx
  components_admin_ManageModals_jsx --> hooks_useAdmin_js
  pages_admin_AdminPage_jsx --> components_admin_ShopRequests_jsx
  components_admin_ShopRequests_jsx --> hooks_useAdmin_js
  pages_admin_AdminPage_jsx --> components_admin_VisitSummary_jsx
  components_admin_VisitSummary_jsx --> hooks_useAdmin_js
  pages_admin_AdminPage_jsx --> hooks_useAdmin_js
  pages_admin_PeoplePage_jsx --> components_admin_ManageModals_jsx
  pages_admin_PeoplePage_jsx --> hooks_useAdmin_js
```

**Accounts and public pages**

```mermaid
flowchart LR
  subgraph g_frontend_src_pages_public_HomePage_jsxpages_public["pages/public"]
    pages_public_HomePage_jsx["HomePage.jsx"]
    pages_public_PrivacyPage_jsx["PrivacyPage.jsx"]
    pages_public_TermsPage_jsx["TermsPage.jsx"]
    pages_public_LegalPage_jsx["LegalPage.jsx"]
  end
  subgraph g_frontend_src_pages_public_HomePage_jsxpages_auth["pages/auth"]
    pages_auth_LoginPage_jsx["LoginPage.jsx"]
    pages_auth_RegisterPage_jsx["RegisterPage.jsx"]
    pages_auth_RegisterShopPage_jsx["RegisterShopPage.jsx"]
    pages_auth_ChangePasswordPage_jsx["ChangePasswordPage.jsx"]
    pages_auth_RegisterSection_jsx["RegisterSection.jsx"]
    pages_auth_RegisterForm_jsx["RegisterForm.jsx"]
    pages_auth_rules_js["rules.js"]
    pages_auth_SignUpParts_jsx["SignUpParts.jsx"]
    pages_auth_useBotCheck_jsx["useBotCheck.jsx"]
    pages_auth_Turnstile_jsx["Turnstile.jsx"]
    pages_auth_AuthCard_jsx["AuthCard.jsx"]
    pages_auth_RegisterShopForm_jsx["RegisterShopForm.jsx"]
  end
  subgraph g_frontend_src_pages_public_HomePage_jsxcontext["context"]
    context_auth_js["auth.js"]
  end
  subgraph g_frontend_src_pages_public_HomePage_jsxcomponents_site["components/site"]
    components_site_SignUpLink_jsx["SignUpLink.jsx"]
    components_site_Accordion_jsx["Accordion.jsx"]
    components_site_portraits_js["portraits.js"]
    components_site_PortraitRing_jsx["PortraitRing.jsx"]
    components_site_SectionHeading_jsx["SectionHeading.jsx"]
    components_site_MintCard_jsx["MintCard.jsx"]
    components_site_PortraitCarousel_jsx["PortraitCarousel.jsx"]
    components_site_GreenCard_jsx["GreenCard.jsx"]
  end
  subgraph g_frontend_src_pages_public_HomePage_jsxutils["utils"]
    utils_countEvent_js["countEvent.js"]
    utils_consent_js["consent.js"]
  end
  subgraph g_frontend_src_pages_public_HomePage_jsxservices["services"]
    services_api_js["api.js"]
  end
  subgraph g_frontend_src_pages_public_HomePage_jsxpages_public_home["pages/public/home"]
    pages_public_home_ClosingSections_jsx["ClosingSections.jsx"]
    pages_public_home_FeatureSections_jsx["FeatureSections.jsx"]
    pages_public_home_HeroSection_jsx["HeroSection.jsx"]
  end
  pages_public_HomePage_jsx --> context_auth_js
  pages_public_HomePage_jsx --> pages_auth_RegisterSection_jsx
  pages_auth_RegisterSection_jsx --> pages_auth_RegisterForm_jsx
  pages_auth_RegisterForm_jsx --> components_site_SignUpLink_jsx
  components_site_SignUpLink_jsx --> utils_countEvent_js
  utils_countEvent_js --> services_api_js
  utils_countEvent_js --> utils_consent_js
  pages_auth_RegisterForm_jsx --> context_auth_js
  pages_auth_RegisterForm_jsx --> utils_countEvent_js
  pages_auth_RegisterForm_jsx --> pages_auth_rules_js
  pages_auth_RegisterForm_jsx --> pages_auth_SignUpParts_jsx
  pages_auth_RegisterForm_jsx --> pages_auth_useBotCheck_jsx
  pages_auth_useBotCheck_jsx --> pages_auth_Turnstile_jsx
  pages_public_HomePage_jsx --> pages_public_home_ClosingSections_jsx
  pages_public_home_ClosingSections_jsx --> components_site_Accordion_jsx
  pages_public_home_ClosingSections_jsx --> components_site_portraits_js
  pages_public_home_ClosingSections_jsx --> components_site_PortraitRing_jsx
  components_site_PortraitRing_jsx --> components_site_portraits_js
  pages_public_home_ClosingSections_jsx --> components_site_SectionHeading_jsx
  pages_public_home_ClosingSections_jsx --> components_site_SignUpLink_jsx
  pages_public_HomePage_jsx --> pages_public_home_FeatureSections_jsx
  pages_public_home_FeatureSections_jsx --> components_site_MintCard_jsx
  pages_public_home_FeatureSections_jsx --> components_site_SectionHeading_jsx
  pages_public_HomePage_jsx --> pages_public_home_HeroSection_jsx
  pages_public_home_HeroSection_jsx --> components_site_PortraitCarousel_jsx
  components_site_PortraitCarousel_jsx --> components_site_portraits_js
  pages_public_home_HeroSection_jsx --> components_site_SignUpLink_jsx
  pages_public_PrivacyPage_jsx --> utils_consent_js
  pages_public_PrivacyPage_jsx --> pages_public_LegalPage_jsx
  pages_public_TermsPage_jsx --> pages_public_LegalPage_jsx
  pages_auth_LoginPage_jsx --> components_site_SignUpLink_jsx
  pages_auth_LoginPage_jsx --> context_auth_js
  pages_auth_LoginPage_jsx --> pages_auth_AuthCard_jsx
  pages_auth_AuthCard_jsx --> components_site_GreenCard_jsx
  pages_auth_RegisterPage_jsx --> pages_auth_RegisterSection_jsx
  pages_auth_RegisterShopPage_jsx --> pages_auth_RegisterShopForm_jsx
  pages_auth_RegisterShopForm_jsx --> services_api_js
  pages_auth_RegisterShopForm_jsx --> pages_auth_rules_js
  pages_auth_RegisterShopForm_jsx --> pages_auth_SignUpParts_jsx
  pages_auth_RegisterShopForm_jsx --> pages_auth_useBotCheck_jsx
  pages_auth_ChangePasswordPage_jsx --> context_auth_js
  pages_auth_ChangePasswordPage_jsx --> pages_auth_AuthCard_jsx
  pages_auth_ChangePasswordPage_jsx --> pages_auth_rules_js
```

**Layouts, contexts and the session**

```mermaid
flowchart LR
  subgraph g_frontend_src_main_jsx_["src"]
    main_jsx["main.jsx"]
  end
  subgraph g_frontend_src_main_jsxcomponents_layout["components/layout"]
    components_layout_RootLayout_jsx["RootLayout.jsx"]
    components_layout_PublicLayout_jsx["PublicLayout.jsx"]
    components_layout_SessionGate_jsx["SessionGate.jsx"]
    components_layout_ProtectedRoute_jsx["ProtectedRoute.jsx"]
    components_layout_AppShell_jsx["AppShell.jsx"]
    components_layout_Notifications_jsx["Notifications.jsx"]
    components_layout_CookieBanner_jsx["CookieBanner.jsx"]
    components_layout_SiteFooter_jsx["SiteFooter.jsx"]
    components_layout_SiteHeader_jsx["SiteHeader.jsx"]
    components_layout_Logo_jsx["Logo.jsx"]
    components_layout_StartScreen_jsx["StartScreen.jsx"]
    components_layout_AppLayout_jsx["AppLayout.jsx"]
    components_layout_AccountMenu_jsx["AccountMenu.jsx"]
    components_layout_ThemeToggle_jsx["ThemeToggle.jsx"]
    components_layout_LiveBadge_jsx["LiveBadge.jsx"]
  end
  subgraph g_frontend_src_main_jsxcontext["context"]
    context_AuthContext_jsx["AuthContext.jsx"]
    context_auth_js["auth.js"]
    context_live_js["live.js"]
  end
  subgraph g_frontend_src_main_jsxservices["services"]
    services_api_js["api.js"]
  end
  subgraph g_frontend_src_main_jsxconfig["config"]
    config_api_js["api.js"]
  end
  subgraph g_frontend_src_main_jsxhooks["hooks"]
    hooks_useVisitCounter_js["useVisitCounter.js"]
    hooks_useLiveQueue_js["useLiveQueue.js"]
    hooks_useOnline_js["useOnline.js"]
    hooks_useShopQueue_js["useShopQueue.js"]
  end
  main_jsx --> components_layout_Notifications_jsx
  main_jsx --> context_AuthContext_jsx
  context_AuthContext_jsx --> services_api_js
  services_api_js --> config_api_js
  context_AuthContext_jsx --> context_auth_js
  components_layout_RootLayout_jsx --> hooks_useVisitCounter_js
  hooks_useVisitCounter_js --> services_api_js
  components_layout_RootLayout_jsx --> components_layout_CookieBanner_jsx
  components_layout_PublicLayout_jsx --> context_auth_js
  components_layout_PublicLayout_jsx --> components_layout_SiteFooter_jsx
  components_layout_SiteFooter_jsx --> context_auth_js
  components_layout_PublicLayout_jsx --> components_layout_SiteHeader_jsx
  components_layout_SiteHeader_jsx --> components_layout_Logo_jsx
  components_layout_SessionGate_jsx --> context_auth_js
  components_layout_SessionGate_jsx --> components_layout_StartScreen_jsx
  components_layout_ProtectedRoute_jsx --> context_auth_js
  components_layout_AppShell_jsx --> context_auth_js
  components_layout_AppShell_jsx --> context_live_js
  components_layout_AppShell_jsx --> hooks_useLiveQueue_js
  hooks_useLiveQueue_js --> config_api_js
  components_layout_AppShell_jsx --> hooks_useOnline_js
  components_layout_AppShell_jsx --> components_layout_AppLayout_jsx
  components_layout_AppLayout_jsx --> context_auth_js
  components_layout_AppLayout_jsx --> hooks_useShopQueue_js
  hooks_useShopQueue_js --> context_live_js
  hooks_useShopQueue_js --> services_api_js
  components_layout_AppLayout_jsx --> components_layout_AccountMenu_jsx
  components_layout_AccountMenu_jsx --> context_auth_js
  components_layout_AccountMenu_jsx --> components_layout_ThemeToggle_jsx
  components_layout_AppLayout_jsx --> components_layout_LiveBadge_jsx
  components_layout_LiveBadge_jsx --> context_live_js
  components_layout_AppLayout_jsx --> components_layout_SiteFooter_jsx
  components_layout_AppLayout_jsx --> components_layout_SiteHeader_jsx
```

### Contexts and shared state

| State                 | Where                              | Who changes it                                    | Who reads it                                       |
| --------------------- | ---------------------------------- | ------------------------------------------------- | -------------------------------------------------- |
| Logged-in user        | `AuthContext`, query key `['me']`  | `AuthProvider`: login, register, password, logout | `useAuth()` in guards, layouts and account pages   |
| Socket is connected   | `LiveContext`                      | `AppShell` through `useLiveQueue`                 | `LiveBadge`, and `useLiveInterval()` in data hooks |
| Server data           | TanStack Query cache               | The hooks below                                   | Pages and components                               |
| Colour theme          | `utils/theme.js`, `localStorage`   | `ThemeToggle.jsx`                                 | `main.jsx`, `Turnstile.jsx`                        |
| Visit counting answer | `utils/consent.js`, `localStorage` | `CookieBanner.jsx`, `PrivacyPage.jsx`             | `useVisitCounter.js`, `countEvent.js`              |

When another person logs in or the session ends, `AuthProvider` removes every cached query except `['me']`.

### Query keys

| Key                                           | Hook                                                                         | Refreshed by                                                   |
| --------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `['shops']`, `['shops', id]`                  | `useShops`, `useShop`                                                        | `shop:changed`, placing or cancelling an order                 |
| `['shops', 'admin']`, `['shops', 'requests']` | `useAdminShops`, `useShopRequests`                                           | `shop:changed`, every admin change; requests also every minute |
| `['orders', …]`                               | `useMyOrders`, `useOrder`, `useReceipt`, `useAdminOrders`, `useOrderSummary` | Both socket events, order changes                              |
| `['shop']`                                    | `useOwnShop`                                                                 | `shop:changed`, status changes, saved settings                 |
| `['shop-queue', filters]`                     | `useShopOrders`                                                              | `order:changed`, status changes                                |
| `['users', 'admin', filters]`                 | `useUsers`                                                                   | Every admin change                                             |
| `['visits']`                                  | `useVisits`                                                                  | Opening the page                                               |
| `['page-count', …]`                           | `NewOrderPage.jsx`                                                           | Choosing another file; counted in the browser                  |

While the socket is down, the student and shop queries that use `useLiveInterval()` ask again every 15 seconds.

## 4. Backend

### Layers

```mermaid
flowchart LR
  R["routes/*.js"] --> M["middleware/*.js"] --> V["validators.js"] --> C["controllers/*.js"] --> S["services/*.js"] --> D["models/*.js"]
  C --> OV["orderView.service.js: what may leave the server"]
  S --> E["socket.js"]
  S --> X["storage, scan, pdf and password helpers"]
  M -- "throws AppError" --> ERR["middleware/errors.js"]
  C -- "throws" --> ERR
  S -- "throws AppError" --> ERR
```

### Every request passes, in this order

1. `helmet`: security headers. Turnstile is allowed only when it is configured.
2. `forceHttps` (`middleware/https.js`): on an https site, plain pages redirect and plain writes are refused.
3. `allowFrontend` (`config/cors.js`): only `APP_ORIGIN` may call from a browser.
4. For `/api`: `Cache-Control: no-store`.
5. `express.json` up to 50 KB, `cookieParser`, `sameOrigin` (`middleware/auth.js`, protection against cross-site writes).
6. `/api` routes, then a 404 `NOT_FOUND` for unknown API addresses.
7. With `--frontend`: compressed static files, then `index.html`, with status 404 unless `config/pages.js` knows the address.
8. `errorHandler` (`middleware/errors.js`): one JSON shape for every error.

### Routes, controllers and services

An arrow means "imports". Generated from the code. The middleware of each single route is left out here and listed in the [API map](#6-api-map).

```mermaid
flowchart LR
  subgraph g_backend_src_app_js_["src"]
    app_js["app.js"]
    socket_js["socket.js"]
  end
  subgraph g_backend_src_app_jsroutes["routes"]
    routes_index_js["index.js"]
    routes_admin_js["admin.js"]
    routes_auth_js["auth.js"]
    routes_orders_js["orders.js"]
    routes_payments_js["payments.js"]
    routes_shopAdmin_js["shopAdmin.js"]
    routes_shops_js["shops.js"]
  end
  subgraph g_backend_src_app_jsconfig["config"]
    config_cors_js["cors.js"]
    config_pages_js["pages.js"]
  end
  subgraph g_backend_src_app_jsmiddleware["middleware"]
    middleware_auth_js["auth.js"]
    middleware_errors_js["errors.js"]
    middleware_https_js["https.js"]
    middleware_turnstile_js["turnstile.js"]
  end
  subgraph g_backend_src_app_jscontrollers["controllers"]
    controllers_visits_controller_js["visits.controller.js"]
    controllers_admin_controller_js["admin.controller.js"]
    controllers_payments_controller_js["payments.controller.js"]
    controllers_auth_controller_js["auth.controller.js"]
    controllers_orders_controller_js["orders.controller.js"]
    controllers_shopAdmin_controller_js["shopAdmin.controller.js"]
    controllers_shops_controller_js["shops.controller.js"]
  end
  subgraph g_backend_src_app_jsservices["services"]
    services_visit_service_js["visit.service.js"]
    services_admin_service_js["admin.service.js"]
    services_adminOrders_service_js["adminOrders.service.js"]
    services_shopRequest_service_js["shopRequest.service.js"]
    services_order_service_js["order.service.js"]
    services_orderView_service_js["orderView.service.js"]
    services_paymentHistory_service_js["paymentHistory.service.js"]
    services_payment_service_js["payment.service.js"]
    services_razorpay_service_js["razorpay.service.js"]
    services_auth_service_js["auth.service.js"]
    services_receipt_service_js["receipt.service.js"]
    services_transition_service_js["transition.service.js"]
    services_collection_service_js["collection.service.js"]
    services_shop_service_js["shop.service.js"]
  end
  app_js --> config_cors_js
  app_js --> config_pages_js
  app_js --> middleware_auth_js
  app_js --> middleware_errors_js
  app_js --> middleware_https_js
  app_js --> middleware_turnstile_js
  app_js --> routes_index_js
  routes_index_js --> controllers_visits_controller_js
  controllers_visits_controller_js --> services_visit_service_js
  routes_index_js --> routes_admin_js
  routes_admin_js --> controllers_admin_controller_js
  controllers_admin_controller_js --> services_admin_service_js
  controllers_admin_controller_js --> services_adminOrders_service_js
  controllers_admin_controller_js --> services_shopRequest_service_js
  routes_admin_js --> controllers_payments_controller_js
  controllers_payments_controller_js --> services_order_service_js
  controllers_payments_controller_js --> services_orderView_service_js
  controllers_payments_controller_js --> services_paymentHistory_service_js
  controllers_payments_controller_js --> services_payment_service_js
  controllers_payments_controller_js --> services_razorpay_service_js
  routes_admin_js --> controllers_visits_controller_js
  routes_index_js --> routes_auth_js
  routes_auth_js --> controllers_auth_controller_js
  controllers_auth_controller_js --> middleware_auth_js
  controllers_auth_controller_js --> services_auth_service_js
  controllers_auth_controller_js --> socket_js
  controllers_auth_controller_js --> services_shopRequest_service_js
  routes_index_js --> routes_orders_js
  routes_orders_js --> controllers_orders_controller_js
  controllers_orders_controller_js --> services_order_service_js
  controllers_orders_controller_js --> services_orderView_service_js
  controllers_orders_controller_js --> services_receipt_service_js
  controllers_orders_controller_js --> services_payment_service_js
  controllers_orders_controller_js --> services_transition_service_js
  routes_orders_js --> controllers_payments_controller_js
  routes_index_js --> routes_payments_js
  routes_payments_js --> controllers_payments_controller_js
  routes_index_js --> routes_shopAdmin_js
  routes_shopAdmin_js --> controllers_payments_controller_js
  routes_shopAdmin_js --> controllers_shopAdmin_controller_js
  controllers_shopAdmin_controller_js --> services_collection_service_js
  controllers_shopAdmin_controller_js --> services_order_service_js
  controllers_shopAdmin_controller_js --> services_orderView_service_js
  controllers_shopAdmin_controller_js --> services_shop_service_js
  controllers_shopAdmin_controller_js --> services_transition_service_js
  routes_index_js --> routes_shops_js
  routes_shops_js --> controllers_shops_controller_js
  controllers_shops_controller_js --> services_shop_service_js
```

### Services, models and helpers

```mermaid
flowchart LR
  subgraph g_backend_src_services_payment_service_jsservices["services"]
    services_payment_service_js["payment.service.js"]
    services_paymentHistory_service_js["paymentHistory.service.js"]
    services_razorpay_service_js["razorpay.service.js"]
    services_admin_service_js["admin.service.js"]
    services_adminOrders_service_js["adminOrders.service.js"]
    services_auth_service_js["auth.service.js"]
    services_collection_service_js["collection.service.js"]
    services_order_service_js["order.service.js"]
    services_orderView_service_js["orderView.service.js"]
    services_pdf_service_js["pdf.service.js"]
    services_pricing_service_js["pricing.service.js"]
    services_receipt_service_js["receipt.service.js"]
    services_scan_service_js["scan.service.js"]
    services_shop_service_js["shop.service.js"]
    services_shopRequest_service_js["shopRequest.service.js"]
    services_storage_local_js["storage.local.js"]
    services_storage_service_js["storage.service.js"]
    services_transition_service_js["transition.service.js"]
    services_visit_service_js["visit.service.js"]
    services_pdf_worker_js["pdf.worker.js"]
    services_password_worker_js["password.worker.js"]
  end
  subgraph g_backend_src_services_payment_service_js_["src"]
    socket_js["socket.js"]
  end
  subgraph g_backend_src_services_payment_service_jsmiddleware["middleware"]
    middleware_auth_js["auth.js"]
  end
  subgraph g_backend_src_services_payment_service_jsscripts["scripts"]
    scripts_cleanup_js["cleanup.js"]
  end
  subgraph g_backend_src_services_payment_service_jsmodels["models"]
    models_Order_js["Order.js"]
    models_Payment_js["Payment.js"]
    models_User_js["User.js"]
    models_RevokedSession_js["RevokedSession.js"]
    models_Shop_js["Shop.js"]
    models_ShopRequest_js["ShopRequest.js"]
    models_PageVisit_js["PageVisit.js"]
  end
  services_payment_service_js --> models_Order_js
  services_payment_service_js --> models_Payment_js
  services_payment_service_js --> models_User_js
  services_payment_service_js --> socket_js
  socket_js --> middleware_auth_js
  middleware_auth_js --> models_RevokedSession_js
  middleware_auth_js --> models_User_js
  socket_js --> models_Shop_js
  services_payment_service_js --> services_order_service_js
  services_order_service_js --> models_Order_js
  services_order_service_js --> models_Shop_js
  services_order_service_js --> models_User_js
  services_order_service_js --> socket_js
  services_order_service_js --> services_pdf_service_js
  services_pdf_service_js --> services_pdf_worker_js
  services_order_service_js --> services_scan_service_js
  services_order_service_js --> services_pricing_service_js
  services_order_service_js --> services_storage_service_js
  services_storage_service_js --> services_storage_local_js
  services_payment_service_js --> services_razorpay_service_js
  services_paymentHistory_service_js --> models_Payment_js
  services_paymentHistory_service_js --> models_User_js
  services_paymentHistory_service_js --> services_order_service_js
  services_admin_service_js --> models_Shop_js
  services_admin_service_js --> models_User_js
  services_admin_service_js --> services_auth_service_js
  services_auth_service_js --> models_ShopRequest_js
  services_auth_service_js --> models_User_js
  services_auth_service_js --> socket_js
  services_auth_service_js --> services_password_worker_js
  services_admin_service_js --> services_order_service_js
  services_admin_service_js --> services_shop_service_js
  services_shop_service_js --> models_Shop_js
  services_shop_service_js --> socket_js
  services_admin_service_js --> socket_js
  services_adminOrders_service_js --> models_Order_js
  services_adminOrders_service_js --> models_Shop_js
  services_adminOrders_service_js --> models_User_js
  services_adminOrders_service_js --> services_order_service_js
  services_collection_service_js --> models_Order_js
  services_orderView_service_js --> models_Order_js
  services_orderView_service_js --> models_Shop_js
  services_orderView_service_js --> services_payment_service_js
  services_shopRequest_service_js --> models_Shop_js
  services_shopRequest_service_js --> models_ShopRequest_js
  services_shopRequest_service_js --> models_User_js
  services_shopRequest_service_js --> socket_js
  services_shopRequest_service_js --> services_auth_service_js
  services_shopRequest_service_js --> services_shop_service_js
  services_transition_service_js --> models_Order_js
  services_transition_service_js --> models_Shop_js
  services_transition_service_js --> models_User_js
  services_transition_service_js --> socket_js
  services_transition_service_js --> services_order_service_js
  services_transition_service_js --> services_payment_service_js
  services_transition_service_js --> services_storage_service_js
  services_visit_service_js --> models_PageVisit_js
  scripts_cleanup_js --> models_Order_js
  scripts_cleanup_js --> services_transition_service_js
```

### Middleware

| File           | Function                                                                | Used by                                                            |
| -------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `auth.js`      | `requireSession`                                                        | `/auth/me`, `/auth/password`: also works with a temporary password |
| `auth.js`      | `requireAuth`, `requireRole`                                            | All shop, order and admin routes                                   |
| `auth.js`      | `setSession`, `clearSession`, `revokeSession`                           | `auth.controller.js`                                               |
| `auth.js`      | `verifySession`, `assertOwnPassword`                                    | `requireAuth` and `socket.js`                                      |
| `auth.js`      | `sameOrigin`                                                            | `app.js`                                                           |
| `limits.js`    | 7 limiters, in memory                                                   | See the API map                                                    |
| `upload.js`    | `uploadPdfField`: one file up to 10 MB, 3 at once per user, 12 in total | `POST /orders`                                                     |
| `honeypot.js`  | `honeypot`: refuses a filled hidden field                               | Both sign-up routes                                                |
| `turnstile.js` | `turnstile`: asks Cloudflare, off without a key                         | Both sign-up routes                                                |
| `https.js`     | `forceHttps`                                                            | `app.js`                                                           |
| `errors.js`    | `errorHandler`                                                          | `app.js`                                                           |

### Live events

| Event           | Sent by                                                                                           | Goes to                                  | The browser then                                                    |
| --------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------- |
| `order:changed` | `emitOrderChanged` from `order.service.js`, `transition.service.js`                               | Rooms `user:<student>` and `shop:<shop>` | Refetches `orders`, `shop-queue`; a student sees "ready to collect" |
| `shop:changed`  | `emitShopChanged` from the shop, admin and shop request services, and after every `order:changed` | Room `shops`: every logged-in user       | Refetches `shops`, `orders`, `shop`                                 |

The server picks the rooms from the session. `disconnectUser` and `disconnectSession` close connections after a block, move, password change or logout, and a timer closes them when the session expires.

## 5. Database

Seven collections, defined with Mongoose in `backend/src/models/`.

```mermaid
erDiagram
  SHOP ||--o{ USER : "shopId, shopkeepers only"
  ORDER ||--o| PAYMENT : "paid online"
  SHOP ||--o{ PAYMENT : receives
  USER ||--o{ ORDER : "studentId"
  SHOP ||--o{ ORDER : "shopId"
  SHOPREQUEST |o..o| SHOP : "approval creates"
  SHOPREQUEST |o..o| USER : "approval creates"
  USER |o..o{ REVOKEDSESSION : "by session hash only, no stored link"

  USER {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash "never selected by default"
    string role "student, shopkeeper, admin"
    ObjectId shopId FK "required for shopkeepers"
    number activeOrderCount "0 to 3"
    string status "active, suspended, deactivated"
    number tokenVersion "raising it ends all sessions"
    boolean mustChangePassword
  }
  SHOP {
    ObjectId _id PK
    string name
    string location
    boolean isOpen
    boolean closedByAdmin
    number maxWaitingOrders
    number waitingCount "pending and printing"
    number nextTokenNumber
    number avgMinutesPerOrder
    object pricing "bwPerPagePaise, colorPerPagePaise"
    object supports "color, duplex"
  }
  ORDER {
    ObjectId _id PK
    ObjectId studentId FK
    ObjectId shopId FK
    string requestId "idempotency key"
    number tokenNumber
    string status "7 values"
    object file "publicId, originalName, mimeType, bytes, deletedAt"
    number pageCount
    number copies
    object options "colorMode, sides"
    number unitPricePaise
    number totalPricePaise
    object shopSnapshot "name, location"
    string paymentStatus "unpaid, paid, refunded"
    string paymentMethod "counter, online"
    date paidAt
    string rejectionReason
    string collectionCode UK "QR content"
    date qrVerifiedAt
    boolean expired
    date endedAt
    array statusHistory "status, at, by"
  }
  PAYMENT {
    ObjectId _id PK
    ObjectId orderId FK "one payment per order"
    ObjectId studentId FK
    ObjectId shopId FK
    array shopkeeperIds
    number tokenNumber
    number amountPaise
    string currency
    string status "pending, successful, failed, refunded"
    string method
    boolean testMode
    string razorpayOrderId UK
    string razorpayPaymentId UK
    string razorpaySignature "hidden"
    date transactionDate
    object verification "source, at"
    object failure
    object refund
  }
  SHOPREQUEST {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash
    string shopName
    string location
    object pricing
    string status "pending, declined"
    date declinedAt "deleted 30 days later"
  }
  REVOKEDSESSION {
    string _id PK "SHA-256 of the token"
    date expiresAt "deleted at this time"
  }
  PAGEVISIT {
    ObjectId _id PK
    string day "campus date"
    string page "address pattern or event"
    number count
  }
```

`User`, `Shop`, `Order`, `Payment` and `ShopRequest` also have `createdAt` and `updatedAt`.

### Indexes

| Collection       | Index                                                          | Why                             |
| ---------------- | -------------------------------------------------------------- | ------------------------------- |
| `User`           | `email` unique                                                 | One account per email           |
| `Shop`           | `isOpen, location`                                             | Shop list                       |
| `Order`          | `shopId, tokenNumber` unique                                   | No duplicate token              |
| `Order`          | `studentId, requestId` unique                                  | A double click makes one order  |
| `Order`          | `collectionCode` unique                                        | QR lookup                       |
| `Order`          | `shopId, status, createdAt`; `shopId, endedAt`                 | Queue and finished orders       |
| `Order`          | `studentId, createdAt`; `createdAt`                            | My orders; the admin's list     |
| `Payment`        | `orderId`, `razorpayOrderId`, `razorpayPaymentId`, each unique | No duplicate payment            |
| `Payment`        | `shopId, transactionDate`; `transactionDate`                   | History of a shop; of all shops |
| `ShopRequest`    | `email` unique; `declinedAt` expires after 30 days             | One request per email           |
| `RevokedSession` | `expiresAt` expires at that time                               | Removes itself                  |
| `PageVisit`      | `day, page` unique                                             | One counter per page and day    |

### Which code uses which collection

| Model            | Services                                                                                                                                                                                  | Other files                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `Payment`        | `payment.service.js`, `paymentHistory.service.js`                                                                                                                                         | `config/db.js`, `validators.js`                                          |
| `Order`          | `payment.service.js`, `adminOrders.service.js`, `collection.service.js`, `order.service.js`, `orderView.service.js`, `transition.service.js`                                              | `config/db.js`, `scripts/cleanup.js`, `validators.js`                    |
| `PageVisit`      | `visit.service.js`                                                                                                                                                                        | `config/db.js`                                                           |
| `RevokedSession` | -                                                                                                                                                                                         | `config/db.js`, `middleware/auth.js`                                     |
| `Shop`           | `admin.service.js`, `adminOrders.service.js`, `order.service.js`, `orderView.service.js`, `shop.service.js`, `shopRequest.service.js`, `transition.service.js`                            | `config/db.js`, `scripts/seed.js`, `socket.js`                           |
| `ShopRequest`    | `auth.service.js`, `shopRequest.service.js`                                                                                                                                               | `config/db.js`                                                           |
| `User`           | `payment.service.js`, `paymentHistory.service.js`, `admin.service.js`, `adminOrders.service.js`, `auth.service.js`, `order.service.js`, `shopRequest.service.js`, `transition.service.js` | `config/db.js`, `middleware/auth.js`, `scripts/seed.js`, `validators.js` |

Every request with a session also reads `User` and `RevokedSession` in `verifySession`.

### Transactions and guards

| Where                                       | Changes together                                                                        |
| ------------------------------------------- | --------------------------------------------------------------------------------------- |
| `createOrder` (`order.service.js`)          | Shop place and token, the student's active count (limit 3), the new order               |
| `move` (`transition.service.js`)            | Order status and history, `waitingCount` and `activeOrderCount` when the place is freed |
| `approveRequest` (`shopRequest.service.js`) | Deletes the request, creates the shop and the shopkeeper                                |

Each transition repeats the expected status in its query, so of two simultaneous changes only one succeeds.

## 6. API map

All addresses start with `/api`. "Session" means `requireAuth`, and a role means `requireRole` too. Every body is checked by the named Zod schema in `validators.js`.

**The 46 endpoints and who calls them**

### Accounts: `routes/auth.js` to `auth.controller.js`

| Endpoint                   | Called from                                                    | Checks, in order                                                           | Controller and service                           | Database                                                       |
| -------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------- |
| `POST /auth/register`      | `RegisterForm.jsx` through `AuthProvider.register`             | `signUpLimiter`, `loginLimiter`, `honeypot`, `registerSchema`, `turnstile` | `register` → `registerStudent` → `createUser`    | `User.create`                                                  |
| `POST /auth/register-shop` | `RegisterShopForm.jsx`, direct `api()` call                    | The same with `registerShopSchema`                                         | `registerShop` → `requestShop`                   | `User.exists`, `ShopRequest.deleteOne`, `ShopRequest.create`   |
| `POST /auth/login`         | `LoginPage.jsx` through `AuthProvider.login`                   | `loginNetworkLimiter`, `loginLimiter`, `loginSchema`                       | `login` → `auth.service.login`                   | `User.findOne`, then `ShopRequest.findOne` if there is no user |
| `POST /auth/logout`        | `AccountMenu.jsx` through `AuthProvider.logout`                | None: also works after the session ended                                   | `logout` → `revokeSession`, `disconnectSession`  | `RevokedSession.updateOne` (upsert)                            |
| `GET /auth/me`             | `AuthProvider`, once at start                                  | `requireSession`                                                           | `me` → `getUser`                                 | `User.findById`                                                |
| `POST /auth/password`      | `ChangePasswordPage.jsx` through `AuthProvider.changePassword` | `requireSession`, `passwordLimiter`, `passwordSchema`                      | `changePassword` → `auth.service.changePassword` | `User.findById`, `User.findOneAndUpdate`                       |

### Shops for students: `routes/shops.js` to `shops.controller.js`

| Endpoint         | Called from                    | Checks  | Controller and service | Database        |
| ---------------- | ------------------------------ | ------- | ---------------------- | --------------- |
| `GET /shops`     | `useShops` → `ShopsPage.jsx`   | Session | `list` → `listShops`   | `Shop.find`     |
| `GET /shops/:id` | `useShop` → `NewOrderPage.jsx` | Session | `getOne` → `getShop`   | `Shop.findById` |

### Orders: `routes/orders.js` to `orders.controller.js`

| Endpoint                          | Called from                                                                       | Checks, in order                                                         | Controller and service                          | Database and files                                                                             |
| --------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `POST /orders`                    | `usePlaceOrder` → `NewOrderPage.jsx`, with `uploadOrder`                          | Session, student, `uploadLimiter`, `uploadPdfField`, `createOrderSchema` | `create` → `createOrder`, `toOrderView`         | `Order.findOne`; file stored; transaction on `Shop`, `User`, `Order`                           |
| `GET /orders/my`                  | `useMyOrders` → `MyOrdersPage.jsx`                                                | Session, student, `myOrdersQuery`                                        | `listMine` → `listMyOrders`                     | `Order.find`                                                                                   |
| `GET /orders/:id`                 | `useOrder` → `OrderPage.jsx`, `OrderPanel.jsx`; `usePreviewFile`                  | Session, student or shopkeeper                                           | `getOne` → `findOwnedOrder`, `toOrderView`      | `Order.findOne`; while waiting `Order.countDocuments`, `Shop.findById`; when ready the QR code |
| `PATCH /orders/:id/cancel`        | `useCancelOrder` → `OrderPage.jsx`                                                | Session, student                                                         | `cancel` → `changeStatus`                       | Transaction on `Order`, `Shop`, `User`; file deleted                                           |
| `GET /payments/my`                | `usePayments` → `student/PaymentsPage.jsx`                                        | Session, student, `myPaymentsQuery`                                      | `payments.controller.listMine` → `listPayments` | `Payment.find`                                                                                 |
| `GET /payments/my/summary`        | `usePaymentSummary` → `student/PaymentsPage.jsx`                                  | The same                                                                 | `summaryMine` → `paymentSummary`                | `Payment.aggregate`                                                                            |
| `POST /orders/:id/payment`        | `usePayOnline` → `PayOnline.jsx`, on `OrderPage.jsx` and `OrderCard.jsx`          | Session, student, `paymentLimiter`                                       | `payments.controller.start` → `startPayment`    | `Payment.create`, `Payment.findOne`                                                            |
| `POST /orders/:id/payment/verify` | `usePayOnline`, after paying                                                      | The same with `verifyPaymentSchema`                                      | `verify` → `verifyPayment`                      | Transaction on `Payment` and `Order`                                                           |
| `POST /orders/:id/payment/check`  | `usePayOnline`, after closing the window                                          | Session, student, `paymentLimiter`                                       | `check` → `checkPayment`                        | Transaction on `Payment` and `Order`                                                           |
| `GET /orders/:id/receipt`         | `useReceipt` → `ReceiptPage.jsx`                                                  | Session, student or shopkeeper                                           | `receipt` → `findOwnedOrder`, `toReceipt`       | `Order.findOne`                                                                                |
| `GET /orders/:id/receipt.pdf`     | Link in `ReceiptPage.jsx`, `receiptPdfUrl`                                        | Session, student or shopkeeper, `fileLimiter`                            | `receiptPdf` → `toReceipt`, `buildReceiptPdf`   | `Order.findOne`                                                                                |
| `GET /orders/:id/file`            | `usePreviewFile` (new tab), `useDownloadFile` (`?download=1`) → `FileButtons.jsx` | Session, student or shopkeeper, `fileLimiter`                            | `file` → `openOrderFile`                        | `Order.findOne`; stream from storage                                                           |

### The shopkeeper's shop: `routes/shopAdmin.js` to `shopAdmin.controller.js`

All need a session and the shopkeeper role. The shop comes from the session, never from the address.

| Endpoint                        | Called from                                                                                      | Schema               | Controller and service                                           | Database                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| `GET /shop`                     | `useOwnShop` → `AppLayout.jsx`, `QueuePage.jsx`, `SettingsPage.jsx`                              | -                    | `getShop` → `shop.service.getShop`                               | `Shop.findById`                                                   |
| `PATCH /shop`                   | `useUpdateShop` → `SettingsPage.jsx`                                                             | `shopSettingsSchema` | `updateShop` → `shop.service.updateShop`                         | `Shop.findOneAndUpdate`                                           |
| `GET /shop/orders`              | `useShopOrders` → `QueuePage.jsx`; `useFindForCollection` (`?token=`) → `CollectPage.jsx`        | `shopOrdersQuery`    | `listOrders` → `listShopOrders`                                  | `Order.find`, 3 × `Order.countDocuments`; with search `User.find` |
| `GET /shop/payments`            | `usePayments` → `PaymentsPage.jsx`                                                               | `shopPaymentsQuery`  | `listForShop` → `listPayments`                                   | `Payment.find`; with search `User.find`                           |
| `GET /shop/payments/summary`    | `usePaymentSummary` → `PaymentsPage.jsx`                                                         | `shopPaymentsQuery`  | `summaryForShop` → `paymentSummary`                              | `Payment.aggregate`                                               |
| `POST /shop/orders/verify-qr`   | `useFindForCollection` → `CollectPage.jsx`                                                       | `verifyQrSchema`     | `verifyQr` → `verifyCode`                                        | `Order.findOne`, `Order.updateOne` (`qrVerifiedAt`)               |
| `PATCH /shop/orders/:id/status` | `useUpdateStatus` → `NextStep.jsx`, `OrderPanel.jsx`, `RejectModal.jsx`, `ConfirmCollection.jsx` | `statusSchema`       | `updateStatus` → `changeStatus`, `findOwnedOrder`, `toOrderView` | Transaction on `Order`, and `Shop`, `User` if a place is freed    |

### Admin: `routes/admin.js` to `admin.controller.js`

All need a session and the admin role.

| Endpoint                                     | Called from                                                | Schema                 | Service                                      | Database                                     |
| -------------------------------------------- | ---------------------------------------------------------- | ---------------------- | -------------------------------------------- | -------------------------------------------- |
| `GET /admin/shops`                           | `useAdminShops` → `AdminPage.jsx`, `AdminOrdersPage.jsx`   | -                      | `listShopsWithKeepers`                       | `Shop.find`, `User.find`                     |
| `POST /admin/shops`                          | `useAddShop` → `AdminModals.jsx`                           | `newShopSchema`        | `createShop`                                 | `Shop.create`                                |
| `PATCH /admin/shops/:id`                     | `useUpdateAnyShop` → `AdminModals.jsx`, `ManageModals.jsx` | `adminShopSchema`      | `updateShop` → `shop.service.updateShop`     | `Shop.findOneAndUpdate`                      |
| `POST /admin/shopkeepers`                    | `useAddShopkeeper` → `AdminModals.jsx`                     | `newShopkeeperSchema`  | `createShopkeeper` → `createUser`            | `Shop.exists`, `User.create`                 |
| `POST /admin/shopkeepers/:id/reset-password` | `useResetPassword` → `AdminModals.jsx`                     | -                      | `resetShopkeeperPassword`                    | `User.findOneAndUpdate`                      |
| `PATCH /admin/shopkeepers/:id/shop`          | `useMoveShopkeeper` → `ManageModals.jsx`                   | `moveShopkeeperSchema` | `moveShopkeeper`                             | `Shop.exists`, `User.findOneAndUpdate`       |
| `GET /admin/users`                           | `useUsers` → `PeoplePage.jsx`                              | `usersQuery`           | `listUsers`                                  | `User.find` with the shop name               |
| `PATCH /admin/users/:id/status`              | `useSetAccountStatus` → `ManageModals.jsx`                 | `accountStatusSchema`  | `setAccountStatus`                           | `User.findOneAndUpdate`                      |
| `GET /admin/shop-requests`                   | `useShopRequests` → `ShopRequests.jsx`                     | -                      | `listRequests`                               | `ShopRequest.find`                           |
| `POST /admin/shop-requests/:id/approve`      | `useDecideRequest` → `ShopRequests.jsx`                    | -                      | `approveRequest`                             | Transaction on `ShopRequest`, `Shop`, `User` |
| `POST /admin/shop-requests/:id/decline`      | `useDecideRequest` → `ShopRequests.jsx`                    | -                      | `declineRequest`                             | `ShopRequest.findOneAndUpdate`               |
| `GET /admin/orders`                          | `useAdminOrders` → `AdminOrdersPage.jsx`                   | `adminOrdersQuery`     | `adminOrders.service.listOrders`             | `Order.find`; with search `User.find`        |
| `GET /admin/orders/summary`                  | `useOrderSummary` → `AdminOrdersPage.jsx`                  | `orderSummaryQuery`    | `adminOrders.service.summary`                | `Order.aggregate`, `Shop.find`               |
| `GET /admin/payments`                        | `usePayments` → `AdminPaymentsPage.jsx`                    | `adminPaymentsQuery`   | `listPayments`                               | `Payment.find`; with search `User.find`      |
| `GET /admin/payments/summary`                | `usePaymentSummary` → `AdminPaymentsPage.jsx`              | `adminPaymentsQuery`   | `paymentSummary`                             | `Payment.aggregate`                          |
| `GET /admin/visits`                          | `useVisits` → `VisitSummary.jsx`                           | -                      | `visits.controller.summary` → `visitSummary` | `PageVisit.find`                             |

### Open to everyone: `routes/index.js`

| Endpoint                 | Called from                                                                               | Checks                        | Controller and service                                 | Database                             |
| ------------------------ | ----------------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------ | ------------------------------------ |
| `GET /health`            | No frontend code: it is for the host                                                      | -                             | Inline answer                                          | None                                 |
| `POST /payments/webhook` | Razorpay. Set up in `app.js`, before the JSON parser                                      | Signature of the raw body     | `webhook` → `handleEvent`                              | Transaction on `Payment` and `Order` |
| `POST /visits`           | `useVisitCounter` → `RootLayout.jsx`; `countEvent` → `SignUpLink.jsx`, `RegisterForm.jsx` | `visitLimiter`, `visitSchema` | `visits.controller.count` → `countVisit`, `countEvent` | `PageVisit.updateOne` (upsert)       |

### Limits

| Limiter               | Allows             | Counted per                                 |
| --------------------- | ------------------ | ------------------------------------------- |
| `paymentLimiter`      | 40 in 10 minutes   | User                                        |
| `loginNetworkLimiter` | 300 in 15 minutes  | Network address                             |
| `loginLimiter`        | 10 in 15 minutes   | Network address and email, sign-up included |
| `signUpLimiter`       | 60 in an hour      | Network address                             |
| `passwordLimiter`     | 10 in 15 minutes   | User                                        |
| `uploadLimiter`       | 15 in 10 minutes   | User                                        |
| `fileLimiter`         | 200 in 10 minutes  | User, files and receipt PDFs together       |
| `visitLimiter`        | 1000 in 10 minutes | Network address                             |

### Request and response

```mermaid
sequenceDiagram
  participant C as Component
  participant H as Hook with TanStack Query
  participant A as services/api.js
  participant E as app.js and middleware
  participant K as Controller
  participant S as Service
  participant D as MongoDB
  C->>H: useOrder(id)
  H->>A: api("/orders/" + id)
  A->>E: GET /api/orders/:id with cookie "session"
  E->>D: verifySession reads User and RevokedSession
  alt No valid session
    E-->>A: 401 UNAUTHENTICATED
    A->>A: onSessionEnd empties the user
    A-->>H: throws ApiError
  else Allowed
    E->>K: getOne(req, res)
    K->>S: findOwnedOrder(id, user)
    S->>D: Order.findOne with ownerFilter
    D-->>S: order or nothing
    S-->>K: order, or AppError 404
    K->>S: toOrderView(order, user)
    K-->>A: JSON { order }
    A-->>H: data
    H-->>C: render
  end
```

## 7. Accounts, sessions and roles

```mermaid
sequenceDiagram
  actor P as Person
  participant F as LoginPage or RegisterForm
  participant X as AuthProvider
  participant M as limits, honeypot, validate, turnstile
  participant C as auth.controller.js
  participant S as auth.service.js
  participant W as password.worker.js
  participant D as MongoDB
  P->>F: Enter details
  alt Sign up as a student
    F->>X: register(body)
    X->>M: POST /api/auth/register
    M->>C: register
    C->>S: registerStudent
    S->>W: hashSync, cost 12
    S->>D: User.create, role is always student
  else Log in
    F->>X: login(body)
    X->>M: POST /api/auth/login
    M->>C: login
    C->>S: login
    S->>D: User.findOne, else ShopRequest.findOne
    S->>W: compareSync, a dummy hash for unknown emails
    Note over S: 401 wrong, 403 blocked, 403 shop pending or declined
  end
  C->>C: setSession signs a JWT for 8 hours, HS256
  C-->>X: { user } and cookie "session", httpOnly, sameSite lax
  X->>X: setUser clears the cache of the previous person
  X-->>P: GuestRoute opens the home of the role
```

**What the token holds:** the user id (`sub`), the `tokenVersion` (`v`), a random id and the expiry. Role, shop and account status are read from the database on every request.

```mermaid
flowchart TD
  R["Request with cookie session"] --> J{"JWT valid and not expired?"}
  J -- no --> U["401 UNAUTHENTICATED"]
  J -- yes --> Q["Read User and RevokedSession"]
  Q --> O{"User exists, not logged out,<br/>active, same tokenVersion?"}
  O -- no --> U
  O -- yes --> T{"mustChangePassword?"}
  T -- "yes, on requireAuth" --> P["403 PASSWORD_CHANGE_REQUIRED"]
  T -- "no, or requireSession" --> L{"Role allowed by requireRole?"}
  L -- no --> F["403 FORBIDDEN"]
  L -- yes --> W{"Own order or own shop?<br/>ownerFilter, session shopId"}
  W -- no --> N["404 NOT_FOUND"]
  W -- yes --> OK["Controller runs"]
```

| Event                                   | What ends                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------- |
| Log out                                 | That session: its hash goes into `RevokedSession`                               |
| Password changed, or reset by the admin | Every session: `tokenVersion` goes up. The person who changed it gets a new one |
| Account blocked, removed or moved       | Every session                                                                   |
| 8 hours                                 | The token and the live connection                                               |

**A shop's account** starts differently. `POST /auth/register-shop` stores a `ShopRequest` with a hashed password and gives no session. `approveRequest` creates the closed shop and the shopkeeper. Until then, a login with the right password answers `SHOP_PENDING` or `SHOP_DECLINED`.

**An admin** can only be created by `scripts/seed.js` or directly in the database.

### Who may do what

| Action                                   | Guest | Student | Shopkeeper      | Admin |
| ---------------------------------------- | ----- | ------- | --------------- | ----- |
| Public pages, sign-up, login             | Yes   | Pages   | Pages           | Pages |
| `GET /shops`, `GET /shops/:id`           | -     | Yes     | Yes             | Yes   |
| Place and cancel orders, list own orders | -     | Own     | -               | -     |
| Order, file and receipt                  | -     | Own     | Of the own shop | -     |
| Queue, status, QR check, shop settings   | -     | -       | Own shop        | -     |
| Shops, people, requests, totals, visits  | -     | -       | -               | Yes   |

The frontend guard `ProtectedRoute` only chooses screens. The server repeats every check.

## 8. External services

| Service              | Code                                                                   | State                                                                                                  |
| -------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| MongoDB              | `config/db.js`, `models/*`                                             | Required                                                                                               |
| Cloudinary           | `services/storage.service.js`, with `CLOUDINARY_URL`                   | Required, unless `STORAGE_DRIVER=local`, which production refuses                                      |
| Cloudflare Turnstile | `middleware/turnstile.js`, `pages/auth/Turnstile.jsx`                  | Optional. Needs `TURNSTILE_SECRET_KEY` and `VITE_TURNSTILE_SITE_KEY` together                          |
| ClamAV               | `services/scan.service.js`                                             | Optional with `CLAMAV_HOST`. When set and unreachable, uploads are refused                             |
| Render               | `RENDER_EXTERNAL_URL` in `site.plugin.js`, `trust proxy` in `app.js`   | Documented host. There is no `render.yaml`                                                             |
| Razorpay             | `services/razorpay.service.js` and `frontend/src/services/razorpay.js` | Optional. Needs `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and, in production, `RAZORPAY_WEBHOOK_SECRET` |
| Email, SMS           | -                                                                      | Not present                                                                                            |
| Outside analytics    | -                                                                      | Not present. Visits are counted in the own `PageVisit` collection                                      |

### Environment

| Variable                                                                   | Read in                                         |
| -------------------------------------------------------------------------- | ----------------------------------------------- |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`        | `config/env.js`, `services/razorpay.service.js` |
| `NODE_ENV`, `PORT`, `APP_ORIGIN`, `MONGODB_URI`, `JWT_SECRET`              | `config/env.js`, then where they are needed     |
| `CLOUDINARY_URL`, `STORAGE_DRIVER`                                         | `config/env.js`, `storage.service.js`           |
| `TURNSTILE_SECRET_KEY`                                                     | `middleware/turnstile.js`                       |
| `CLAMAV_HOST`, `CLAMAV_PORT`                                               | `scan.service.js`                               |
| `ORDER_EXPIRY_DAYS`                                                        | `scripts/cleanup.js`                            |
| `SEED_STUDENT_PASSWORD`, `SEED_SHOPKEEPER_PASSWORD`, `SEED_ADMIN_PASSWORD` | `scripts/seed.js`                               |
| `VITE_API_URL`                                                             | `frontend/src/config/api.js`                    |
| `VITE_SITE_URL`                                                            | `frontend/site.plugin.js`                       |
| `VITE_CONTACT_EMAIL`                                                       | `pages/public/LegalPage.jsx`                    |
| `VITE_TURNSTILE_SITE_KEY`                                                  | `pages/auth/useBotCheck.jsx`, `PrivacyPage.jsx` |

`VITE_` values end up in the browser, so none of them may be secret.

## 9. Data flow

From choosing a file to the receipt:

```mermaid
sequenceDiagram
  actor S as Student
  participant N as NewOrderPage.jsx
  participant A as api.js uploadOrder
  participant O as order.service.js
  participant I as pdf and scan services
  participant F as storage.service.js
  participant D as MongoDB
  participant L as socket.js
  participant T as shopAdmin routes and services
  participant Q as QueuePage and CollectPage
  actor K as Shopkeeper
  S->>N: Choose file and options
  N->>N: checkFile, countPages, estimate
  N->>A: file, options, Idempotency-Key
  A->>O: POST /api/orders after session, limits, upload, validation
  O->>D: Same requestId already saved?
  O->>I: inspectFile, then scanFile
  O->>F: uploadPdf
  O->>D: Transaction: place and token, limit of 3, order with price
  Note over O,F: If this fails, the stored file is deleted
  O->>L: emitOrderChanged
  L-->>Q: order:changed
  Q->>T: Refetch GET /api/shop/orders
  T->>D: listShopOrders
  O-->>N: 201 with token and queue position
  K->>Q: Start printing, then Mark ready
  Q->>T: PATCH /api/shop/orders/:id/status
  T->>D: changeStatus: transaction
  T->>L: emitOrderChanged
  L-->>S: "Token is ready to collect"
  S->>K: Show QR code from CollectionQr.jsx
  K->>Q: Scan it
  Q->>T: POST /api/shop/orders/verify-qr
  T->>D: verifyCode
  K->>Q: Compare, tick payment, confirm
  Q->>T: PATCH status collected, paymentReceived
  T->>D: changeStatus: transaction
  T->>F: After the commit, deleteOrderFile
  T->>L: emitOrderChanged
  L-->>S: Order collected, receipt open
```

### Order status

`services/transition.service.js` is the only file that changes a status. Its `RULES` say who may do it.

```mermaid
stateDiagram-v2
  [*] --> pending : createOrder
  pending --> printing : shopkeeper
  printing --> ready : shopkeeper, place freed
  ready --> collected : shopkeeper, payment ticked or not
  ready --> not_collected : shopkeeper or cleanup
  pending --> cancelled : student or cleanup
  printing --> cancelled : cleanup only
  pending --> rejected : shopkeeper, with reason
  printing --> rejected : shopkeeper, with reason
  collected --> [*]
  not_collected --> [*]
  cancelled --> [*]
  rejected --> [*]
```

The four final statuses delete the file. A deletion that fails is tried again by `cleanup()`.

### Errors on the way back

A service throws `AppError(status, code, message)`. `errorHandler` sends `{ error: { code, message, details } }`. `api.js` turns it into an `ApiError`. Forms place field problems with `useServerErrors.js`, and other places show them with `notifyError` or `ErrorState`.

## 10. User flows

### Guest

```mermaid
flowchart LR
  H["/ HomePage"] --> R["/register or the form on the home page"] --> S["/shops"]
  H --> RS["/register/shop"] --> W["Request sent"] --> L["/login: waiting, declined or approved"]
  H --> L
  L -- student --> S
  L -- shopkeeper --> Q["/shop/queue"]
  L -- admin --> A["/admin"]
  L -- "temporary password" --> P["/password"] --> Q
```

### Student

```mermaid
flowchart LR
  S["/shops ShopsPage"] --> N["/shops/:id/order NewOrderPage"] --> O["/orders/:id OrderPage"]
  M["/orders MyOrdersPage"] --> O
  O --> C["Cancel while pending"]
  O --> F["Preview or download the file"]
  O --> Q["QR code when ready"] --> D["Collected at the counter"]
  O --> R["/orders/:id/receipt ReceiptPage"] --> P["Print or receipt.pdf"]
```

### Shopkeeper

```mermaid
flowchart LR
  Q["/shop/queue QueuePage"] --> P["OrderPanel: details and file"]
  Q --> A["Start printing"] --> B["Mark ready"] --> C["/shop/collect CollectPage"]
  P --> X["Reject with reason"]
  P --> Y["Not collected"]
  P --> R["Receipt"]
  C --> S["QrScanner or token"] --> F["ConfirmCollection: compare, payment, confirm"]
  M["/shop/payments PaymentsPage"] --> N["Totals, online payments, details"]
  T["/shop/settings SettingsPage"] --> U["Open or close, rates, limits, options"]
```

### Admin

```mermaid
flowchart LR
  A["/admin AdminPage"] --> S["Add, edit, close or allow a shop"]
  A --> K["Add, reset, move or remove a shopkeeper"] --> T["Temporary password shown once"]
  A --> R["ShopRequests: approve or decline"]
  A --> V["VisitSummary"]
  P["/admin/people PeoplePage"] --> B["Search, filter, block, unblock"]
  O["/admin/orders AdminOrdersPage"] --> F["Filter, totals and payments, no files or file names"]
  M["/admin/payments AdminPaymentsPage"] --> N["Online payments by shop, shopkeeper, date and status"]
```

## 11. What is implemented, partial or missing

| Feature                                                                   | State          | Detail                                                                      |
| ------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------- |
| Sign-up, login, logout, password change, roles                            | Implemented    | Section 7                                                                   |
| Ordering, exact price, queue, live updates, cancel, reject                | Implemented    | Section 9                                                                   |
| QR and token collection, payment record, receipt and PDF                  | Implemented    | `collection.service.js`, `receipt.service.js`                               |
| Shop settings, shop requests, admin pages, visit counting                 | Implemented    | Section 6                                                                   |
| File storage and deletion                                                 | Implemented    | Cloudinary or local                                                         |
| Bot check, virus scan, closing forgotten orders                           | Off by default | Complete in the code, work after configuration                              |
| Several servers at once                                                   | Partial        | Limits and live events live in one process                                  |
| Password help                                                             | Partial        | The admin can reset shopkeepers only. Students have no way to reset         |
| Receipt numbers                                                           | Partial        | `PX-` and the token, so two shops can issue the same number                 |
| Admin accounts                                                            | Partial        | Created by the seed only, no screen or endpoint                             |
| Email verification and any email                                          | Missing        | No email service                                                            |
| Online payment, refunds, payment history                                  | Off by default | Works after adding Razorpay keys. Checked against a simulated Razorpay only |
| Shopkeeper one-time codes, Word files, one-time downloads, printer status | Missing        | The README calls them planned                                               |
| Continuous integration, deployment files                                  | Missing        | No `.github` folder, Dockerfile or `render.yaml`                            |

## 12. Findings

Nothing here was changed. The import checks covered every tracked `.js` and `.jsx` file.

| Check                               | Result                                                                           |
| ----------------------------------- | -------------------------------------------------------------------------------- |
| Broken imports                      | None                                                                             |
| Circular imports                    | None                                                                             |
| Unused components, hooks or pages   | None                                                                             |
| Files no other source file imports  | `frontend/src/main.jsx` and `backend/src/scripts/demo.js`: both are entry points |
| Frontend calls without an endpoint  | None                                                                             |
| Endpoints without a frontend caller | `GET /api/health`, on purpose                                                    |

### Not connected or not used

| What                                                        | Where                                         | Note                                                |
| ----------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------- |
| `qrVerifiedAt`                                              | `Order.js`, `collection.service.js`           | Written after a scan, never read                    |
| `file.bytes`                                                | `Order.js`, `order.service.js`                | Written, never read                                 |
| `?open=true` on `GET /shops`                                | `validators.js`, `shops.controller.js`        | Works and is documented, but the app never sends it |
| Contents of `shop:changed`; `orderId` in `order:changed`    | `socket.js`, `useLiveQueue.js`                | Sent, but the browser only refetches                |
| `noStore` in `admin.controller.js`, and one in `receiptPdf` | `admin.controller.js`, `orders.controller.js` | Repeats the default now set in `app.js`             |
| Exports used only in their own file                         | `MAX_FILE_BYTES` (both sides), `applyTheme`   | `export` is not needed                              |
| `formatTime`                                                | `frontend/src/utils/format.js`                | Used nowhere, not even in its own file              |
| `.code0/tasks/6b2e873f1b66acaa64d1890c.md`                  | Root                                          | A note from another tool, linked from nowhere       |

Exported for tests as well as their own file: `RULES`, `inspectPdf`, `paymentText`, `previewCleanup`, `REDIRECTS`, `ApiError`.

### The same rule in more than one place

| Rule                           | Places                                                                                          | Risk                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| A shop accepts orders          | `isAccepting` in `shop.service.js`, again in `emitShopChanged`, and as a query in `createOrder` | The first two could share one function                                      |
| Status names for people        | `statusMeta.js`, `receipt.service.js`, `collection.service.js`                                  | The wording can drift apart                                                 |
| Ended statuses                 | `Order.js`, `statusMeta.js`                                                                     | A new status must be added on both sides                                    |
| Page addresses                 | `router.jsx`, `config/pages.js`, `site.plugin.js`                                               | A test compares the first two. `site.plugin.js` is not covered              |
| Form rules and the 10 MB limit | `utils/rules.js`, `pages/auth/rules.js`, `utils/file.js`, and `validators.js`, `upload.js`      | Normal for a check in the browser and on the server, but both need changing |
| Page count and price           | `countPages` and the estimate in the browser, `inspectPdf` and `calculatePrice` on the server   | On purpose. The server's value counts                                       |

### Structure

- `validators.js` imports `EVENTS` from `services/visit.service.js`, so the validation layer depends on a service.
- `auth.controller.js` sets cookies with functions from `middleware/auth.js`. The file holds both session handling and request checks.
- `socket.js` is used by six services, `auth.controller.js` and `index.js`, and also imports the `Shop` model and `middleware/auth.js`. A change there can reach most of the backend.
- Online payments of all shops go to one Razorpay account. The app does not pay the shops out.

## 13. File index

Every source file, with what it does, what it needs and what needs it. Paths are relative to the heading. Assets, packages and tests are left out of "Imports" and "Imported by".

### backend/src/controllers

| File                      | What it does                                          | Imports                                                                                                                                                                                                              | Imported by                                                                                  |
| ------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `payments.controller.js`  | HTTP side of payments, history and the webhook        | `services/order.service.js`, `services/orderView.service.js`, `services/paymentHistory.service.js`, `services/payment.service.js`, `services/razorpay.service.js`, `utils/AppError.js`, `validators.js`              | `routes/payments.js`, `app.js`, `routes/admin.js`, `routes/orders.js`, `routes/shopAdmin.js` |
| `admin.controller.js`     | Admin requests for shops, people, requests and orders | `services/admin.service.js`, `services/adminOrders.service.js`, `services/shopRequest.service.js`, `validators.js`                                                                                                   | `routes/admin.js`                                                                            |
| `auth.controller.js`      | Sign-up, login, logout, own account, password         | `middleware/auth.js`, `services/auth.service.js`, `socket.js`, `services/shopRequest.service.js`                                                                                                                     | `routes/auth.js`                                                                             |
| `orders.controller.js`    | Orders, receipts and file streaming                   | `services/order.service.js`, `services/orderView.service.js`, `services/receipt.service.js`, `services/payment.service.js`, `services/transition.service.js`, `utils/AppError.js`, `utils/audit.js`, `validators.js` | `routes/orders.js`                                                                           |
| `shopAdmin.controller.js` | The shopkeeper's shop, queue, status and QR check     | `services/collection.service.js`, `services/order.service.js`, `services/orderView.service.js`, `services/shop.service.js`, `services/transition.service.js`, `validators.js`                                        | `routes/shopAdmin.js`                                                                        |
| `shops.controller.js`     | Shop list and one shop                                | `services/shop.service.js`, `validators.js`                                                                                                                                                                          | `routes/shops.js`                                                                            |
| `visits.controller.js`    | Counts visits and returns the summary                 | `services/visit.service.js`                                                                                                                                                                                          | `routes/admin.js`, `routes/index.js`                                                         |

### backend/src/models

| File                | What it does                            | Imports | Imported by                                                                                                                                                                                                                                                                                                                                 |
| ------------------- | --------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Payment.js`        | One online payment for each order       | -       | `services/payment.service.js`, `services/paymentHistory.service.js`, `config/db.js`, `validators.js`                                                                                                                                                                                                                                        |
| `Order.js`          | Order schema, status lists, indexes     | -       | `services/payment.service.js`, `config/db.js`, `scripts/cleanup.js`, `services/adminOrders.service.js`, `services/collection.service.js`, `services/order.service.js`, `services/orderView.service.js`, `services/transition.service.js`, `validators.js`                                                                                   |
| `PageVisit.js`      | Daily counters                          | -       | `config/db.js`, `services/visit.service.js`                                                                                                                                                                                                                                                                                                 |
| `RevokedSession.js` | Logged-out sessions until they expire   | -       | `config/db.js`, `middleware/auth.js`                                                                                                                                                                                                                                                                                                        |
| `Shop.js`           | Shop schema                             | -       | `config/db.js`, `scripts/seed.js`, `services/admin.service.js`, `services/adminOrders.service.js`, `services/order.service.js`, `services/orderView.service.js`, `services/shop.service.js`, `services/shopRequest.service.js`, `services/transition.service.js`, `socket.js`                                                               |
| `ShopRequest.js`    | Shops waiting for approval              | -       | `config/db.js`, `services/auth.service.js`, `services/shopRequest.service.js`                                                                                                                                                                                                                                                               |
| `User.js`           | Account schema, roles, account statuses | -       | `services/payment.service.js`, `services/paymentHistory.service.js`, `config/db.js`, `middleware/auth.js`, `scripts/seed.js`, `services/admin.service.js`, `services/adminOrders.service.js`, `services/auth.service.js`, `services/order.service.js`, `services/shopRequest.service.js`, `services/transition.service.js`, `validators.js` |

### backend/src/routes

| File           | What it does                              | Imports                                                                                                                                                         | Imported by |
| -------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `payments.js`  | The student's own payment history         | `controllers/payments.controller.js`, `middleware/auth.js`                                                                                                      | `index.js`  |
| `admin.js`     | `/api/admin/*`                            | `controllers/admin.controller.js`, `controllers/payments.controller.js`, `controllers/visits.controller.js`, `middleware/auth.js`, `validators.js`              | `index.js`  |
| `auth.js`      | `/api/auth/*`                             | `controllers/auth.controller.js`, `middleware/auth.js`, `middleware/honeypot.js`, `middleware/limits.js`, `middleware/turnstile.js`, `validators.js`            | `index.js`  |
| `index.js`     | Joins all routes, `/health` and `/visits` | `controllers/visits.controller.js`, `middleware/limits.js`, `validators.js`, `admin.js`, `auth.js`, `orders.js`, `payments.js`, `shopAdmin.js`, `shops.js`      | `app.js`    |
| `orders.js`    | `/api/orders/*`                           | `controllers/orders.controller.js`, `controllers/payments.controller.js`, `middleware/auth.js`, `middleware/limits.js`, `middleware/upload.js`, `validators.js` | `index.js`  |
| `shopAdmin.js` | `/api/shop/*`                             | `controllers/payments.controller.js`, `controllers/shopAdmin.controller.js`, `middleware/auth.js`, `validators.js`                                              | `index.js`  |
| `shops.js`     | `/api/shops/*`                            | `controllers/shops.controller.js`, `middleware/auth.js`, `validators.js`                                                                                        | `index.js`  |

### backend/src/services

| File                        | What it does                                                    | Imports                                                                                                                                                                                   | Imported by                                                                                                                                                                                                                               |
| --------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `payment.service.js`        | Starts, confirms and refunds online payments                    | `models/Order.js`, `models/Payment.js`, `models/User.js`, `socket.js`, `utils/AppError.js`, `utils/audit.js`, `order.service.js`, `razorpay.service.js`                                   | `controllers/payments.controller.js`, `controllers/orders.controller.js`, `index.js`, `orderView.service.js`, `transition.service.js`                                                                                                     |
| `paymentHistory.service.js` | Payment lists and totals for a shop and the admin               | `models/Payment.js`, `models/User.js`, `utils/text.js`, `order.service.js`                                                                                                                | `controllers/payments.controller.js`                                                                                                                                                                                                      |
| `razorpay.service.js`       | The only file that talks to Razorpay, and checks its signatures | `utils/AppError.js`                                                                                                                                                                       | `controllers/payments.controller.js`, `payment.service.js`, `app.js`, `index.js`                                                                                                                                                          |
| `admin.service.js`          | Shops, shopkeepers and accounts for the admin                   | `models/Shop.js`, `models/User.js`, `utils/AppError.js`, `utils/text.js`, `auth.service.js`, `order.service.js`, `shop.service.js`, `utils/audit.js`, `socket.js`                         | `controllers/admin.controller.js`                                                                                                                                                                                                         |
| `adminOrders.service.js`    | The admin's order list and totals, without files                | `models/Order.js`, `models/Shop.js`, `models/User.js`, `utils/text.js`, `order.service.js`                                                                                                | `controllers/admin.controller.js`                                                                                                                                                                                                         |
| `auth.service.js`           | Accounts, login and password change                             | `models/ShopRequest.js`, `models/User.js`, `socket.js`, `utils/AppError.js`, `utils/audit.js`, `utils/oneAtATime.js`, `password.worker.js`                                                | `controllers/auth.controller.js`, `scripts/seed.js`, `admin.service.js`, `shopRequest.service.js`                                                                                                                                         |
| `collection.service.js`     | Finds a ready order from its QR code                            | `models/Order.js`, `utils/AppError.js`                                                                                                                                                    | `controllers/shopAdmin.controller.js`                                                                                                                                                                                                     |
| `order.service.js`          | Creates, finds and lists orders, opens files                    | `models/Order.js`, `models/Shop.js`, `models/User.js`, `socket.js`, `utils/AppError.js`, `utils/text.js`, `pdf.service.js`, `scan.service.js`, `pricing.service.js`, `storage.service.js` | `controllers/payments.controller.js`, `payment.service.js`, `paymentHistory.service.js`, `controllers/orders.controller.js`, `controllers/shopAdmin.controller.js`, `admin.service.js`, `adminOrders.service.js`, `transition.service.js` |
| `orderView.service.js`      | The full order view that leaves the server                      | `models/Order.js`, `models/Shop.js`, `payment.service.js`                                                                                                                                 | `controllers/payments.controller.js`, `controllers/orders.controller.js`, `controllers/shopAdmin.controller.js`                                                                                                                           |
| `password.worker.js`        | One bcrypt call in a worker thread                              | -                                                                                                                                                                                         | `auth.service.js`                                                                                                                                                                                                                         |
| `pdf.service.js`            | Checks file types and counts PDF pages                          | `utils/AppError.js`, `utils/oneAtATime.js`, `pdf.worker.js`                                                                                                                               | `order.service.js`                                                                                                                                                                                                                        |
| `pdf.worker.js`             | Reads one PDF in its own process, with limits                   | -                                                                                                                                                                                         | `pdf.service.js`                                                                                                                                                                                                                          |
| `pricing.service.js`        | Works out the price                                             | `utils/AppError.js`                                                                                                                                                                       | `order.service.js`                                                                                                                                                                                                                        |
| `receipt.service.js`        | Receipt data and receipt PDF                                    | -                                                                                                                                                                                         | `controllers/orders.controller.js`                                                                                                                                                                                                        |
| `scan.service.js`           | ClamAV virus scan, optional                                     | `utils/AppError.js`, `utils/audit.js`                                                                                                                                                     | `index.js`, `order.service.js`                                                                                                                                                                                                            |
| `shop.service.js`           | Shop view, list and settings                                    | `models/Shop.js`, `socket.js`, `utils/AppError.js`                                                                                                                                        | `controllers/shopAdmin.controller.js`, `controllers/shops.controller.js`, `admin.service.js`, `shopRequest.service.js`                                                                                                                    |
| `shopRequest.service.js`    | Request, approve and decline a shop                             | `models/Shop.js`, `models/ShopRequest.js`, `models/User.js`, `socket.js`, `utils/AppError.js`, `auth.service.js`, `shop.service.js`                                                       | `controllers/admin.controller.js`, `controllers/auth.controller.js`                                                                                                                                                                       |
| `storage.local.js`          | Files in a local folder, development only                       | -                                                                                                                                                                                         | `storage.service.js`                                                                                                                                                                                                                      |
| `storage.service.js`        | Stores, opens and deletes files in Cloudinary                   | `utils/AppError.js`, `storage.local.js`                                                                                                                                                   | `order.service.js`, `transition.service.js`                                                                                                                                                                                               |
| `transition.service.js`     | The only place that changes an order's status                   | `models/Order.js`, `models/Shop.js`, `models/User.js`, `socket.js`, `utils/AppError.js`, `utils/audit.js`, `order.service.js`, `payment.service.js`, `storage.service.js`                 | `controllers/orders.controller.js`, `controllers/shopAdmin.controller.js`, `scripts/cleanup.js`                                                                                                                                           |
| `visit.service.js`          | Counts pages and events, 30-day summary                         | `config/pages.js`, `models/PageVisit.js`                                                                                                                                                  | `controllers/visits.controller.js`, `validators.js`                                                                                                                                                                                       |

### frontend/src/components/payments

| File                 | What it does                                         | Imports                                                                                                                                                                                                                                                          | Imported by                                                                                                              |
| -------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `PayOnline.jsx`      | Pay button and its result on the order page          | `hooks/usePayments.js`, `utils/format.js`, `components/ui/Button.jsx`, `components/ui/Card.jsx`, `components/ui/styles.js`                                                                                                                                       | `components/orders/OrderCard.jsx`, `pages/student/OrderPage.jsx`                                                         |
| `PaymentBadge.jsx`   | Badges for a payment and for the payment of an order | `components/ui/Badge.jsx`, `labels.js`                                                                                                                                                                                                                           | `PaymentHistory.jsx`, `components/orders/OrderCard.jsx`, `pages/student/OrderPage.jsx`                                   |
| `PaymentHistory.jsx` | Totals, list and details of payments                 | `hooks/usePayments.js`, `utils/format.js`, `components/ui/Button.jsx`, `components/ui/Card.jsx`, `components/ui/DetailList.jsx`, `components/ui/Modal.jsx`, `components/ui/States.jsx`, `components/ui/styles.js`, `components/ui/Total.jsx`, `PaymentBadge.jsx` | `pages/admin/AdminPaymentsPage.jsx`, `pages/shop/PaymentsPage.jsx`, `pages/student/PaymentsPage.jsx`                     |
| `labels.js`          | Names of the payment statuses                        | `utils/statusMeta.js`                                                                                                                                                                                                                                            | `PaymentBadge.jsx`, `pages/admin/AdminPaymentsPage.jsx`, `pages/shop/PaymentsPage.jsx`, `pages/student/PaymentsPage.jsx` |

### frontend/src/components/ui

| File                | What it does                         | Imports                  | Imported by                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | ------------------------------------ | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Total.jsx`         | One figure in a list of totals       | -                        | `components/payments/PaymentHistory.jsx`, `pages/admin/AdminOrdersPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `ArrowLink.jsx`     | Link with an arrow                   | -                        | `components/layout/PublicLayout.jsx`, `components/site/SignUpLink.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `Badge.jsx`         | Badge and status badge               | `utils/statusMeta.js`    | `components/payments/PaymentBadge.jsx`, `components/layout/LiveBadge.jsx`, `components/orders/OrderCard.jsx`, `components/shop/OrderPanel.jsx`, `components/shop/QueueTable.jsx`, `components/shop/ShopCard.jsx`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/AdminPage.jsx`, `pages/admin/PeoplePage.jsx`, `pages/shop/QueuePage.jsx`, `pages/student/OrderPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Button.jsx`        | Button with a busy state             | `styles.js`              | `components/payments/PayOnline.jsx`, `components/payments/PaymentHistory.jsx`, `pages/admin/AdminPaymentsPage.jsx`, `components/admin/AdminModals.jsx`, `components/admin/ManageModals.jsx`, `components/admin/ShopRequests.jsx`, `components/layout/CookieBanner.jsx`, `components/orders/FileButtons.jsx`, `components/orders/FileDrop.jsx`, `components/shop/ConfirmCollection.jsx`, `components/shop/NextStep.jsx`, `components/shop/OrderPanel.jsx`, `components/shop/RejectModal.jsx`, `Modal.jsx`, `States.jsx`, `pages/admin/AdminPage.jsx`, `pages/admin/PeoplePage.jsx`, `pages/auth/ChangePasswordPage.jsx`, `pages/auth/LoginPage.jsx`, `pages/auth/RegisterForm.jsx`, `pages/auth/RegisterShopForm.jsx`, `pages/public/PrivacyPage.jsx`, `pages/shop/CollectPage.jsx`, `pages/shop/QueuePage.jsx`, `pages/shop/SettingsPage.jsx`, `pages/student/NewOrderPage.jsx`, `pages/student/OrderPage.jsx`, `pages/student/ReceiptPage.jsx` |
| `Card.jsx`          | Card                                 | -                        | `components/payments/PayOnline.jsx`, `components/payments/PaymentHistory.jsx`, `components/admin/ShopRequests.jsx`, `components/admin/VisitSummary.jsx`, `components/orders/CollectionQr.jsx`, `components/orders/PriceSummary.jsx`, `components/orders/Receipt.jsx`, `components/shop/ConfirmCollection.jsx`, `components/shop/ShopCard.jsx`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/AdminPage.jsx`, `pages/shop/SettingsPage.jsx`, `pages/student/OrderPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `DetailList.jsx`    | Label and value list                 | -                        | `components/payments/PaymentHistory.jsx`, `components/orders/Receipt.jsx`, `components/shop/ConfirmCollection.jsx`, `components/shop/OrderPanel.jsx`, `pages/student/OrderPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `EmailInput.jsx`    | Email field                          | `Field.jsx`              | `components/admin/AdminModals.jsx`, `pages/auth/LoginPage.jsx`, `pages/auth/RegisterForm.jsx`, `pages/auth/RegisterShopForm.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `Field.jsx`         | Label, help and error around a field | `styles.js`              | `pages/admin/AdminPaymentsPage.jsx`, `pages/shop/PaymentsPage.jsx`, `pages/student/PaymentsPage.jsx`, `components/admin/AdminModals.jsx`, `components/admin/ManageModals.jsx`, `components/orders/CopiesStepper.jsx`, `components/shop/RejectModal.jsx`, `EmailInput.jsx`, `PasswordInput.jsx`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/PeoplePage.jsx`, `pages/auth/RegisterForm.jsx`, `pages/auth/RegisterShopForm.jsx`, `pages/shop/CollectPage.jsx`, `pages/shop/QueuePage.jsx`, `pages/shop/SettingsPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Modal.jsx`         | Dialogs                              | `Button.jsx`             | `components/payments/PaymentHistory.jsx`, `components/admin/AdminModals.jsx`, `components/admin/ManageModals.jsx`, `components/admin/ShopRequests.jsx`, `components/shop/OrderPanel.jsx`, `components/shop/RejectModal.jsx`, `pages/student/OrderPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `PageHeader.jsx`    | Page title, also names the tab       | `hooks/usePageMeta.js`   | `pages/admin/AdminPaymentsPage.jsx`, `pages/shop/PaymentsPage.jsx`, `pages/student/PaymentsPage.jsx`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/AdminPage.jsx`, `pages/admin/PeoplePage.jsx`, `pages/shop/CollectPage.jsx`, `pages/shop/QueuePage.jsx`, `pages/shop/SettingsPage.jsx`, `pages/student/MyOrdersPage.jsx`, `pages/student/NewOrderPage.jsx`, `pages/student/OrderPage.jsx`, `pages/student/ReceiptPage.jsx`, `pages/student/ShopsPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `PasswordInput.jsx` | Password field                       | `Field.jsx`, `styles.js` | `pages/auth/ChangePasswordPage.jsx`, `pages/auth/LoginPage.jsx`, `pages/auth/RegisterForm.jsx`, `pages/auth/RegisterShopForm.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `Segmented.jsx`     | Choice of a few options              | -                        | `pages/student/NewOrderPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `States.jsx`        | Loading, empty, error, load more     | `Button.jsx`             | `components/payments/PaymentHistory.jsx`, `components/admin/ShopRequests.jsx`, `components/admin/VisitSummary.jsx`, `components/layout/AppShell.jsx`, `components/layout/RouteError.jsx`, `components/layout/StartScreen.jsx`, `components/shop/OrderPanel.jsx`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/AdminPage.jsx`, `pages/admin/PeoplePage.jsx`, `pages/shop/CollectPage.jsx`, `pages/shop/QueuePage.jsx`, `pages/shop/SettingsPage.jsx`, `pages/student/MyOrdersPage.jsx`, `pages/student/NewOrderPage.jsx`, `pages/student/OrderPage.jsx`, `pages/student/ReceiptPage.jsx`, `pages/student/ShopsPage.jsx`                                                                                                                                                                                                                                                                                                                       |
| `Switch.jsx`        | On/off switch                        | -                        | `components/layout/CookieBanner.jsx`, `pages/shop/SettingsPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `styles.js`         | Shared button and input classes      | -                        | `components/payments/PayOnline.jsx`, `components/payments/PaymentHistory.jsx`, `components/shop/NextStep.jsx`, `components/shop/OrderPanel.jsx`, `components/shop/RejectModal.jsx`, `components/shop/ShopCard.jsx`, `Button.jsx`, `Field.jsx`, `PasswordInput.jsx`, `pages/NotFoundPage.jsx`, `pages/public/home/FeatureSections.jsx`, `pages/student/MyOrdersPage.jsx`, `pages/student/NewOrderPage.jsx`, `pages/student/OrderPage.jsx`, `pages/student/ReceiptPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

### frontend/src/hooks

| File                 | What it does                                 | Imports                                                                                            | Imported by                                                                                                                                                                                                                                                                          |
| -------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `usePayments.js`     | Pay online, payment history and totals       | `context/auth.js`, `context/live.js`, `services/api.js`, `services/razorpay.js`, `utils/notify.js` | `components/payments/PayOnline.jsx`, `components/payments/PaymentHistory.jsx`                                                                                                                                                                                                        |
| `useAdmin.js`        | All admin queries and changes                | `services/api.js`                                                                                  | `pages/admin/AdminPaymentsPage.jsx`, `components/admin/AdminModals.jsx`, `components/admin/ManageModals.jsx`, `components/admin/ShopRequests.jsx`, `components/admin/VisitSummary.jsx`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/AdminPage.jsx`, `pages/admin/PeoplePage.jsx` |
| `useDebounced.js`    | Waits for a pause in typing                  | -                                                                                                  | `pages/admin/AdminPaymentsPage.jsx`, `pages/shop/PaymentsPage.jsx`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/PeoplePage.jsx`, `pages/shop/QueuePage.jsx`                                                                                                                      |
| `useDismiss.js`      | Closes a menu on Escape or a click elsewhere | -                                                                                                  | `components/layout/AccountMenu.jsx`, `components/layout/PublicLayout.jsx`                                                                                                                                                                                                            |
| `useLiveQueue.js`    | Socket connection that refreshes queries     | `config/api.js`, `utils/notify.js`                                                                 | `components/layout/AppShell.jsx`                                                                                                                                                                                                                                                     |
| `useMediaQuery.js`   | Follows a CSS media query                    | -                                                                                                  | `components/layout/Notifications.jsx`                                                                                                                                                                                                                                                |
| `useOnline.js`       | Online or offline                            | -                                                                                                  | `components/layout/AppShell.jsx`                                                                                                                                                                                                                                                     |
| `useOrders.js`       | Orders, receipt, files                       | `context/live.js`, `services/api.js`, `utils/statusMeta.js`                                        | `components/orders/FileButtons.jsx`, `components/shop/OrderPanel.jsx`, `pages/student/MyOrdersPage.jsx`, `pages/student/NewOrderPage.jsx`, `pages/student/OrderPage.jsx`, `pages/student/ReceiptPage.jsx`                                                                            |
| `usePageMeta.js`     | Tab title and description                    | -                                                                                                  | `components/ui/PageHeader.jsx`, `pages/NotFoundPage.jsx`, `pages/auth/AuthCard.jsx`, `pages/auth/RegisterPage.jsx`, `pages/auth/RegisterShopPage.jsx`, `pages/public/HomePage.jsx`, `pages/public/LegalPage.jsx`                                                                     |
| `useServerErrors.js` | Puts server errors under their fields        | `utils/notify.js`                                                                                  | `components/admin/AdminModals.jsx`, `pages/auth/ChangePasswordPage.jsx`, `pages/auth/RegisterForm.jsx`, `pages/auth/RegisterShopForm.jsx`                                                                                                                                            |
| `useShopQueue.js`    | The own shop, queue, status, collection      | `context/live.js`, `services/api.js`                                                               | `components/layout/AppLayout.jsx`, `components/shop/ConfirmCollection.jsx`, `components/shop/NextStep.jsx`, `components/shop/OrderPanel.jsx`, `components/shop/RejectModal.jsx`, `pages/shop/CollectPage.jsx`, `pages/shop/QueuePage.jsx`, `pages/shop/SettingsPage.jsx`             |
| `useShops.js`        | Shops for students                           | `context/live.js`, `services/api.js`                                                               | `pages/student/NewOrderPage.jsx`, `pages/student/ShopsPage.jsx`                                                                                                                                                                                                                      |
| `useVisitCounter.js` | Counts page views after consent              | `services/api.js`, `utils/consent.js`                                                              | `components/layout/RootLayout.jsx`                                                                                                                                                                                                                                                   |

### frontend/src/pages/admin

| File                    | What it does                                | Imports                                                                                                                                                                                                                                                                                                                                                                | Imported by  |
| ----------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `AdminPaymentsPage.jsx` | Online payments of every shop, with filters | `components/payments/PaymentHistory.jsx`, `components/payments/labels.js`, `components/ui/Button.jsx`, `components/ui/Field.jsx`, `components/ui/PageHeader.jsx`, `hooks/useAdmin.js`, `hooks/useDebounced.js`, `utils/format.js`                                                                                                                                      | `router.jsx` |
| `AdminOrdersPage.jsx`   | Orders, filters and totals                  | `components/ui/Badge.jsx`, `components/ui/Card.jsx`, `components/ui/Field.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `components/ui/Total.jsx`, `hooks/useDebounced.js`, `hooks/useAdmin.js`, `utils/format.js`, `utils/statusMeta.js`                                                                                                          | `router.jsx` |
| `AdminPage.jsx`         | Shops, shopkeepers, requests, visits        | `components/admin/AdminModals.jsx`, `components/admin/ManageModals.jsx`, `components/admin/ShopRequests.jsx`, `components/admin/VisitSummary.jsx`, `components/shop/shopState.js`, `components/ui/Badge.jsx`, `components/ui/Button.jsx`, `components/ui/Card.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `hooks/useAdmin.js`, `utils/format.js` | `router.jsx` |
| `PeoplePage.jsx`        | Search, block and unblock people            | `components/admin/ManageModals.jsx`, `components/ui/Badge.jsx`, `components/ui/Button.jsx`, `components/ui/Field.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `hooks/useDebounced.js`, `hooks/useAdmin.js`, `utils/format.js`                                                                                                                     | `router.jsx` |

### frontend/src/pages/shop

| File               | What it does                    | Imports                                                                                                                                                                                                                                                                                                                                      | Imported by  |
| ------------------ | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `PaymentsPage.jsx` | Online payments of the own shop | `components/payments/PaymentHistory.jsx`, `components/payments/labels.js`, `components/ui/Field.jsx`, `components/ui/PageHeader.jsx`, `hooks/useDebounced.js`, `utils/format.js`                                                                                                                                                             | `router.jsx` |
| `CollectPage.jsx`  | Scan or type a token            | `components/shop/ConfirmCollection.jsx`, `components/shop/QrScanner.jsx`, `components/ui/Button.jsx`, `components/ui/Field.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `hooks/useShopQueue.js`, `utils/format.js`, `utils/statusMeta.js`                                                                               | `router.jsx` |
| `QueuePage.jsx`    | Queue, finished orders, search  | `components/shop/OrderPanel.jsx`, `components/shop/QueueTable.jsx`, `components/shop/shopState.js`, `components/ui/Badge.jsx`, `components/ui/Button.jsx`, `components/ui/Field.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `hooks/useDebounced.js`, `hooks/useShopQueue.js`, `utils/format.js`, `utils/statusMeta.js` | `router.jsx` |
| `SettingsPage.jsx` | Open or close, rates, limits    | `components/ui/Button.jsx`, `components/ui/Card.jsx`, `components/ui/Field.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `components/ui/Switch.jsx`, `hooks/useShopQueue.js`, `utils/format.js`, `utils/notify.js`, `utils/rules.js`                                                                                     | `router.jsx` |

### frontend/src/pages/student

| File               | What it does                      | Imports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Imported by  |
| ------------------ | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `PaymentsPage.jsx` | The student's own online payments | `components/payments/PaymentHistory.jsx`, `components/payments/labels.js`, `components/ui/Field.jsx`, `components/ui/PageHeader.jsx`                                                                                                                                                                                                                                                                                                                                                                                 | `router.jsx` |
| `MyOrdersPage.jsx` | Active and past orders            | `components/orders/OrderCard.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `components/ui/styles.js`, `hooks/useOrders.js`                                                                                                                                                                                                                                                                                                                                                                       | `router.jsx` |
| `NewOrderPage.jsx` | File, options and price           | `components/orders/CopiesStepper.jsx`, `components/orders/FileDrop.jsx`, `components/orders/PriceSummary.jsx`, `components/shop/shopState.js`, `components/ui/Button.jsx`, `components/ui/PageHeader.jsx`, `components/ui/Segmented.jsx`, `components/ui/States.jsx`, `components/ui/styles.js`, `hooks/useOrders.js`, `hooks/useShops.js`, `utils/file.js`, `utils/format.js`, `utils/notify.js`                                                                                                                    | `router.jsx` |
| `OrderPage.jsx`    | Status, queue place, QR code      | `components/orders/CollectionQr.jsx`, `components/orders/FileButtons.jsx`, `components/orders/StatusTimeline.jsx`, `components/payments/PaymentBadge.jsx`, `components/payments/PayOnline.jsx`, `components/ui/Badge.jsx`, `components/ui/Button.jsx`, `components/ui/Card.jsx`, `components/ui/DetailList.jsx`, `components/ui/Modal.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `components/ui/styles.js`, `hooks/useOrders.js`, `utils/format.js`, `utils/notify.js`, `utils/statusMeta.js` | `router.jsx` |
| `ReceiptPage.jsx`  | Receipt, print, PDF               | `components/orders/Receipt.jsx`, `components/ui/Button.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `components/ui/styles.js`, `context/auth.js`, `hooks/useOrders.js`, `services/api.js`                                                                                                                                                                                                                                                                                                       | `router.jsx` |
| `ShopsPage.jsx`    | Shop list                         | `components/shop/ShopCard.jsx`, `components/ui/PageHeader.jsx`, `components/ui/States.jsx`, `hooks/useShops.js`                                                                                                                                                                                                                                                                                                                                                                                                      | `router.jsx` |

### frontend/src/services

| File          | What it does                          | Imports         | Imported by                                                                                                                                                                                                                                                       |
| ------------- | ------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `razorpay.js` | Loads and opens the Razorpay checkout | -               | `hooks/usePayments.js`                                                                                                                                                                                                                                            |
| `api.js`      | The only file that calls the server   | `config/api.js` | `hooks/usePayments.js`, `context/AuthContext.jsx`, `hooks/useAdmin.js`, `hooks/useOrders.js`, `hooks/useShopQueue.js`, `hooks/useShops.js`, `hooks/useVisitCounter.js`, `pages/auth/RegisterShopForm.jsx`, `pages/student/ReceiptPage.jsx`, `utils/countEvent.js` |

### backend/src

| File            | What it does                                              | Imports                                                                                                                                                                                                                                           | Imported by                                                                                                                                                                                                                                                                                                 |
| --------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.js`        | Builds the Express app and the order of all middleware    | `config/cors.js`, `config/pages.js`, `controllers/payments.controller.js`, `middleware/auth.js`, `middleware/errors.js`, `middleware/https.js`, `middleware/turnstile.js`, `routes/index.js`, `services/razorpay.service.js`, `utils/AppError.js` | `index.js`                                                                                                                                                                                                                                                                                                  |
| `index.js`      | Starts and stops the server, runs cleanup every 6 hours   | `app.js`, `config/db.js`, `config/env.js`, `middleware/turnstile.js`, `scripts/cleanup.js`, `services/payment.service.js`, `services/razorpay.service.js`, `services/scan.service.js`, `socket.js`                                                | `scripts/demo.js`                                                                                                                                                                                                                                                                                           |
| `socket.js`     | Live events, rooms and closing of live connections        | `config/cors.js`, `middleware/auth.js`, `models/Shop.js`                                                                                                                                                                                          | `services/payment.service.js`, `controllers/auth.controller.js`, `index.js`, `services/admin.service.js`, `services/auth.service.js`, `services/order.service.js`, `services/shop.service.js`, `services/shopRequest.service.js`, `services/transition.service.js`                                          |
| `validators.js` | Zod schemas for bodies and queries, `validate`, `checkId` | `utils/AppError.js`, `models/User.js`, `models/Order.js`, `models/Payment.js`, `services/visit.service.js`                                                                                                                                        | `controllers/payments.controller.js`, `controllers/admin.controller.js`, `controllers/orders.controller.js`, `controllers/shopAdmin.controller.js`, `controllers/shops.controller.js`, `routes/admin.js`, `routes/auth.js`, `routes/index.js`, `routes/orders.js`, `routes/shopAdmin.js`, `routes/shops.js` |

### backend/src/config

| File       | What it does                                          | Imports                                                                                                                                                | Imported by                                         |
| ---------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| `cors.js`  | Allows only the frontend's address                    | -                                                                                                                                                      | `app.js`, `socket.js`                               |
| `db.js`    | Connects to MongoDB and waits for the indexes         | `models/Order.js`, `models/PageVisit.js`, `models/Payment.js`, `models/RevokedSession.js`, `models/Shop.js`, `models/ShopRequest.js`, `models/User.js` | `index.js`, `scripts/cleanup.js`, `scripts/seed.js` |
| `env.js`   | Checks the environment variables at start             | -                                                                                                                                                      | `index.js`, `scripts/cleanup.js`                    |
| `pages.js` | Known page addresses, for 404 status and visit counts | -                                                                                                                                                      | `app.js`, `services/visit.service.js`               |

### backend/src/middleware

| File           | What it does                                        | Imports                                                           | Imported by                                                                                                                                                                      |
| -------------- | --------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth.js`      | Session cookie, JWT, role checks, same-origin check | `models/RevokedSession.js`, `models/User.js`, `utils/AppError.js` | `routes/payments.js`, `app.js`, `controllers/auth.controller.js`, `routes/admin.js`, `routes/auth.js`, `routes/orders.js`, `routes/shopAdmin.js`, `routes/shops.js`, `socket.js` |
| `errors.js`    | Turns every error into one JSON shape               | `utils/AppError.js`                                               | `app.js`                                                                                                                                                                         |
| `honeypot.js`  | Refuses sign-ups that filled the hidden field       | `utils/AppError.js`                                               | `routes/auth.js`                                                                                                                                                                 |
| `https.js`     | Moves plain http to https                           | `utils/AppError.js`                                               | `app.js`                                                                                                                                                                         |
| `limits.js`    | All rate limits                                     | -                                                                 | `routes/auth.js`, `routes/index.js`, `routes/orders.js`                                                                                                                          |
| `turnstile.js` | Cloudflare bot check, optional                      | `utils/AppError.js`                                               | `app.js`, `index.js`, `routes/auth.js`                                                                                                                                           |
| `upload.js`    | Receives one file, caps size and uploads at once    | `utils/AppError.js`                                               | `routes/orders.js`                                                                                                                                                               |

### backend/src/scripts

| File         | What it does                                    | Imports                                                                              | Imported by |
| ------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------ | ----------- |
| `cleanup.js` | Closes forgotten orders, retries file deletions | `config/db.js`, `config/env.js`, `models/Order.js`, `services/transition.service.js` | `index.js`  |
| `demo.js`    | Runs everything with a temporary database       | `index.js`, `seed.js`                                                                | Entry point |
| `seed.js`    | Creates demo shops and accounts                 | `config/db.js`, `models/Shop.js`, `models/User.js`, `services/auth.service.js`       | `demo.js`   |

### backend/src/utils

| File            | What it does                             | Imports | Imported by                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------- | ---------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AppError.js`   | An expected failure with status and code | -       | `controllers/payments.controller.js`, `services/payment.service.js`, `services/razorpay.service.js`, `app.js`, `controllers/orders.controller.js`, `middleware/auth.js`, `middleware/errors.js`, `middleware/honeypot.js`, `middleware/https.js`, `middleware/turnstile.js`, `middleware/upload.js`, `services/admin.service.js`, `services/auth.service.js`, `services/collection.service.js`, `services/order.service.js`, `services/pdf.service.js`, `services/pricing.service.js`, `services/scan.service.js`, `services/shop.service.js`, `services/shopRequest.service.js`, `services/storage.service.js`, `services/transition.service.js`, `validators.js` |
| `audit.js`      | One JSON log line per security event     | -       | `services/payment.service.js`, `controllers/orders.controller.js`, `services/admin.service.js`, `services/auth.service.js`, `services/scan.service.js`, `services/transition.service.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `oneAtATime.js` | Runs tasks in turn                       | -       | `services/auth.service.js`, `services/pdf.service.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `text.js`       | Escapes search text, shortens file names | -       | `services/paymentHistory.service.js`, `services/admin.service.js`, `services/adminOrders.service.js`, `services/order.service.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

### frontend/src/components/admin

| File               | What it does                                                | Imports                                                                                                                                                                                                                   | Imported by                                               |
| ------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `AdminModals.jsx`  | Add or edit a shop, add a shopkeeper, reset a password      | `hooks/useAdmin.js`, `hooks/useServerErrors.js`, `utils/format.js`, `utils/notify.js`, `utils/rules.js`, `components/ui/Button.jsx`, `components/ui/EmailInput.jsx`, `components/ui/Field.jsx`, `components/ui/Modal.jsx` | `pages/admin/AdminPage.jsx`                               |
| `ManageModals.jsx` | Close a shop, move or remove a shopkeeper, block an account | `hooks/useAdmin.js`, `utils/notify.js`, `components/ui/Button.jsx`, `components/ui/Field.jsx`, `components/ui/Modal.jsx`                                                                                                  | `pages/admin/AdminPage.jsx`, `pages/admin/PeoplePage.jsx` |
| `ShopRequests.jsx` | Approve or decline new shops                                | `hooks/useAdmin.js`, `utils/format.js`, `utils/notify.js`, `components/ui/Button.jsx`, `components/ui/Card.jsx`, `components/ui/Modal.jsx`, `components/ui/States.jsx`                                                    | `pages/admin/AdminPage.jsx`                               |
| `VisitSummary.jsx` | Visit and sign-up numbers                                   | `hooks/useAdmin.js`, `components/ui/Card.jsx`, `components/ui/States.jsx`                                                                                                                                                 | `pages/admin/AdminPage.jsx`                               |

### frontend/src/components/layout

| File                 | What it does                             | Imports                                                                                                                                       | Imported by                                                                                               |
| -------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `AccountMenu.jsx`    | Theme, password, privacy, log out        | `context/auth.js`, `hooks/useDismiss.js`, `utils/notify.js`, `ThemeToggle.jsx`                                                                | `AppLayout.jsx`                                                                                           |
| `AppLayout.jsx`      | Frame and tabs of each role              | `context/auth.js`, `hooks/useShopQueue.js`, `AccountMenu.jsx`, `LiveBadge.jsx`, `SiteFooter.jsx`, `SiteHeader.jsx`                            | `AppShell.jsx`                                                                                            |
| `AppShell.jsx`       | Needs a login, holds the live connection | `context/auth.js`, `context/live.js`, `hooks/useLiveQueue.js`, `hooks/useOnline.js`, `components/ui/States.jsx`, `AppLayout.jsx`              | `router.jsx`                                                                                              |
| `CookieBanner.jsx`   | Asks about visit counting                | `utils/consent.js`, `components/ui/Button.jsx`, `components/ui/Switch.jsx`                                                                    | `RootLayout.jsx`                                                                                          |
| `LiveBadge.jsx`      | "Live" or "Reconnecting"                 | `context/live.js`, `components/ui/Badge.jsx`                                                                                                  | `AppLayout.jsx`                                                                                           |
| `Logo.jsx`           | The PrintX name                          | -                                                                                                                                             | `SiteHeader.jsx`                                                                                          |
| `Notifications.jsx`  | Toast messages                           | `hooks/useMediaQuery.js`                                                                                                                      | `main.jsx`                                                                                                |
| `ProtectedRoute.jsx` | Role guard and guest guard               | `context/auth.js`                                                                                                                             | `router.jsx`                                                                                              |
| `PublicLayout.jsx`   | Frame of the public pages                | `context/auth.js`, `hooks/useDismiss.js`, `components/site/SignUpLink.jsx`, `components/ui/ArrowLink.jsx`, `SiteFooter.jsx`, `SiteHeader.jsx` | `pages/auth/AuthCard.jsx`, `pages/auth/RegisterPage.jsx`, `pages/auth/RegisterShopPage.jsx`, `router.jsx` |
| `RootLayout.jsx`     | Skip link, banner, visit counter         | `hooks/useVisitCounter.js`, `CookieBanner.jsx`                                                                                                | `router.jsx`                                                                                              |
| `RouteError.jsx`     | Shown when a page crashes or cannot load | `components/ui/States.jsx`                                                                                                                    | `router.jsx`                                                                                              |
| `SessionGate.jsx`    | Waits for the session                    | `context/auth.js`, `StartScreen.jsx`                                                                                                          | `router.jsx`                                                                                              |
| `SiteFooter.jsx`     | Footer                                   | `context/auth.js`, `components/site/SignUpLink.jsx`                                                                                           | `AppLayout.jsx`, `PublicLayout.jsx`                                                                       |
| `SiteHeader.jsx`     | Header                                   | `Logo.jsx`                                                                                                                                    | `AppLayout.jsx`, `PublicLayout.jsx`                                                                       |
| `StartScreen.jsx`    | Loading or error while starting          | `components/ui/States.jsx`                                                                                                                    | `SessionGate.jsx`                                                                                         |
| `ThemeToggle.jsx`    | Light and dark mode                      | `utils/theme.js`                                                                                                                              | `AccountMenu.jsx`                                                                                         |

### frontend/src/components/orders

| File                 | What it does                   | Imports                                                                                                                                      | Imported by                                                                                                        |
| -------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `CollectionQr.jsx`   | Draws the QR code              | `components/ui/Card.jsx`                                                                                                                     | `pages/student/OrderPage.jsx`                                                                                      |
| `CopiesStepper.jsx`  | Number of copies               | `components/ui/Field.jsx`                                                                                                                    | `pages/student/NewOrderPage.jsx`                                                                                   |
| `FileButtons.jsx`    | Preview and download           | `hooks/useOrders.js`, `utils/notify.js`, `utils/statusMeta.js`, `components/ui/Button.jsx`                                                   | `OrderCard.jsx`, `components/shop/OrderPanel.jsx`, `components/shop/QueueTable.jsx`, `pages/student/OrderPage.jsx` |
| `FileDrop.jsx`       | Chooses a file                 | `utils/file.js`, `utils/format.js`, `components/ui/Button.jsx`                                                                               | `pages/student/NewOrderPage.jsx`                                                                                   |
| `OrderCard.jsx`      | One order in My orders         | `utils/format.js`, `components/ui/Badge.jsx`, `components/payments/PaymentBadge.jsx`, `components/payments/PayOnline.jsx`, `FileButtons.jsx` | `pages/student/MyOrdersPage.jsx`                                                                                   |
| `PriceSummary.jsx`   | Price estimate                 | `utils/format.js`, `components/ui/Card.jsx`                                                                                                  | `pages/student/NewOrderPage.jsx`                                                                                   |
| `Receipt.jsx`        | Receipt on screen and on paper | `utils/format.js`, `utils/statusMeta.js`, `components/ui/Card.jsx`, `components/ui/DetailList.jsx`                                           | `pages/student/ReceiptPage.jsx`                                                                                    |
| `StatusTimeline.jsx` | Status history                 | `utils/format.js`, `utils/statusMeta.js`                                                                                                     | `components/shop/OrderPanel.jsx`, `pages/student/OrderPage.jsx`                                                    |

### frontend/src/components/shop

| File                    | What it does                          | Imports                                                                                                                                                                                                                                                                                                                                                                                             | Imported by                                                                                               |
| ----------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `ConfirmCollection.jsx` | Compares, records payment, hands over | `hooks/useShopQueue.js`, `utils/format.js`, `utils/notify.js`, `components/ui/Button.jsx`, `components/ui/Card.jsx`, `components/ui/DetailList.jsx`                                                                                                                                                                                                                                                 | `pages/shop/CollectPage.jsx`                                                                              |
| `NextStep.jsx`          | The next action of an order           | `hooks/useShopQueue.js`, `utils/notify.js`, `components/ui/Button.jsx`, `components/ui/styles.js`                                                                                                                                                                                                                                                                                                   | `OrderPanel.jsx`, `QueueTable.jsx`                                                                        |
| `OrderPanel.jsx`        | Order details for the shop            | `hooks/useOrders.js`, `hooks/useShopQueue.js`, `utils/format.js`, `utils/notify.js`, `utils/statusMeta.js`, `components/orders/FileButtons.jsx`, `components/orders/StatusTimeline.jsx`, `components/ui/Badge.jsx`, `components/ui/Button.jsx`, `components/ui/DetailList.jsx`, `components/ui/Modal.jsx`, `components/ui/States.jsx`, `components/ui/styles.js`, `NextStep.jsx`, `RejectModal.jsx` | `pages/shop/QueuePage.jsx`                                                                                |
| `QrScanner.jsx`         | Reads codes with the camera           | -                                                                                                                                                                                                                                                                                                                                                                                                   | `pages/shop/CollectPage.jsx`                                                                              |
| `QueueTable.jsx`        | The queue                             | `utils/format.js`, `utils/statusMeta.js`, `components/orders/FileButtons.jsx`, `components/ui/Badge.jsx`, `NextStep.jsx`                                                                                                                                                                                                                                                                            | `pages/shop/QueuePage.jsx`                                                                                |
| `RejectModal.jsx`       | Rejects with a reason                 | `hooks/useShopQueue.js`, `utils/notify.js`, `components/ui/Button.jsx`, `components/ui/Field.jsx`, `components/ui/Modal.jsx`, `components/ui/styles.js`                                                                                                                                                                                                                                             | `OrderPanel.jsx`                                                                                          |
| `ShopCard.jsx`          | One shop in the student's list        | `utils/format.js`, `components/ui/Badge.jsx`, `components/ui/Card.jsx`, `components/ui/styles.js`, `shopState.js`                                                                                                                                                                                                                                                                                   | `pages/student/ShopsPage.jsx`                                                                             |
| `shopState.js`          | Label for open, full or closed        | -                                                                                                                                                                                                                                                                                                                                                                                                   | `ShopCard.jsx`, `pages/admin/AdminPage.jsx`, `pages/shop/QueuePage.jsx`, `pages/student/NewOrderPage.jsx` |

### frontend/src/components/site

| File                   | What it does                                   | Imports                                              | Imported by                                                                                                                                                                                                       |
| ---------------------- | ---------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Accordion.jsx`        | Questions and answers                          | -                                                    | `pages/public/home/ClosingSections.jsx`                                                                                                                                                                           |
| `GreenCard.jsx`        | Picture card beside the account forms          | -                                                    | `pages/auth/AuthCard.jsx`                                                                                                                                                                                         |
| `MintCard.jsx`         | Feature card                                   | -                                                    | `pages/public/home/FeatureSections.jsx`                                                                                                                                                                           |
| `PortraitCarousel.jsx` | Moving portraits on the home page              | `portraits.js`                                       | `pages/public/home/HeroSection.jsx`                                                                                                                                                                               |
| `PortraitRing.jsx`     | Portraits in a ring                            | `portraits.js`                                       | `pages/public/home/ClosingSections.jsx`                                                                                                                                                                           |
| `SectionHeading.jsx`   | Section title                                  | -                                                    | `pages/public/home/ClosingSections.jsx`, `pages/public/home/FeatureSections.jsx`                                                                                                                                  |
| `SignUpLink.jsx`       | Sign-up link that counts clicks                | `utils/countEvent.js`, `components/ui/ArrowLink.jsx` | `components/layout/PublicLayout.jsx`, `components/layout/SiteFooter.jsx`, `pages/auth/LoginPage.jsx`, `pages/auth/RegisterForm.jsx`, `pages/public/home/ClosingSections.jsx`, `pages/public/home/HeroSection.jsx` |
| `portraits.js`         | Finds the 21 portraits with `import.meta.glob` | -                                                    | `PortraitCarousel.jsx`, `PortraitRing.jsx`, `pages/public/home/ClosingSections.jsx`                                                                                                                               |

### frontend/src/config

| File     | What it does              | Imports | Imported by                                |
| -------- | ------------------------- | ------- | ------------------------------------------ |
| `api.js` | Knows the backend address | -       | `hooks/useLiveQueue.js`, `services/api.js` |

### frontend/src/context

| File              | What it does                           | Imports                      | Imported by                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------- | -------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AuthContext.jsx` | Holds the user; login, sign-up, logout | `services/api.js`, `auth.js` | `main.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `auth.js`         | `useAuth` and each role's home         | -                            | `hooks/usePayments.js`, `components/layout/AccountMenu.jsx`, `components/layout/AppLayout.jsx`, `components/layout/AppShell.jsx`, `components/layout/ProtectedRoute.jsx`, `components/layout/PublicLayout.jsx`, `components/layout/SessionGate.jsx`, `components/layout/SiteFooter.jsx`, `AuthContext.jsx`, `pages/NotFoundPage.jsx`, `pages/auth/ChangePasswordPage.jsx`, `pages/auth/LoginPage.jsx`, `pages/auth/RegisterForm.jsx`, `pages/public/HomePage.jsx`, `pages/student/ReceiptPage.jsx` |
| `live.js`         | Live state and the refetch interval    | -                            | `hooks/usePayments.js`, `components/layout/AppShell.jsx`, `components/layout/LiveBadge.jsx`, `hooks/useOrders.js`, `hooks/useShopQueue.js`, `hooks/useShops.js`                                                                                                                                                                                                                                                                                                                                    |

### frontend/src

| File         | What it does                          | Imports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Imported by |
| ------------ | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `main.jsx`   | Entry point: providers, router, theme | `components/layout/Notifications.jsx`, `context/AuthContext.jsx`, `styles/index.css`, `router.jsx`, `utils/theme.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Entry point |
| `router.jsx` | All addresses, guards and lazy pages  | `components/layout/ProtectedRoute.jsx`, `components/layout/PublicLayout.jsx`, `components/layout/RootLayout.jsx`, `components/layout/RouteError.jsx`, `components/layout/SessionGate.jsx`, `pages/NotFoundPage.jsx`, `pages/auth/ChangePasswordPage.jsx`, `pages/auth/LoginPage.jsx`, `pages/auth/RegisterPage.jsx`, `pages/auth/RegisterShopPage.jsx`, `pages/public/HomePage.jsx`, `pages/public/PrivacyPage.jsx`, `pages/public/TermsPage.jsx`, `components/layout/AppShell.jsx`, `pages/student/ShopsPage.jsx`, `pages/student/NewOrderPage.jsx`, `pages/student/MyOrdersPage.jsx`, `pages/student/OrderPage.jsx`, `pages/student/ReceiptPage.jsx`, `pages/student/PaymentsPage.jsx`, `pages/shop/QueuePage.jsx`, `pages/shop/CollectPage.jsx`, `pages/shop/SettingsPage.jsx`, `pages/shop/PaymentsPage.jsx`, `pages/admin/AdminPage.jsx`, `pages/admin/PeoplePage.jsx`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/AdminPaymentsPage.jsx` | `main.jsx`  |

### frontend/src/pages

| File               | What it does    | Imports                                                              | Imported by  |
| ------------------ | --------------- | -------------------------------------------------------------------- | ------------ |
| `NotFoundPage.jsx` | Unknown address | `components/ui/styles.js`, `context/auth.js`, `hooks/usePageMeta.js` | `router.jsx` |

### frontend/src/pages/auth

| File                     | What it does                           | Imports                                                                                                                                                                                                                                                                                              | Imported by                                                          |
| ------------------------ | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `AuthCard.jsx`           | Frame of the login and password pages  | `components/layout/PublicLayout.jsx`, `components/site/GreenCard.jsx`, `hooks/usePageMeta.js`                                                                                                                                                                                                        | `ChangePasswordPage.jsx`, `LoginPage.jsx`                            |
| `ChangePasswordPage.jsx` | Own or temporary password              | `components/ui/Button.jsx`, `components/ui/PasswordInput.jsx`, `context/auth.js`, `hooks/useServerErrors.js`, `utils/notify.js`, `AuthCard.jsx`, `rules.js`                                                                                                                                          | `router.jsx`                                                         |
| `LoginPage.jsx`          | Login                                  | `components/site/SignUpLink.jsx`, `components/ui/Button.jsx`, `components/ui/EmailInput.jsx`, `components/ui/PasswordInput.jsx`, `context/auth.js`, `utils/rules.js`, `AuthCard.jsx`                                                                                                                 | `router.jsx`                                                         |
| `RegisterForm.jsx`       | Student sign-up form                   | `components/site/SignUpLink.jsx`, `components/ui/Button.jsx`, `components/ui/Field.jsx`, `components/ui/EmailInput.jsx`, `components/ui/PasswordInput.jsx`, `context/auth.js`, `hooks/useServerErrors.js`, `utils/countEvent.js`, `utils/rules.js`, `rules.js`, `SignUpParts.jsx`, `useBotCheck.jsx` | `RegisterSection.jsx`                                                |
| `RegisterPage.jsx`       | Student sign-up page                   | `components/layout/PublicLayout.jsx`, `hooks/usePageMeta.js`, `RegisterSection.jsx`                                                                                                                                                                                                                  | `router.jsx`                                                         |
| `RegisterSection.jsx`    | Sign-up section, also on the home page | `RegisterForm.jsx`                                                                                                                                                                                                                                                                                   | `RegisterPage.jsx`, `pages/public/HomePage.jsx`                      |
| `RegisterShopForm.jsx`   | Request for a new shop                 | `components/ui/Button.jsx`, `components/ui/EmailInput.jsx`, `components/ui/Field.jsx`, `components/ui/PasswordInput.jsx`, `hooks/useServerErrors.js`, `services/api.js`, `utils/format.js`, `utils/rules.js`, `rules.js`, `SignUpParts.jsx`, `useBotCheck.jsx`                                       | `RegisterShopPage.jsx`                                               |
| `RegisterShopPage.jsx`   | Page of the shop request               | `components/layout/PublicLayout.jsx`, `hooks/usePageMeta.js`, `RegisterShopForm.jsx`                                                                                                                                                                                                                 | `router.jsx`                                                         |
| `SignUpParts.jsx`        | Hidden bot field and agreement text    | -                                                                                                                                                                                                                                                                                                    | `RegisterForm.jsx`, `RegisterShopForm.jsx`                           |
| `Turnstile.jsx`          | Cloudflare widget                      | `utils/theme.js`                                                                                                                                                                                                                                                                                     | `useBotCheck.jsx`                                                    |
| `rules.js`               | Rules for names and new passwords      | `utils/rules.js`                                                                                                                                                                                                                                                                                     | `ChangePasswordPage.jsx`, `RegisterForm.jsx`, `RegisterShopForm.jsx` |
| `useBotCheck.jsx`        | State of the bot check                 | `Turnstile.jsx`                                                                                                                                                                                                                                                                                      | `RegisterForm.jsx`, `RegisterShopForm.jsx`                           |

### frontend/src/pages/public

| File              | What it does                       | Imports                                                                                                                                                                                            | Imported by                        |
| ----------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `HomePage.jsx`    | Home page                          | `context/auth.js`, `hooks/usePageMeta.js`, `pages/auth/RegisterSection.jsx`, `pages/public/home/ClosingSections.jsx`, `pages/public/home/FeatureSections.jsx`, `pages/public/home/HeroSection.jsx` | `router.jsx`                       |
| `LegalPage.jsx`   | Frame of the legal pages           | `hooks/usePageMeta.js`                                                                                                                                                                             | `PrivacyPage.jsx`, `TermsPage.jsx` |
| `PrivacyPage.jsx` | Privacy policy and counting choice | `components/ui/Button.jsx`, `utils/consent.js`, `LegalPage.jsx`                                                                                                                                    | `router.jsx`                       |
| `TermsPage.jsx`   | Terms                              | `LegalPage.jsx`                                                                                                                                                                                    | `router.jsx`                       |

### frontend/src/pages/public/home

| File                  | What it does                      | Imports                                                                                                                                                                     | Imported by                 |
| --------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `ClosingSections.jsx` | People, roles, numbers, questions | `components/site/Accordion.jsx`, `components/site/portraits.js`, `components/site/PortraitRing.jsx`, `components/site/SectionHeading.jsx`, `components/site/SignUpLink.jsx` | `pages/public/HomePage.jsx` |
| `FeatureSections.jsx` | Features and steps                | `components/site/MintCard.jsx`, `components/site/SectionHeading.jsx`, `components/ui/styles.js`                                                                             | `pages/public/HomePage.jsx` |
| `HeroSection.jsx`     | First screen                      | `components/site/PortraitCarousel.jsx`, `components/site/SignUpLink.jsx`                                                                                                    | `pages/public/HomePage.jsx` |

### frontend/src/styles

| File        | What it does                        | Imports | Imported by |
| ----------- | ----------------------------------- | ------- | ----------- |
| `index.css` | Tailwind theme, fonts, print styles | -       | `main.jsx`  |

### frontend/src/utils

| File            | What it does                                  | Imports                         | Imported by                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------- | --------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `consent.js`    | Answer about visit counting                   | -                               | `components/layout/CookieBanner.jsx`, `hooks/useVisitCounter.js`, `pages/public/PrivacyPage.jsx`, `countEvent.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `countEvent.js` | Counts sign-up clicks and sign-ups            | `services/api.js`, `consent.js` | `components/site/SignUpLink.jsx`, `pages/auth/RegisterForm.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `file.js`       | Checks a file and counts pages in the browser | -                               | `components/orders/FileDrop.jsx`, `pages/student/NewOrderPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `format.js`     | Money, dates, sizes and labels                | -                               | `components/payments/PayOnline.jsx`, `components/payments/PaymentHistory.jsx`, `pages/admin/AdminPaymentsPage.jsx`, `pages/shop/PaymentsPage.jsx`, `components/admin/AdminModals.jsx`, `components/admin/ShopRequests.jsx`, `components/orders/FileDrop.jsx`, `components/orders/OrderCard.jsx`, `components/orders/PriceSummary.jsx`, `components/orders/Receipt.jsx`, `components/orders/StatusTimeline.jsx`, `components/shop/ConfirmCollection.jsx`, `components/shop/OrderPanel.jsx`, `components/shop/QueueTable.jsx`, `components/shop/ShopCard.jsx`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/AdminPage.jsx`, `pages/admin/PeoplePage.jsx`, `pages/auth/RegisterShopForm.jsx`, `pages/shop/CollectPage.jsx`, `pages/shop/QueuePage.jsx`, `pages/shop/SettingsPage.jsx`, `pages/student/NewOrderPage.jsx`, `pages/student/OrderPage.jsx` |
| `notify.js`     | Success and error toasts                      | -                               | `hooks/usePayments.js`, `components/admin/AdminModals.jsx`, `components/admin/ManageModals.jsx`, `components/admin/ShopRequests.jsx`, `components/layout/AccountMenu.jsx`, `components/orders/FileButtons.jsx`, `components/shop/ConfirmCollection.jsx`, `components/shop/NextStep.jsx`, `components/shop/OrderPanel.jsx`, `components/shop/RejectModal.jsx`, `hooks/useLiveQueue.js`, `hooks/useServerErrors.js`, `pages/auth/ChangePasswordPage.jsx`, `pages/shop/SettingsPage.jsx`, `pages/student/NewOrderPage.jsx`, `pages/student/OrderPage.jsx`                                                                                                                                                                                                                                                                                                 |
| `rules.js`      | Form rules                                    | -                               | `components/admin/AdminModals.jsx`, `pages/auth/LoginPage.jsx`, `pages/auth/RegisterForm.jsx`, `pages/auth/RegisterShopForm.jsx`, `pages/auth/rules.js`, `pages/shop/SettingsPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `statusMeta.js` | Label, colour and icon of each status         | -                               | `components/payments/labels.js`, `components/orders/FileButtons.jsx`, `components/orders/Receipt.jsx`, `components/orders/StatusTimeline.jsx`, `components/shop/OrderPanel.jsx`, `components/shop/QueueTable.jsx`, `components/ui/Badge.jsx`, `hooks/useOrders.js`, `pages/admin/AdminOrdersPage.jsx`, `pages/shop/CollectPage.jsx`, `pages/shop/QueuePage.jsx`, `pages/student/OrderPage.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `theme.js`      | Reads, applies and saves the theme            | -                               | `components/layout/ThemeToggle.jsx`, `main.jsx`, `pages/auth/Turnstile.jsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

### Tests and what they reach

| Test file                                              | Source files it imports directly                                                                                                                                                                                                                                |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/tests/payments.test.js`                       | `app.js`, `config/env.js`, `models/Order.js`, `models/Payment.js`, `models/Shop.js`, `services/payment.service.js`                                                                                                                                              |
| `frontend/src/components/payments/payments.test.jsx`   | `pages/admin/AdminPaymentsPage.jsx`, `pages/shop/PaymentsPage.jsx`, `services/api.js`, `services/razorpay.js`, `pages/student/MyOrdersPage.jsx`, `pages/student/PaymentsPage.jsx`, `components/shop/ConfirmCollection.jsx`, `components/payments/PayOnline.jsx` |
| `backend/tests/admin.test.js`                          | `app.js`, `models/Order.js`, `models/Shop.js`, `models/User.js`                                                                                                                                                                                                 |
| `backend/tests/api.test.js`                            | `app.js`, `models/Order.js`, `models/Shop.js`, `models/User.js`, `scripts/seed.js`                                                                                                                                                                              |
| `backend/tests/cors.test.js`                           | `app.js`                                                                                                                                                                                                                                                        |
| `backend/tests/files.test.js`                          | `app.js`, `models/Order.js`, `models/Shop.js`, `models/User.js`, `scripts/cleanup.js`, `services/pdf.service.js`, `services/scan.service.js`, `services/storage.service.js`, `services/transition.service.js`                                                   |
| `backend/tests/hardening.test.js`                      | `app.js`, `models/User.js`, `services/admin.service.js`, `services/auth.service.js`, `services/pdf.service.js`, `services/storage.service.js`, `socket.js`, `utils/AppError.js`                                                                                 |
| `backend/tests/launch.test.js`                         | `app.js`, `config/pages.js`, `models/PageVisit.js`, `models/User.js`                                                                                                                                                                                            |
| `backend/tests/permissions.test.js`                    | `app.js`, `routes/admin.js`, `routes/auth.js`, `routes/orders.js`, `routes/payments.js`, `routes/shopAdmin.js`, `routes/shops.js`                                                                                                                               |
| `backend/tests/race.test.js`                           | `scripts/cleanup.js`, `models/Order.js`, `models/Shop.js`, `models/User.js`, `services/order.service.js`, `services/storage.service.js`, `services/transition.service.js`                                                                                       |
| `backend/tests/session.test.js`                        | `app.js`, `models/RevokedSession.js`, `models/User.js`, `socket.js`                                                                                                                                                                                             |
| `backend/tests/shopRequests.test.js`                   | `app.js`, `models/Shop.js`, `models/ShopRequest.js`, `models/User.js`                                                                                                                                                                                           |
| `backend/tests/socket.test.js`                         | `app.js`, `socket.js`                                                                                                                                                                                                                                           |
| `backend/tests/storage.test.js`                        | `services/storage.service.js`                                                                                                                                                                                                                                   |
| `backend/tests/unit.test.js`                           | `config/env.js`, `services/pdf.service.js`, `services/pricing.service.js`, `services/receipt.service.js`, `services/transition.service.js`, `utils/text.js`, `validators.js`                                                                                    |
| `frontend/src/components/admin/ShopRequests.test.jsx`  | `services/api.js`, `components/admin/ShopRequests.jsx`                                                                                                                                                                                                          |
| `frontend/src/components/layout/CookieBanner.test.jsx` | `components/layout/CookieBanner.jsx`                                                                                                                                                                                                                            |
| `frontend/src/components/layout/PublicLayout.test.jsx` | `context/auth.js`, `pages/auth/LoginPage.jsx`, `pages/auth/RegisterPage.jsx`, `components/layout/PublicLayout.jsx`                                                                                                                                              |
| `frontend/src/components/orders/FileButtons.test.jsx`  | `utils/notify.js`, `components/shop/QueueTable.jsx`, `components/orders/FileButtons.jsx`, `components/orders/OrderCard.jsx`                                                                                                                                     |
| `frontend/src/components/orders/FileDrop.test.jsx`     | `components/orders/FileDrop.jsx`                                                                                                                                                                                                                                |
| `frontend/src/components/shop/QrScanner.test.jsx`      | `components/shop/QrScanner.jsx`                                                                                                                                                                                                                                 |
| `frontend/src/components/ui/Badge.test.jsx`            | `utils/statusMeta.js`, `components/ui/Badge.jsx`                                                                                                                                                                                                                |
| `frontend/src/components/ui/PasswordInput.test.jsx`    | `components/ui/PasswordInput.jsx`                                                                                                                                                                                                                               |
| `frontend/src/config/api.test.js`                      | `config/api.js`                                                                                                                                                                                                                                                 |
| `frontend/src/hooks/useLiveQueue.test.jsx`             | `hooks/useLiveQueue.js`                                                                                                                                                                                                                                         |
| `frontend/src/pages/admin/admin.test.jsx`              | `services/api.js`, `pages/admin/AdminOrdersPage.jsx`, `pages/admin/AdminPage.jsx`, `pages/admin/PeoplePage.jsx`                                                                                                                                                 |
| `frontend/src/pages/auth/RegisterForm.test.jsx`        | `components/site/SignUpLink.jsx`, `context/auth.js`, `services/api.js`, `utils/consent.js`, `pages/auth/RegisterForm.jsx`                                                                                                                                       |
| `frontend/src/pages/auth/RegisterShopForm.test.jsx`    | `services/api.js`, `pages/auth/RegisterShopForm.jsx`                                                                                                                                                                                                            |
| `frontend/src/pages/public/public.test.jsx`            | `components/layout/RootLayout.jsx`, `services/api.js`, `pages/public/PrivacyPage.jsx`                                                                                                                                                                           |
| `frontend/src/pages/shop/SettingsPage.test.jsx`        | `services/api.js`, `pages/shop/SettingsPage.jsx`                                                                                                                                                                                                                |
| `frontend/src/pages/student/NewOrderPage.test.jsx`     | `services/api.js`, `pages/student/NewOrderPage.jsx`                                                                                                                                                                                                             |
| `frontend/src/utils/format.test.js`                    | `utils/format.js`                                                                                                                                                                                                                                               |
| `frontend/src/utils/rules.test.js`                     | `pages/auth/rules.js`, `utils/rules.js`                                                                                                                                                                                                                         |

`backend/tests/helpers.js` starts the temporary database and makes users, shops and files. `frontend/src/test/setup.js` prepares jsdom. `permissions.test.js` fails when a route has no rule for every role.
