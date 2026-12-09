export function calculatePurchase(amount, price) {
    // Work out how many ounces of gold the money buys at this price
    const GoldPurchased= amount / price

    // Round the result to four decimal places
    return Number(GoldPurchased.toFixed(4))
}
