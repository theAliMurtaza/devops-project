/**
 * Validates quantity and sold as non-negative integers and computes remaining stock.
 * Throws an Error if input is invalid or if sold exceeds quantity.
 */
function calculateRemainingStock(quantity, sold) {
  if (!Number.isInteger(quantity) || !Number.isInteger(sold)) {
    throw new Error('quantity and sold must be integers');
  }

  if (quantity < 0 || sold < 0) {
    throw new Error('quantity and sold must be non-negative integers');
  }

  if (sold > quantity) {
    throw new Error('sold cannot exceed quantity');
  }

  return quantity - sold;
}

module.exports = { calculateRemainingStock };
