import cors from 'cors';

/** Only the frontend may call this backend from a browser, and it may send the session cookie. */
export const corsOptions = () => ({
  origin: process.env.APP_ORIGIN,
  credentials: true,
  maxAge: 600, // seconds a browser may remember the answer
});

export const allowFrontend = () => cors(corsOptions());
