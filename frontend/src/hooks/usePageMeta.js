import { useEffect } from 'react';

const SITE = 'PrintX';

function setTag(tag, key, name, attribute, value) {
  let element = document.head.querySelector(`${tag}[${key}="${name}"]`);
  if (!value) return element?.remove();
  if (!element) {
    element = document.head.appendChild(document.createElement(tag));
    element.setAttribute(key, name);
  }
  return element.setAttribute(attribute, value);
}

/** Names the browser tab. Only pages with a description may appear in search results. */
export function usePageMeta(title, description) {
  useEffect(() => {
    document.title = title.includes(SITE) ? title : `${title} · ${SITE}`;
    if (description) setTag('meta', 'name', 'description', 'content', description);
    setTag('meta', 'name', 'robots', 'content', description ? null : 'noindex');
    const address = window.location.origin + window.location.pathname;
    setTag('link', 'rel', 'canonical', 'href', description ? address : null);
  }, [title, description]);
}
