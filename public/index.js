// ---------- Page elements ----------
const priceEl = document.getElementById('gold-price')
const priceStatusEl = document.getElementById('price-status')
const form = document.getElementById('invest-form')
const amountInput = document.getElementById('investment-amount')
const statusMessage = document.getElementById('status-message')

// Modal elements
const modal = document.getElementById('purchase-modal')
const modalTitle = document.getElementById('modal-title')
const modalAmount = document.getElementById('modal-amount')
const modalPriceLabel = document.getElementById('modal-price-label')
const modalPrice = document.getElementById('modal-price')
const modalGoldLabel = document.getElementById('modal-gold-label')
const modalGold = document.getElementById('modal-gold')
const modalNote = document.getElementById('modal-note')
const modalError = document.getElementById('modal-error')
const cancelBtn = document.getElementById('cancel-btn')
const confirmBtn = document.getElementById('confirm-btn')
const doneBtn = document.getElementById('done-btn')

// ---------- Settings and state ----------
// How often to ask the server for the latest price (2 seconds)
const PRICE_POLL_MS = 2000

// Same limits as utilFunctions/validateAmount.js on the server.
// The server repeats this check; this copy only gives quick feedback in the browser.
const MIN_AMOUNT = 0.01
const MAX_AMOUNT = 1_000_000

// The most recent price received from the server (null until the first one arrives)
let latestPrice = null

// The amount the user is about to buy with (kept while the confirm modal is open)
let pendingAmount = null

// True while a purchase request is being sent, so the modal cannot be closed mid-purchase
let isPurchasing = false

// Formats numbers as British pounds, e.g. 2100 → "£2,100.00"
const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })

// Formats numbers with 2 decimals but no "£" sign (the "£" is already in the HTML)
const plain2dp = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// Formats an ounce amount with 4 decimal places, e.g. 0.0476 → "0.0476 oz"
function formatOz(oz) {
    return `${oz.toFixed(4)} oz`
}

// ---------- Live price (polling) ----------
async function updatePrice() {
    try {
        // Ask the server for the current price; "no-store" stops the browser reusing an old answer
        const response = await fetch('/api/price', { cache: 'no-store' })

        // A non-2xx status (e.g. 500) counts as a failure
        if (!response.ok) throw new Error(`Status ${response.status}`)

        // Read the JSON body, e.g. { price: 2100 }
        const { price } = await response.json()

        // Briefly colour the price green or red when it goes up or down
        if (latestPrice !== null && price !== latestPrice) {
            flashPrice(price > latestPrice ? 'up' : 'down')
        }

        // Remember and display the new price
        latestPrice = price
        priceEl.textContent = plain2dp.format(price)

        // Only change the status text when it actually changes, so screen readers are not spammed
        setPriceStatus('Updates automatically', false)
    } catch {
        // Keep showing the last known price, but tell the user it may be out of date
        setPriceStatus('Price unavailable. Retrying…', true)
    } finally {
        // Ask again after the delay, whether this attempt worked or not.
        // setTimeout (not setInterval) means requests never pile up if the server is slow.
        setTimeout(updatePrice, PRICE_POLL_MS)
    }
}

// Update the small line under the price, and mark it as an error when needed
function setPriceStatus(text, isError) {
    if (priceStatusEl.textContent !== text) priceStatusEl.textContent = text
    priceStatusEl.classList.toggle('is-error', isError)
}

// Add a CSS class for 600 ms to highlight a price change
function flashPrice(direction) {
    priceEl.classList.remove('up', 'down')
    // Reading offsetWidth forces the browser to notice the class removal, so the flash can restart
    void priceEl.offsetWidth
    priceEl.classList.add(direction)
    setTimeout(() => priceEl.classList.remove(direction), 600)
}

// ---------- Input validation ----------
// Returns an error message for the typed amount, or null if it is fine
function validateAmount(amount) {
    if (!Number.isFinite(amount)) return 'Enter an amount to invest.'
    if (amount < MIN_AMOUNT) return 'Amount must be at least £0.01.'
    if (amount > MAX_AMOUNT) return 'Amount cannot be more than £1,000,000.'
    if (Math.round(amount * 100) / 100 !== amount) return 'Amount can have at most 2 decimal places (pence).'
    return null
}

// Show (or clear) the message under the form
function showFormMessage(text) {
    statusMessage.textContent = text
    // Mark the input as invalid for screen readers and styling when there is an error
    amountInput.setAttribute('aria-invalid', text ? 'true' : 'false')
}

