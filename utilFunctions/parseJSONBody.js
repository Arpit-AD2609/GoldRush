export function parseJSONBody(req) {

    return new Promise((resolve, reject) => {

        // Store the incoming request data
        let body = ''

        // Receive and combine incoming chunks of data
        req.on('data', (chunk) => {
            body += chunk
        })

        // Execute when all the data has been received
        req.on('end', () => {
            try {
                // Convert JSON text into a JavaScript object
                const parsedData = JSON.parse(body)

                // Return the parsed data
                resolve(parsedData)

            } catch (err) {
                reject(err)
            }
        })

        // Handle errors while receiving data
        req.on('error', reject)
    })
}