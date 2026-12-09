// Smallest and largest investment we allow, in pounds
export const MIN_AMOUNT = 0.01
export const MAX_AMOUNT = 1_000_000

// Check an investment amount. Returns an error message, or null when the amount is valid.
export function validateAmount(amount) {
    // Must be a real number (not text, not missing, not NaN or Infinity)
    if (typeof amount !== 'number' || !Number.isFinite(amount)) {
        return 'Amount must be a number.'
    }

    // Must be at least 1 penny
    if (amount < MIN_AMOUNT) {
        return 'Amount must be at least £0.01.'
    }

    // Must not exceed the upper limit
    if (amount > MAX_AMOUNT) {
        return 'Amount cannot be more than £1,000,000.'
    }

    // Money has at most 2 decimal places (pence); rounding to pence must not change the value
    if (Math.round(amount * 100) / 100 !== amount) {
        return 'Amount can have at most 2 decimal places.'
    }

    // No problems found
    return null
}
