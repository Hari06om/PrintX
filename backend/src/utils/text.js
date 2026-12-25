/** Makes user text safe to place inside a regular expression. */
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Shortens a long file name but keeps its extension, so the shop still sees what it is. */
export function shortenFileName(name, max = 120) {
  if (name.length <= max) return name;
  const extension = name.slice(name.lastIndexOf('.')).slice(0, 10);
  return name.slice(0, max - extension.length) + extension;
}
