# GoldRush

GoldRush is a simulated gold investment application built using vanilla JavaScript and Node.js. The project explores modular backend development, dynamic price simulation, event-driven programming and frontend-backend communication.

## Project Status

✅ Complete. The server, API, purchase flow and interface are working and covered by automated tests.

## Features

- Randomised gold price generation, starting at £2,100 per ounce
- Price updates at random intervals between 1 and 15 seconds
- Live price shown in the browser, refreshed automatically
- Investment amount input with validation in the browser and on the server
- Purchase confirmation modal, followed by a purchase summary
- Gold purchase calculations using one consistent price per transaction
- Transaction logging with timestamps (saved before success is reported)
- Event-driven purchase handling with EventEmitter
- Static file serving restricted to the `public/` folder
- Loading and error states, keyboard support and a responsive layout

## Screenshots

| Desktop | Purchase summary |
| ------- | ---------------- |
| ![GoldRush on desktop](docs/screenshots/desktop.png) | ![Purchase summary modal](docs/screenshots/desktop-summary.png) |

| Mobile | Confirm purchase (mobile) |
| ------ | ------------------------- |
| ![GoldRush on mobile](docs/screenshots/mobile.png) | ![Confirm purchase modal on mobile](docs/screenshots/mobile-confirm.png) |

## Technology Stack

- HTML5
- CSS3
- JavaScript (ES6+)
- Node.js (20.11 or newer)
- Node.js HTTP Module
- File System Module
- EventEmitter
- Node.js built-in test runner (`node:test`)

No external dependencies are needed.

## Getting Started

```bash
git clone https://github.com/Arpit-AD2609/GoldRush.git
cd GoldRush
npm start
```

Open http://127.0.0.1:8000 in your browser.

To use a different port: `PORT=3000 npm start`.

## Running the Tests

```bash
npm test
```

The tests cover purchase calculations, amount validation, content types, the price simulation (with fake timers), static file serving and path-traversal protection, the price and purchase API, transaction logging, the purchase event and invalid input handling. They start the real server on a random test port and restore `data/transactions.txt` afterwards.

## How It Works

1. `server.js` starts the price simulation and an HTTP server on `127.0.0.1`.
2. `utilFunctions/currentgoldPrice.js` changes the price by up to ±£25 after a random 1–15 second delay, then schedules the next change.
3. The browser (`public/index.js`) asks `GET /api/price` for the price every 2 seconds and updates the page.
4. When the user submits an amount, the browser validates it and opens a confirmation modal with an estimate.
5. On confirm, the browser sends `POST /api/invest`. The server:
   - parses the JSON body (`parseJSONBody`),
   - validates the amount (`validateAmount`),
   - reads the price once (`getGoldPrice`),
   - calculates the gold (`calculatePurchase`),
   - saves the transaction (`logTransaction`),
   - emits `purchaseCompleted` (`buyEvents.js`),
   - and replies with the amount, price and gold purchased.
6. The modal switches to a summary of the completed purchase.

## API

| Method | Path          | Body                | Success response                               | Errors                          |
| ------ | ------------- | ------------------- | ---------------------------------------------- | ------------------------------- |
| GET    | `/api/price`  | none                | `200 { "price": 2100 }`                        | `405` wrong method              |
| POST   | `/api/invest` | `{ "amount": 100 }` | `201 { "amount", "price", "goldPurchased" }`   | `400` invalid input, `403` other website or host, `413` body too large, `415` not JSON, `500` save failed |

Amounts must be between £0.01 and £1,000,000, with at most 2 decimal places.

Purchases must be sent with `Content-Type: application/json`, to `127.0.0.1` or `localhost` on the server's port. Requests from other websites are rejected, which protects against cross-site requests and DNS rebinding. Tools like curl work as long as they send the JSON content type.

## Project Structure

```
GoldRush/
├── server.js               # HTTP server and routing
├── handlers/
│   └── routeHandlers.js    # API handlers (price, invest, errors)
├── utilFunctions/          # small single-purpose modules
│   ├── buyEvents.js        # EventEmitter + purchaseCompleted listener
│   ├── calculatePurchase.js
│   ├── currentgoldPrice.js # price simulation
│   ├── getContentType.js
│   ├── getGoldPrice.js
│   ├── logTransaction.js
│   ├── parseJSONBody.js
│   ├── sendResponse.js
│   ├── serveStatic.js
│   └── validateAmount.js
├── public/                 # the only folder served to the browser
│   ├── index.html
│   ├── index.css
│   └── index.js
├── data/                   # transactions.txt is created here (git-ignored)
├── docs/screenshots/       # interface screenshots
└── tests/
    └── goldrush.test.js
```

## Development Roadmap

- [x] Static file serving utilities
- [x] Dynamic gold price simulation
- [x] Gold price retrieval
- [x] Purchase calculation logic
- [x] Transaction logging utility
- [x] Complete purchase event integration
- [x] Complete request body parsing
- [x] Route handlers
- [x] Central HTTP server integration
- [x] Frontend-backend communication
- [x] Purchase confirmation interface
- [x] Final testing and error handling

## Learning Objectives

- Modular JavaScript architecture
- Asynchronous programming
- Event-driven architecture
- HTTP request and response handling
- File system operations
- Backend and frontend integration

## Disclaimer

GoldRush is an educational project. Gold prices are randomly simulated and do not represent real-world market prices. No actual financial transactions take place.

## Author

Arpit Devashetti
