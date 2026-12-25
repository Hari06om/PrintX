import { toast } from 'sonner';

/** Success closes by itself; errors stay until closed. */
export const notifySuccess = (message) => toast.success(message, { duration: 4000 });
export const notifyError = (error) =>
  toast.error(typeof error === 'string' ? error : error.message, {
    duration: Infinity,
    closeButton: true,
    id: typeof error === 'string' ? error : error.message, // the same error shows once
  });
