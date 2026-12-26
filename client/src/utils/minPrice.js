// Razorpay cannot take a payment under ₹1, so a price between 0 and 1 is a listing nobody can buy.
// Mirrors server/lib/minPrice.js. Free (0) is always fine.
export const priceTooLow = (price, what) =>
  Number(price) > 0 && Number(price) < 1 && `Paid ${what} must be at least ₹1. Set a higher price, or make it free (₹0).`;
