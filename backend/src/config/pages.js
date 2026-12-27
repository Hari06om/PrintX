/** The pages of the app. A test compares them with frontend/src/router.jsx. */
export const PAGES = new Set([
  '/',
  '/login',
  '/register',
  '/register/shop',
  '/password',
  '/privacy',
  '/terms',
  '/shops',
  '/shops/:id/order',
  '/orders',
  '/orders/:id',
  '/orders/:id/receipt',
  '/payments',
  '/shop/queue',
  '/shop/collect',
  '/shop/payments',
  '/shop/settings',
  '/admin',
  '/admin/people',
  '/admin/orders',
  '/admin/payments',
]);
/** Addresses that only lead to another page. */
export const REDIRECTS = new Set(['/shop']);

/** `/Orders/<id>/` becomes `/orders/:id`. Like React Router, it ignores case and a final slash. */
export const toPattern = (path) =>
  path
    .toLowerCase()
    .replace(/\/[a-f\d]{24}(?=\/|$)/g, '/:id')
    .replace(/(?<=.)\/$/, '');

export function isPage(path) {
  const pattern = toPattern(path);
  return PAGES.has(pattern) || REDIRECTS.has(pattern);
}
