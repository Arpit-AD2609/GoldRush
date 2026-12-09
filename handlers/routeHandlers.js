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

// Security check: is this request really meant for THIS server and sent by OUR page?
// Returns an error message, or null when the request is trusted.
function checkRequestSource(req) {
    // The port the server is actually listening on (e.g. 8000)
    const port = req.socket.localPort

    // The only addresses this local server can legitimately be reached at
    const allowedHosts = [`127.0.0.1:${port}`, `localhost:${port}`]

    // Host check: blocks "DNS rebinding", where a malicious website points its own
    // domain name at 127.0.0.1 so the browser treats our server as part of that site.
    // Such requests still carry the attacker's domain in the Host header, so we refuse them.
    if (!allowedHosts.includes(req.headers.host)) {
        return 'Request host is not allowed.'
    }

    // Origin check: browsers add an Origin header saying which website sent the request.
    // If another site tries to make your browser buy gold here, its Origin will not match.
    // Tools like curl or Postman usually send no Origin header, so they are still allowed.
    const origin = req.headers.origin
    if (origin !== undefined && !allowedHosts.some((host) => origin === `http://${host}`)) {
        return 'Request origin is not allowed.'
    }

    // Everything matches, so the request is trusted
    return null
}

// Is the request body declared as JSON? Accepts parameters such as "; charset=utf-8".
function isJSONRequest(req) {
    // Take the part before any ";" and ignore case, e.g. "Application/JSON; charset=UTF-8" → "application/json"
    const mediaType = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
    return mediaType === 'application/json'
}

// POST /api/invest → buy gold with the amount sent in the request body
export async function handleInvest(req, res) {
    // 0a. Refuse requests from other websites or unexpected host names (403 Forbidden)
    const sourceError = checkRequestSource(req)
    if (sourceError) {
        return sendJSON(res, 403, { error: sourceError })
    }

    // 0b. Require a JSON content type (415 Unsupported Media Type).
    //     Other websites can send "text/plain" requests without asking permission, but a
    //     cross-site "application/json" request makes the browser ask our server first
    //     (a CORS preflight), which we never approve. This closes the cross-site purchase hole.
    if (!isJSONRequest(req)) {
        return sendJSON(res, 415, { error: 'Content-Type must be application/json.' })
    }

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
