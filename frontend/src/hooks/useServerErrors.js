import { useCallback } from 'react';
import { notifyError } from '../utils/notify.js';

/** Puts the server's field errors under their inputs, and shows anything else as a toast. */
export function useServerErrors(setError, fields) {
  return useCallback(
    (error) => {
      const known = (Array.isArray(error.details) ? error.details : []).filter((d) =>
        fields.includes(d.field),
      );
      known.forEach(({ field, message }, i) =>
        setError(field, { message }, { shouldFocus: i === 0 }),
      );
      if (known.length === 0) notifyError(error);
    },
    [setError, fields],
  );
}
