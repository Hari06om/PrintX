const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
let loading;

/** Loaded at the first payment, so nobody else contacts Razorpay. */
function loadCheckout() {
  loading ??= new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: SCRIPT, async: true });
    script.onload = resolve;
    script.onerror = () => {
      loading = undefined; // the next click tries again
      script.remove();
      reject(new Error('Could not open the payment page. Check your connection and try again.'));
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * Opens Razorpay's own window. Card and UPI details are typed there and never reach PrintX.
 * Returns what Razorpay says about a payment, or null when the window was closed.
 */
export async function openCheckout(checkout, { description, name, email }) {
  await loadCheckout();
  return new Promise((resolve) => {
    new window.Razorpay({
      key: checkout.keyId,
      order_id: checkout.razorpayOrderId,
      amount: checkout.amountPaise,
      currency: checkout.currency,
      name: 'PrintX',
      description,
      prefill: { name, email },
      handler: (answer) =>
        resolve({
          razorpayPaymentId: answer.razorpay_payment_id,
          signature: answer.razorpay_signature,
        }),
      modal: { ondismiss: () => resolve(null) },
    }).open();
  });
}
