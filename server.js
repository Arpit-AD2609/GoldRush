import http from 'http';
import { serveStatic } from './utilFunctions/serveStatic.js';
import { startPriceUpdates } from './utilFunctions/currentgoldPrice.js';
import {
    handleGetPrice,
    handleInvest,
    handleApiNotFound,
    handleMethodNotAllowed,
    handleServerError,
} from './handlers/routeHandlers.js';

// Port can be changed with the PORT environment variable (the tests use this)
const PORT= Number(process.env.PORT) || 8000;

// Only accept connections from this computer; this is a local practice app
const HOST = '127.0.0.1';

// The project folder, so serveStatic can find the "public" folder
const BASE_DIR = import.meta.dirname;

// Each API path and the one HTTP method it accepts
const routes = {
    '/api/price': { method: 'GET', handler: handleGetPrice },
    '/api/invest': { method: 'POST', handler: handleInvest },
};

const server = http.createServer(async (req, res) => {
    try {
        // Look only at the path part of the URL, ignoring any "?query"
        const { pathname } = new URL(req.url, 'http://localhost');

        // API requests: find the matching route
        if (pathname.startsWith('/api/')) {
            const route = routes[pathname];

            // Unknown API path → 404
            if (!route) return handleApiNotFound(req, res);

            // Known path, wrong method → 405
            if (req.method !== route.method) return handleMethodNotAllowed(req, res, route.method);

            // Correct path and method → run the handler
            return await route.handler(req, res);
        }

        // Everything else is a request for a file (HTML, CSS, JS); only GET is allowed
        if (req.method !== 'GET') return handleMethodNotAllowed(req, res, 'GET');

        await serveStatic(req, res, BASE_DIR);
    } catch (err) {
        // Last safety net: log the problem and answer with 500 instead of crashing
        console.error(err);
        if (!res.headersSent) handleServerError(res);
    }
});

// Start the simulated gold price moving
startPriceUpdates();

// Start listening for browser requests
server.listen(PORT, HOST, () => {
    console.log(`GoldRush running at http://${HOST}:${PORT}`);
});
