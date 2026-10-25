// Thin client for the CampusNest Spring Boot API.
// Set VITE_API_URL in Vercel (production) or frontend/.env.local (development).

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '');

// ---- session token (set after "Sign in with Google") ----
const TOKEN_KEY = 'cn_session';

function readStoredToken() {
    try {
        return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
        return '';
    }
}

let authToken = readStoredToken();
let onUnauthorized = null;

export const getAuthToken = () => authToken;

export function setAuthToken(token) {
    authToken = token || '';
    try {
        if (authToken) localStorage.setItem(TOKEN_KEY, authToken);
        else localStorage.removeItem(TOKEN_KEY);
    } catch {
        /* storage unavailable: the session then lasts until the page closes */
    }
}

/** Called when the server rejects a signed-in request (expired or revoked session). */
export function setUnauthorizedHandler(fn) {
    onUnauthorized = fn;
}

export class ApiError extends Error {
    constructor(message, status = 0, fieldErrors = {}) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.fieldErrors = fieldErrors;
    }
}

async function request(path, { method = 'GET', body, headers = {}, signal, silent401 = false } = {}) {
    let res;
    try {
        res = await fetch(`${BASE}${path}`, {
            method,
            signal,
            headers: {
                Accept: 'application/json',
                ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
                ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                ...headers
            },
            body: body !== undefined ? JSON.stringify(body) : undefined
        });
    } catch (err) {
        if (err?.name === 'AbortError') throw err;
        throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
    }

    if (res.status === 204) return null;

    let data = null;
    try {
        data = await res.json();
    } catch {
        /* response had no JSON body */
    }

    if (res.status === 401 && authToken && !silent401) {
        onUnauthorized?.();
    }

    if (!res.ok) {
        throw new ApiError(data?.message || `Request failed (${res.status})`, res.status, data?.errors || {});
    }
    return data;
}

export const api = {
    health: () => request('/api/health'),

    loginWithGoogle: (credential) => request('/api/auth/google', { method: 'POST', body: { credential } }),

    me: () => request('/api/auth/me', { silent401: true }),

    listProperties: (signal) => request('/api/properties', { signal }),

    createProperty: (body) => request('/api/properties', { method: 'POST', body }),

    verifyProperty: (id, adminKey) =>
        request(`/api/properties/${id}/verify`, { method: 'POST', headers: { 'X-Admin-Key': adminKey } }),

    checkAdminKey: (adminKey) => request('/api/admin/check', { headers: { 'X-Admin-Key': adminKey } }),

    reserve: (body) => request('/api/escrow/reserve', { method: 'POST', body })
};
