/**
 * One line of JSON per security event. Pass ids only: never names, emails, file names, links,
 * tokens or passwords.
 */
export const audit = (event, ids = {}) => console.info(JSON.stringify({ event, ...ids }));
