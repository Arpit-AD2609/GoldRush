import { EventEmitter } from 'node:events'

// Create and export the event emitter
export const buyEventEmitter = new EventEmitter()

// Define what happens after a successful purchase
function displayTransaction(transaction) {
    console.log(`Transaction logged: ${transaction}`)
}

// Register the listener
buyEventEmitter.on('purchaseCompleted', displayTransaction)