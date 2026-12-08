import path from 'node:path'
import fs from 'node:fs/promises'

export async function logTransaction(amount, price, goldPurchased) {

    const currentTimestamp= new Date().toISOString()

   const transaction = `${currentTimestamp}, amount paid: £${amount}, price per Oz: £${price}, gold sold: ${goldPurchased} Oz`

    const filePath= path.join(
        
        import.meta.dirname,
        '..',
        'data',
        'transactions.txt'
    )
       await fs.appendFile(filePath, transaction + '\n')
      return transaction
// transactions.txt2026-12-08T17:15:00.000Z, amount paid: £1000, price per Oz: £2100.00, gold sold: 0.4762 Oz


}
