// Tests for GoldRush, using only Node's built-in test runner (run with: npm test)
import { test, describe, before, after, mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import http from 'node:http'

import { calculatePurchase } from '../utilFunctions/calculatePurchase.js'
import { validateAmount } from '../utilFunctions/validateAmount.js'
import { getContentType } from '../utilFunctions/getContentType.js'
import { buyEventEmitter } from '../utilFunctions/buyEvents.js'

const ROOT = path.join(import.meta.dirname, '..')
const TX_FILE = path.join(ROOT, 'data', 'transactions.txt')

// ---------- Unit tests ----------
describe('calculatePurchase', () => {
    test('divides amount by price and rounds to 4 decimals', () => {
        assert.equal(calculatePurchase(100, 2100), 0.0476)
        assert.equal(calculatePurchase(2100, 2100), 1)
    })
})

describe('validateAmount', () => {
    test('accepts valid amounts', () => {
        for (const amount of [0.01, 1, 100, 99.99, 0.29, 1_000_000]) {
            assert.equal(validateAmount(amount), null, `expected ${amount} to be valid`)
        }
    })
    test('rejects invalid amounts', () => {
        for (const amount of [undefined, null, '100', NaN, Infinity, 0, -5, 0.001, 1.234, 1_000_000.01]) {
            assert.equal(typeof validateAmount(amount), 'string', `expected ${amount} to be rejected`)
        }
    })
})

describe('getContentType', () => {
    test('maps known extensions and falls back safely', () => {
        assert.match(getContentType('.html'), /^text\/html/)
        assert.match(getContentType('.CSS'), /^text\/css/)
        assert.equal(getContentType('.txt'), 'application/octet-stream')
    })
})

describe('buy events', () => {
    test('a listener is registered for purchaseCompleted', () => {
        assert.ok(buyEventEmitter.listenerCount('purchaseCompleted') >= 1)
    })
})

describe('gold price simulation', () => {
    test('changes the price after a random 1–15 second delay', async () => {
        // Fake timers let us "fast forward" time instead of really waiting
        mock.timers.enable({ apis: ['setTimeout'] })
        // Math.random() = 0 → delay of 1 second and a price change of -25
        mock.method(Math, 'random', () => 0)
        const priceModule = await import('../utilFunctions/currentgoldPrice.js')
        const { getGoldPrice } = await import('../utilFunctions/getGoldPrice.js')

        assert.equal(getGoldPrice(), 2100)
        priceModule.startPriceUpdates()
        mock.timers.tick(999)
        assert.equal(getGoldPrice(), 2100, 'no change before 1 second')
        mock.timers.tick(1)
        assert.equal(getGoldPrice(), 2075, 'changed after 1 second')

        // Math.random() just under 1 → the longest delay (15 s)
        Math.random.mock.mockImplementation(() => 0.9999)
        mock.timers.tick(1000) // finishes the timer scheduled with random = 0
        const afterSecondChange = getGoldPrice()
        mock.timers.tick(14_999)
        assert.equal(getGoldPrice(), afterSecondChange, 'no change before 15 seconds')
        mock.timers.tick(1)
        assert.notEqual(getGoldPrice(), afterSecondChange, 'changed after 15 seconds')

        mock.timers.reset()
        mock.restoreAll()
    })
})

// ---------- Integration tests against the real server ----------
describe('HTTP server', () => {
    const PORT = 8200 + Math.floor(Math.random() * 500)
    const BASE = `http://127.0.0.1:${PORT}`
    let server
    let serverOutput = ''
    let originalTransactions = null

    before(async () => {
        // Back up the transaction log so the tests leave it exactly as it was
        originalTransactions = await fs.readFile(TX_FILE, 'utf8').catch(() => null)

        // Start "node server.js" as a separate process on a test port
        server = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
        server.stdout.on('data', (chunk) => { serverOutput += chunk })

        // Wait until the server prints that it is running
        await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Server did not start')), 5000)
            server.stdout.on('data', () => {
                if (serverOutput.includes('GoldRush running')) { clearTimeout(timer); resolve() }
            })
        })
    })

    after(async () => {
        server.kill()
        // Restore the original transaction log (or remove the one the tests created)
        if (originalTransactions === null) await fs.rm(TX_FILE, { force: true })
        else await fs.writeFile(TX_FILE, originalTransactions)
    })

    // Small helper for POST /api/invest
    const invest = (body) => fetch(`${BASE}/api/invest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
    })

    test('serves the page, styles and script', async () => {
        for (const [url, type] of [['/', 'text/html'], ['/index.css', 'text/css'], ['/index.js?v=1', 'text/javascript']]) {
            const res = await fetch(BASE + url)
            assert.equal(res.status, 200, url)
            assert.match(res.headers.get('content-type'), new RegExp(type), url)
        }
    })

    test('returns 404 for missing files', async () => {
        assert.equal((await fetch(`${BASE}/nope.html`)).status, 404)
    })

    test('never serves files outside public/', async () => {
        const attacks = ['/..%2fdata%2ftransactions.txt', '/..%2f..%2fetc%2fpasswd', '/%2e%2e/server.js', '/..%5cserver.js']
        for (const url of attacks) {
            const res = await fetch(BASE + url)
            assert.ok([400, 403, 404].includes(res.status), `${url} returned ${res.status}`)
            assert.doesNotMatch(await res.text(), /amount paid|import http|root:/, url)
        }
    })

    test('GET /api/price returns a positive number', async () => {
        const res = await fetch(`${BASE}/api/price`)
        assert.equal(res.status, 200)
        const { price } = await res.json()
        assert.ok(typeof price === 'number' && price > 0)
    })

    test('a valid purchase is calculated, saved and announced', async () => {
        const res = await invest({ amount: 250.5 })
        assert.equal(res.status, 201)
        const data = await res.json()

        // The response uses one price for the whole calculation
        assert.equal(data.amount, 250.5)
        assert.equal(data.goldPurchased, calculatePurchase(250.5, data.price))

        // The transaction was written to the file before the response was sent
        const log = await fs.readFile(TX_FILE, 'utf8')
        assert.match(log, new RegExp(`amount paid: £250\\.50, price per Oz: £${data.price.toFixed(2)}, gold purchased: ${data.goldPurchased} Oz`))

        // The EventEmitter listener printed the transaction
        await new Promise((r) => setTimeout(r, 100))
        assert.match(serverOutput, /Transaction logged: .*amount paid: £250\.50/)
    })

    test('invalid purchases are rejected with 400', async () => {
        const bad = ['not json', '', {}, { amount: '100' }, { amount: 0 }, { amount: -10 }, { amount: 1.234 }, { amount: 2_000_000 }, { amount: null }]
        for (const body of bad) {
            const res = await invest(body)
            assert.equal(res.status, 400, `body ${JSON.stringify(body)}`)
            assert.ok((await res.json()).error)
        }
    })

    test('oversized bodies are rejected with 413', async () => {
        const res = await invest(JSON.stringify({ amount: 1, padding: 'x'.repeat(20_000) }))
        assert.equal(res.status, 413)
    })

    test('wrong methods and unknown API paths are handled', async () => {
        assert.equal((await fetch(`${BASE}/api/invest`)).status, 405)
        assert.equal((await fetch(`${BASE}/api/price`, { method: 'POST' })).status, 405)
        assert.equal((await fetch(`${BASE}/api/nothing`)).status, 404)
    })

    // Sends POST /api/invest with any headers we like (fetch does not allow changing Host)
    const rawInvest = (headers, body = '{"amount":10}') => new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: PORT, path: '/api/invest', method: 'POST', headers }, (res) => {
            res.resume()
            resolve(res.statusCode)
        })
        req.on('error', reject)
        req.end(body)
    })

    test('purchases must declare a JSON content type', async () => {
        // Rejected: missing or non-JSON content types (what a cross-site form or text/plain request would send)
        assert.equal(await rawInvest({}), 415, 'no content type')
        assert.equal(await rawInvest({ 'Content-Type': 'text/plain' }), 415, 'text/plain')
        assert.equal(await rawInvest({ 'Content-Type': 'application/x-www-form-urlencoded' }), 415, 'form')
        assert.equal(await rawInvest({ 'Content-Type': 'application/jsonp' }), 415, 'look-alike type')
        // Accepted: JSON with parameters and in any letter case
        assert.equal(await rawInvest({ 'Content-Type': 'application/json; charset=utf-8' }), 201)
        assert.equal(await rawInvest({ 'Content-Type': 'Application/JSON' }), 201)
    })

    test('purchases from other websites are rejected', async () => {
        const json = { 'Content-Type': 'application/json' }
        for (const origin of ['http://evil.example', 'null', `https://127.0.0.1:${PORT}`, `http://127.0.0.1:${PORT}.evil.example`, 'http://localhost:1']) {
            assert.equal(await rawInvest({ ...json, Origin: origin }), 403, origin)
        }
        // Our own page (either local address) and tools that send no Origin are allowed
        assert.equal(await rawInvest({ ...json, Origin: `http://127.0.0.1:${PORT}` }), 201)
        assert.equal(await rawInvest({ ...json, Origin: `http://localhost:${PORT}` }), 201)
        assert.equal(await rawInvest(json), 201)
    })

    test('purchases with an unexpected Host header are rejected (DNS rebinding)', async () => {
        const json = { 'Content-Type': 'application/json' }
        for (const host of ['evil.example', `evil.example:${PORT}`, '127.0.0.1:1', '127.0.0.1']) {
            assert.equal(await rawInvest({ ...json, Host: host }), 403, host)
        }
        assert.equal(await rawInvest({ ...json, Host: `localhost:${PORT}` }), 201)
    })
})
