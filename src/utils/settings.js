// The account's stored settings. The navbar and the look both need them when the app opens, so calls made
// at the same time share one request.
let running = null;

export function loadSettings() {
    if (!running) {
        const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5050';
        running = fetch(`${base}/api/settings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ auth_token: localStorage.getItem('auth_token') })
        })
            .then(async response => ({ ok: response.ok, data: await response.json() }))
            .finally(() => { running = null; });
    }
    return running;
}
