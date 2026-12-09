// The largest request body we accept (10 KB); a purchase only needs a few bytes
const MAX_BODY_BYTES = 10 * 1024

export function parseJSONBody(req) {

    return new Promise((resolve, reject) => {

        // Store the incoming request data
        let body = ''

        // Receive and combine incoming chunks of data
        req.on('data', (chunk) => {
            body += chunk

            // Stop early if someone sends far more data than a purchase needs
            if (body.length > MAX_BODY_BYTES) {
                // Mark the error so the route handler can answer with 413 (Payload Too Large)
                const err = new Error('Request body is too large')
                err.statusCode = 413
                reject(err)
                // Stop listening to the rest of the incoming data
                req.removeAllListeners('data')
                // Keep reading (and throwing away) the rest so the response can still be sent
                req.resume()
            }
        })

        // Execute when all the data has been received
        req.on('end', () => {
            try {
                // Convert JSON text into a JavaScript object
                const parsedData = JSON.parse(body)

                // Return the parsed data
                resolve(parsedData)

            } catch (err) {
                // Mark invalid JSON as the client's mistake (400 Bad Request)
                err.statusCode = 400
                reject(err)
            }
        })

        // Handle errors while receiving data
        req.on('error', reject)
    })
}
