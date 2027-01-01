const BASE = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5050' : '');

// Every endpoint takes the token in the body. Never throws: a request that got no answer has status 0.
export async function post(path, body = {}) {
    try {
        const response = await fetch(`${BASE}/api/${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ auth_token: localStorage.getItem('auth_token'), ...body })
        });
        const data = await response.json().catch(() => null);
        return { ok: response.ok, status: response.status, data };
    } catch {
        return { ok: false, status: 0, data: { error: 'An error occurred. Please try again.' } };
    }
}
