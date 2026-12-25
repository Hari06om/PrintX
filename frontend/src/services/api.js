import { API_URL } from '../config/api.js';

/** The only file that talks to the server. Every failure becomes an ApiError. */
export class ApiError extends Error {
  constructor(status, { code, message, details } = {}) {
    super(message ?? 'Something went wrong. Please try again.');
    this.name = 'ApiError';
    this.status = status;
    this.code = code ?? 'UNKNOWN';
    this.details = details;
  }
}

let onSessionEnd = () => {};
export const setSessionEndHandler = (handler) => {
  onSessionEnd = handler;
};

function toError(status, body) {
  const error = new ApiError(status, body?.error);
  if (error.code === 'UNAUTHENTICATED') onSessionEnd();
  return error;
}

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null; // for example an HTML page from the host while the server restarts
  }
};

const offline = () =>
  new ApiError(0, {
    code: 'OFFLINE',
    message: 'Could not reach PrintX. Check your connection and try again.',
  });

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      credentials: 'include', // the session cookie
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw offline();
  }
  if (res.status === 204) return null;
  const data = parse(await res.text());
  if (!res.ok) throw toError(res.status, data);
  if (!data) throw new ApiError(res.status);
  return data;
}

/** A file instead of JSON. Failures are the same ApiErrors. */
export async function apiFile(path) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { credentials: 'include' });
    if (res.ok) return await res.blob();
  } catch {
    throw offline();
  }
  throw toError(res.status, parse(await res.text()));
}

/** XMLHttpRequest, because fetch does not report upload progress. */
export function uploadOrder({ file, requestId, onProgress, ...fields }) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => form.append(key, value));
    form.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/orders`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Idempotency-Key', requestId);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      const data = parse(xhr.responseText);
      if (xhr.status === 201 && data) resolve(data);
      else reject(toError(xhr.status, data));
    };
    xhr.onerror = () =>
      reject(
        new ApiError(0, {
          code: 'UPLOAD_STOPPED',
          message: 'The upload stopped. Your settings are saved. Try again.',
        }),
      );
    xhr.send(form);
  });
}

export const receiptPdfUrl = (orderId) => `${API_URL}/orders/${orderId}/receipt.pdf`;
export const orderFileUrl = (orderId) => `${API_URL}/orders/${orderId}/file`;
