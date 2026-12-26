/** Form rules shared by several screens. The server checks the same limits again. */
export const wholeNumber = (min, max) => ({
  validate: (v) =>
    (/^\s*\d+\s*$/.test(v) && Number(v) >= min && Number(v) <= max) ||
    `Enter a whole number from ${min} to ${max}.`,
});

export const rateRules = {
  validate: (v) =>
    (/^\s*\d+(\.\d{1,2})?\s*$/.test(v) && Number(v) > 0 && Number(v) <= 1000) ||
    'Enter a rate above zero, such as 2 or 2.50.',
};

export const emailRules = {
  required: 'Enter your email.',
  pattern: { value: /^\s*\S+@\S+\.\S+\s*$/, message: 'Enter a valid email.' },
  validate: (v) => v.trim().length <= 120 || 'Use at most 120 characters.',
};

export const textRules = (max) => ({
  validate: (v) => {
    const { length } = v.trim();
    if (length < 2) return 'Enter at least 2 characters.';
    return length <= max || `Use at most ${max} characters.`;
  },
});
