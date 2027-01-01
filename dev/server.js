// Local stand-in backend on port 5050:  node dev/server.js
// POST /mock with { options } or { reset: true } changes how it behaves; GET /mock?roll=25X001 shows an account.
import { createServer } from 'node:http';
import process from 'node:process';
import { accountOf, options, resetAccounts, respond } from './mockApi.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' };
const PORT = Number(process.env.PORT) || 5050;

createServer((request, response) => {
    let text = '';
    request.on('data', chunk => { text += chunk; });
    request.on('end', () => {
        const send = (status, body) => {
            response.writeHead(status, { ...CORS, 'Content-Type': 'application/json' });
            response.end(JSON.stringify(body));
        };
        if (request.method === 'OPTIONS') return send(200, {});
        const url = new URL(request.url, 'http://localhost');
        const body = text ? JSON.parse(text) : {};
        if (url.pathname === '/mock') {
            if (body.reset) {
                resetAccounts();
                Object.assign(options, { delay: 350, slow: {}, fail: {} });
            }
            if (body.options) Object.assign(options, body.options);
            if (body.account) Object.assign(accountOf(body.account.roll), body.account);
            return send(200, url.searchParams.get('roll') ? accountOf(url.searchParams.get('roll')) : { options });
        }
        const { status, body: data, delay } = respond(url.pathname, body);
        setTimeout(() => send(status, data), delay);
    });
}).listen(PORT, () => console.log(`Stand-in backend on http://localhost:${PORT}`));
