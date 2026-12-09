import { getGoldPrice } from '../utilFunctions/getGoldPrice.js'
import { calculatePurchase } from '../utilFunctions/calculatePurchase.js'
import { parseJSONBody } from '../utilFunctions/parseJSONBody.js'
import { logTransaction } from '../utilFunctions/logTransaction.js'
import { validateAmount } from '../utilFunctions/validateAmount.js'
import { buyEventEmitter } from '../utilFunctions/buyEvents.js'
import { sendResponse } from '../utilFunctions/sendResponse.js'

// Small helper so every API answer is JSON with the same content type
function sendJSON(res, statusCode, data) {
    sendResponse(res, statusCode, 'application/json; charset=utf-8', JSON.stringify(data))
}

// GET /api/price → send the current simulated gold price
export function handleGetPrice(req, res) {
    sendJSON(res, 200, { price: getGoldPrice() })
}

// POST /api/invest → buy gold with the amount sent in the request body
export async function handleInvest(req, res) {
    // 1. Read and parse the JSON body, e.g. {"amount": 100}
    let body
    try {
        body = await parseJSONBody(req)
    } catch (err) {
        // 413 if the body was too large, otherwise 400 for invalid JSON
        const status = err.statusCode || 400
        const message = status === 413 ? 'Request is too large.' : 'Request body must be valid JSON.'
        return sendJSON(res, status, { error: message })
    }

    // 2. Validate the amount on the server (the browser check alone can be bypassed)
    const amount = body?.amount
    const validationError = validateAmount(amount)
    if (validationError) {
        return sendJSON(res, 400, { error: validationError })
    }

    // 3. Read the price ONCE, so the calculation, the log and the reply all use the same price
    //    even if the simulation changes the price while this request is running
    const price = getGoldPrice()

    // 4. Work out how much gold the amount buys
    const goldPurchased = calculatePurchase(amount, price)

    // 5. Save the transaction to the file BEFORE telling the user it succeeded
    let transaction
    try {
        transaction = await logTransaction(amount, price, goldPurchased)
    } catch (err) {
        // If saving fails, the purchase did not happen, so report an error instead of success
        console.error('Could not save transaction:', err)
        return sendJSON(res, 500, { error: 'The purchase could not be saved. Please try again.' })
    }

    // 6. Announce the completed purchase; listeners in buyEvents.js react to it
    buyEventEmitter.emit('purchaseCompleted', transaction)

    // 7. Reply with 201 Created and the purchase details for the summary modal
    sendJSON(res, 201, { amount, price, goldPurchased })
}

// Any /api/... path that does not exist
export function handleApiNotFound(req, res) {
    sendJSON(res, 404, { error: 'Not found.' })
}

// A known /api/... path called with the wrong HTTP method (e.g. GET /api/invest)
export function handleMethodNotAllowed(req, res, allowedMethod) {
    // The Allow header tells the client which method this path accepts
    res.setHeader('Allow', allowedMethod)
    sendJSON(res, 405, { error: `Use ${allowedMethod} for this endpoint.` })
}

// Used by server.js when something unexpected goes wrong
export function handleServerError(res) {
    sendJSON(res, 500, { error: 'Something went wrong on the server.' })
}
