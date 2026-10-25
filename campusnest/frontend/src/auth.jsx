// "Sign in with Google" for CampusNest: session hook, the Google button, and the sign-in card/modal.
// Needs VITE_GOOGLE_CLIENT_ID (the OAuth *Web* client ID). The same ID must be set as GOOGLE_CLIENT_ID on the API.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, LogOut, Loader2, ShieldCheck, X } from 'lucide-react';
import { api, getAuthToken, setAuthToken } from './api';
import { debugMode } from './upload';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
export const googleConfigured = Boolean(CLIENT_ID);

/* ------------------------------------------------------------------ */
/* Loading Google's script once                                        */
/* ------------------------------------------------------------------ */

let gsiPromise = null;
let credentialHandler = null; // the latest button's callback; Google is initialised only once

function loadGoogle() {
    if (!googleConfigured) return Promise.reject(new Error('Google sign-in is not configured.'));
    if (gsiPromise) return gsiPromise;

    gsiPromise = new Promise((resolve, reject) => {
        const init = () => {
            try {
                window.google.accounts.id.initialize({
                    client_id: CLIENT_ID,
                    callback: (response) => credentialHandler?.(response.credential),
                    auto_select: false
                });
                resolve(window.google.accounts.id);
            } catch (err) {
                gsiPromise = null;
                reject(err);
            }
        };
        if (window.google?.accounts?.id) {
            init();
            return;
        }
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = init;
        script.onerror = () => {
            gsiPromise = null;
            reject(new Error('Could not load Google sign-in.'));
        };
        document.head.appendChild(script);
    });
    return gsiPromise;
}

/* ------------------------------------------------------------------ */
/* Session hook                                                        */
/* ------------------------------------------------------------------ */

export function useAuth() {
    const [user, setUser] = useState(null);
    const [checking, setChecking] = useState(() => Boolean(getAuthToken()));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    // Restore a remembered session. Only an explicit 401 forgets it, so a slow server does not sign people out.
    useEffect(() => {
        if (!getAuthToken()) return undefined;
        let alive = true;
        api.me()
            .then((u) => alive && setUser(u))
            .catch((err) => {
                if (err?.status === 401) setAuthToken('');
            })
            .finally(() => alive && setChecking(false));
        return () => {
            alive = false;
        };
    }, []);

    const signIn = useCallback(async (credential) => {
        setBusy(true);
        setError('');
        try {
            const res = await api.loginWithGoogle(credential);
            setAuthToken(res.token);
            setUser(res.user);
            return res.user;
        } catch (err) {
            setError(err?.message || 'Sign-in failed. Please try again.');
            return null;
        } finally {
            setBusy(false);
        }
    }, []);

    const signOut = useCallback(() => {
        setAuthToken('');
        setUser(null);
        try {
            window.google?.accounts?.id?.disableAutoSelect();
        } catch {
            /* not loaded */
        }
    }, []);

    const clearError = useCallback(() => setError(''), []);

    return { user, checking, busy, error, signIn, signOut, clearError };
}

/* ------------------------------------------------------------------ */
/* UI                                                                  */
/* ------------------------------------------------------------------ */

export function GoogleSignInButton({ onCredential }) {
    const holder = useRef(null);
    const [state, setState] = useState('loading'); // loading | ready | error
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        credentialHandler = onCredential;
    }, [onCredential]);

    useEffect(() => {
        let cancelled = false;
        setState('loading');
        loadGoogle()
            .then((gid) => {
                if (cancelled || !holder.current) return;
                holder.current.innerHTML = '';
                gid.renderButton(holder.current, {
                    theme: 'outline',
                    size: 'large',
                    shape: 'pill',
                    text: 'continue_with',
                    width: 260
                });
                setState('ready');
            })
            .catch(() => !cancelled && setState('error'));
        return () => {
            cancelled = true;
        };
    }, [attempt]);

    return (
        <div className="flex flex-col items-center gap-2 min-h-[44px]">
            {state === 'loading' && (
                <span className="text-xs text-slate-400 flex items-center gap-1.5 py-3">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading Google sign-in…
                </span>
            )}
            <div ref={holder} className={state === 'ready' ? '' : 'hidden'} />
            {state === 'error' && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-center">
                    Google sign-in could not load. Check your connection or turn off ad-blockers for this site.{' '}
                    <button type="button" className="underline font-semibold" onClick={() => setAttempt((n) => n + 1)}>
                        Try again
                    </button>
                </div>
            )}
        </div>
    );
}

/** The sign-in prompt. Used inside the modal and inline on the "List a Room" page. */
export function SignInCard({ reason, onCredential, busy, error }) {
    return (
        <div className="text-center space-y-4">
            <div className="w-11 h-11 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
                <h3 className="text-base font-bold text-slate-900">Sign in to CampusNest</h3>
                <p className="text-xs text-slate-500 mt-1">{reason}</p>
            </div>

            {!googleConfigured ? (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex gap-2 text-left">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                        Sign-in is not set up on this site yet.
                        {debugMode && ' VITE_GOOGLE_CLIENT_ID is MISSING in this build. Add it in Vercel and redeploy.'}
                    </span>
                </div>
            ) : busy ? (
                <span className="text-xs text-slate-500 flex items-center justify-center gap-1.5 py-3">
                    <Loader2 className="w-4 h-4 animate-spin" /> Signing you in…
                </span>
            ) : (
                <GoogleSignInButton onCredential={onCredential} />
            )}

            {error && (
                <p role="alert" className="text-[11px] text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                    {error}
                </p>
            )}
            <p className="text-[10px] text-slate-400 leading-relaxed">
                We read your name, email and profile photo from Google. We never see your Google password, and
                your email is not shown on listings.
            </p>
        </div>
    );
}

export function AuthModal({ open, reason, onClose, onCredential, busy, error }) {
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open) return null;
    return (
        <div
            className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Sign in"
                className="relative bg-white rounded-2xl max-w-sm w-full p-6"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close sign-in"
                    className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                    <X className="w-4 h-4" />
                </button>
                <SignInCard reason={reason} onCredential={onCredential} busy={busy} error={error} />
            </div>
        </div>
    );
}

/** Header chip: avatar, first name and a sign-out button. */
export function UserChip({ user, onSignOut }) {
    const first = (user.name || user.email || '?').split(' ')[0];
    return (
        <div className="flex items-center gap-1.5 pl-1 pr-1 py-1 rounded-full border border-slate-200 bg-white">
            {user.pictureUrl ? (
                <img
                    src={user.pictureUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover"
                />
            ) : (
                <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center"
                >
                    {first.charAt(0).toUpperCase()}
                </span>
            )}
            <span className="hidden md:inline text-xs font-semibold text-slate-700 max-w-[90px] truncate">{first}</span>
            <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="w-7 h-7 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
                <LogOut className="w-3.5 h-3.5" />
            </button>
        </div>
    );
}
