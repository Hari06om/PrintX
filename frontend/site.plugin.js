import { loadEnv } from 'vite';

const PUBLIC_PAGES = ['/', '/register', '/register/shop', '/login', '/privacy', '/terms'];
const PRIVATE_PATHS = ['/api/', '/admin', '/orders', '/password', '/shop'];

/**
 * Link previews, sitemaps and robots.txt need the full site address. Render already provides
 * APP_ORIGIN and RENDER_EXTERNAL_URL during the build; VITE_SITE_URL overrides both.
 */
export function siteFiles() {
  let site;
  return {
    name: 'printx-site-files',
    configResolved({ mode, root, command, logger }) {
      const { VITE_SITE_URL } = loadEnv(mode, root, 'VITE_');
      const { APP_ORIGIN, RENDER_EXTERNAL_URL } = process.env;
      const known = VITE_SITE_URL || APP_ORIGIN || RENDER_EXTERNAL_URL;
      site = (known || 'http://localhost:4000').replace(/\/+$/, '');
      if (command === 'build' && !known) {
        logger.warn(`No VITE_SITE_URL: link previews and the sitemap will say ${site}.`);
      }
    },
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('__SITE_URL__', site) },
    generateBundle() {
      const emit = (fileName, lines) =>
        this.emitFile({ type: 'asset', fileName, source: `${lines.join('\n')}\n` });
      emit('robots.txt', [
        'User-agent: *',
        ...PRIVATE_PATHS.map((path) => `Disallow: ${path}`),
        '',
        `Sitemap: ${site}/sitemap.xml`,
      ]);
      emit('sitemap.xml', [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...PUBLIC_PAGES.map((path) => `  <url><loc>${site}${path}</loc></url>`),
        '</urlset>',
      ]);
    },
  };
}

const FIRST_FONTS = ['satoshi-400', 'satoshi-700', 'instrument-serif-latin-400-normal'];

/** Loads the fonts of the first screen together with the styles instead of after them. */
export const preloadFonts = () => ({
  name: 'printx-preload-fonts',
  transformIndexHtml: {
    order: 'post',
    handler(_html, { bundle = {} }) {
      const attrs = { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true };
      return Object.keys(bundle)
        .filter((file) => file.endsWith('.woff2') && FIRST_FONTS.some((f) => file.includes(f)))
        .map((file) => ({ tag: 'link', attrs: { ...attrs, href: `/${file}` }, injectTo: 'head' }));
    },
  },
});
