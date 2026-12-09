import path from 'node:path'
import fs from 'node:fs/promises'

export async function logTransaction(amount, price, goldPurchased) {

    const currentTimestamp= new Date().toISOString()

   // One readable line per purchase; money is always shown with 2 decimal places
   const transaction = `${currentTimestamp}, amount paid: £${amount.toFixed(2)}, price per Oz: £${price.toFixed(2)}, gold purchased: ${goldPurchased} Oz`

    const filePath= path.join(

        import.meta.dirname,
        '..',
        'data',
        'transactions.txt'
    )
       await fs.appendFile(filePath, transaction + '\n')
      return transaction
}
