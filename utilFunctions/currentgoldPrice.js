// Set the initial gold price
export let goldPrice = 2100

// Randomly increase or decrease the gold price
function updateGoldPrice() {

    // Generate a random number between -25 and +25
    const priceChange = (Math.random() * 50) - 25

    // Update the existing gold price
    goldPrice = goldPrice + priceChange

    // Prevent the price from becoming zero or negative
    goldPrice = Math.max(1, goldPrice)

    // Round the price to two decimal places
    goldPrice = Number(goldPrice.toFixed(2))

    console.log(`Current gold price: £${goldPrice}`)
}

// Automatically update prices at random intervals
export function startPriceUpdates() {

    // Generate a random delay between 1 and 15 seconds
    const delay = Math.floor(Math.random() * 15 + 1) * 1000

    setTimeout(() => {

        // Update the gold price
        updateGoldPrice()

        // Repeat the process with a new random delay
        startPriceUpdates()

    }, delay)
}