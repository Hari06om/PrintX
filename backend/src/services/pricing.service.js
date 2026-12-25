import { AppError } from '../utils/AppError.js';

/** The rate is per printed side, so double-sided printing costs the same as single-sided. */
export function calculatePrice({ shop, pageCount, copies, colorMode, sides = 'single' }) {
  if (colorMode === 'color' && !shop.supports.color) {
    throw new AppError(422, 'OPTION_UNAVAILABLE', 'This shop does not print in colour.');
  }
  if (sides === 'double' && !shop.supports.duplex) {
    throw new AppError(422, 'OPTION_UNAVAILABLE', 'This shop does not print double-sided.');
  }
  const unitPricePaise =
    colorMode === 'color' ? shop.pricing.colorPerPagePaise : shop.pricing.bwPerPagePaise;
  return { unitPricePaise, totalPricePaise: unitPricePaise * pageCount * copies };
}
