const files = import.meta.glob('../../assets/photos/portrait-*.webp', {
  eager: true,
  import: 'default',
});

/** 21 portraits, in the order of their file names. */
export const portraits = Object.keys(files)
  .sort()
  .map((name) => files[name]);
