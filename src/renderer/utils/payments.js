/**
 * Calculate the total amount paid up to a specific date for a reservation
 * @param {Object} reservation - The reservation object containing payments
 * @param {string} asOfDate - ISO date string up to which to calculate payments
 * @returns {number} Total paid amount
 */
export function calculateTotalPaidUpToDate(reservation, asOfDate) {
  if (!reservation || !reservation.payments) return 0;
  const date = new Date(asOfDate);
  return reservation.payments
    .filter(payment => payment.verification_status !== 'rejected')
    .filter(payment => new Date(payment.payment_date) <= date)
    .reduce((total, payment) => total + (payment.amount || 0), 0);
}

/**
 * Compute the remaining balance for a reservation
 * @param {Object} reservation - The reservation object
 * @param {string} asOfDate - ISO date string for calculation
 * @returns {number} Remaining balance
 */
export function computeRemainingBalance(reservation, asOfDate) {
  if (!reservation) return 0;
  const totalPaid = calculateTotalPaidUpToDate(reservation, asOfDate);
  return Math.max(0, (reservation.adjusted_price || 0) - totalPaid);
}