// Clear the error as soon as the user starts fixing the amount
amountInput.addEventListener('input', () => showFormMessage(''))

// ---------- Step 1: submit → confirm modal ----------
form.addEventListener('submit', (event) => {
    // Stop the browser from reloading the page
    event.preventDefault()

    // valueAsNumber gives a number, or NaN when the field is empty or not a number
    const amount = amountInput.valueAsNumber

    // Check the amount before opening the modal
    const error = validateAmount(amount)
    if (error) {
        showFormMessage(error)
        amountInput.focus()
        return
    }

    // A purchase needs a price, so wait until the first price has loaded
    if (latestPrice === null) {
        showFormMessage('The live price has not loaded yet. Try again in a moment.')
        return
    }

    showFormMessage('')
    pendingAmount = amount
    openConfirmModal(amount, latestPrice)
})

// Fill the modal with an estimate and open it
function openConfirmModal(amount, price) {
    modalTitle.textContent = 'Confirm purchase'
    modalAmount.textContent = gbp.format(amount)
    modalPriceLabel.textContent = 'Current price per oz'
    modalPrice.textContent = gbp.format(price)
    modalGoldLabel.textContent = 'Estimated gold'
    modalGold.textContent = `≈ ${formatOz(amount / price)}`
    // The price can move before the user confirms, so say which price will be used
    modalNote.textContent = 'The price may change. The final price is set when you confirm.'
    modalError.textContent = ''

    // Show the confirm-state buttons and hide the summary-state button
    cancelBtn.hidden = false
    confirmBtn.hidden = false
    confirmBtn.disabled = false
    confirmBtn.textContent = 'Confirm purchase'
    doneBtn.hidden = true

    // showModal() opens the dialog on top of the page and traps keyboard focus inside it
    modal.showModal()
    confirmBtn.focus()
}

// ---------- Step 2: confirm → send purchase to the server ----------
confirmBtn.addEventListener('click', async () => {
    // Loading state: block double clicks and closing while the request runs
    isPurchasing = true
    confirmBtn.disabled = true
    cancelBtn.disabled = true
    confirmBtn.textContent = 'Processing…'
    modalError.textContent = ''

    try {
        // Send the amount as JSON to the server
        const response = await fetch('/api/invest', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount: pendingAmount }),
        })

        // The server answers with JSON in both success and error cases
        // (an empty object is used if the body is not valid JSON)
        const data = await response.json().catch(() => ({}))

        // Any non-2xx status means the purchase failed; show the server's reason
        if (!response.ok) throw new Error(data.error || 'The purchase failed.')

        // Success: switch the modal to its summary state
        showSummary(data)
    } catch (err) {
        // A network failure has no useful message, so explain it in plain words
        modalError.textContent = err instanceof TypeError
            ? 'Could not reach the server. Check that it is running and try again.'
            : err.message
        // Let the user retry or cancel
        confirmBtn.disabled = false
        confirmBtn.textContent = 'Try again'
    } finally {
        // The request is finished, so closing is allowed again
        isPurchasing = false
        cancelBtn.disabled = false
    }
})

// ---------- Step 3: show the purchase summary ----------
function showSummary({ amount, price, goldPurchased }) {
    modalTitle.textContent = 'Purchase complete'
    modalAmount.textContent = gbp.format(amount)
    modalPriceLabel.textContent = 'Price paid per oz'
    modalPrice.textContent = gbp.format(price)
    modalGoldLabel.textContent = 'Gold purchased'
    modalGold.textContent = formatOz(goldPurchased)
    modalNote.textContent = 'Your transaction has been recorded.'

    // Only the Done button is needed now
    cancelBtn.hidden = true
    confirmBtn.hidden = true
    doneBtn.hidden = false
    doneBtn.focus()

    // Clear the form, ready for the next purchase
    form.reset()
}

// ---------- Closing the modal ----------
// The Escape key fires a "cancel" event; ignore it while a purchase is being processed
modal.addEventListener('cancel', (event) => {
    if (isPurchasing) event.preventDefault()
})

// Whichever way the modal closes (Cancel, Done or Escape), put focus back on the amount field
modal.addEventListener('close', () => {
    pendingAmount = null
    amountInput.focus()
})

// ---------- Start ----------
// Load the first price straight away; updatePrice then schedules itself every 2 seconds
updatePrice()
