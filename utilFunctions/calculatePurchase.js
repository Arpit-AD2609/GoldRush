


export function calculatePurchase(amount, price) {
    // Calculate the total cost of the purchase
    const GoldPurchased= amount / price

    // Round the result to four decimal places
    return Number(GoldPurchased.toFixed(4))
}