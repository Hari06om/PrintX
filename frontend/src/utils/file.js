export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PDF = /\.pdf$/i;
const IMAGE = /\.(jpe?g|png)$/i;
export const isImage = (file) => IMAGE.test(file.name);

/** Quick checks before the upload. The server checks the content again. */
export function checkFile(file) {
  if (!PDF.test(file.name) && !IMAGE.test(file.name)) {
    return 'Only PDF, JPG and PNG files can be printed.';
  }
  if (file.size > MAX_FILE_BYTES) return 'This file is over 10 MB. Choose a smaller one.';
  if (file.size === 0) return 'This file is empty. Choose another one.';
  return null;
}

/** Counts pages for the price estimate. pdf-lib loads only when it is needed. */
export async function countPages(file) {
  if (isImage(file)) return 1;
  const { PDFDocument } = await import('pdf-lib');
  try {
    const pdf = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    return pdf.getPageCount();
  } catch (err) {
    throw new Error(
      /encrypted/i.test(err.message)
        ? 'This PDF has a password. Remove the password and choose it again.'
        : 'We could not read this PDF. It may be damaged. Export it again.',
      { cause: err },
    );
  }
}
