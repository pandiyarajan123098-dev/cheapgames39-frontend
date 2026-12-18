import axios from "axios";

const isLocalBrowser =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);

const isVercelHost =
  typeof window !== "undefined" &&
  window.location.hostname.endsWith(".vercel.app");

const envBackendUrl = process.env.REACT_APP_BACKEND_URL;
const envIsLocalhost =
  typeof envBackendUrl === "string" &&
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(envBackendUrl.trim());

/**
 * Resolves the backend origin reliably across localhost, *.vercel.app previews,
 * and custom production domains even if REACT_APP_BACKEND_URL is unset/localhost.
 */
export const BACKEND_URL = isVercelHost
  ? ""
  : envBackendUrl && (isLocalBrowser || !envIsLocalhost)
  ? envBackendUrl.trim().replace(/\/+$/, "")
  : isLocalBrowser
  ? "http://localhost:5000"
  : "https://cheapgames39-backend-1.onrender.com";

export const API_URL = `${BACKEND_URL}/api`;

const responseCache = new Map();
const inflightRequests = new Map();
const DEFAULT_TTL_MS = 2 * 60 * 1000;

/**
 * Deduplicates concurrent GET requests and caches responses in-memory for ttlMs.
 * Note: Returns the raw Axios response.data payload.
 */
export async function cachedGet(url, ttlMs = DEFAULT_TTL_MS) {
  const now = Date.now();
  const cached = responseCache.get(url);
  if (cached && now < cached.expiry) {
    return cached.data;
  }

  if (inflightRequests.has(url)) {
    return inflightRequests.get(url);
  }

  const reqPromise = axios
    .get(url)
    .then((res) => {
      responseCache.set(url, { data: res.data, expiry: Date.now() + ttlMs });
      return res.data;
    })
    .finally(() => {
      inflightRequests.delete(url);
    });

  inflightRequests.set(url, reqPromise);
  return reqPromise;
}

export function invalidateApiCache(prefix) {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.includes(prefix)) {
      responseCache.delete(key);
    }
  }
}

/**
 * Safely opens an external or secondary URL in a new tab without window.opener access.
 */
export function openInNewTab(url) {
  if (!url) return;
  const win = window.open(url, "_blank", "noopener,noreferrer");
  if (win) win.opener = null;
}

/**
 * Clears only CG39-scoped keys from sessionStorage instead of wiping unrelated state.
 */
export function clearCg39SessionStorage() {
  try {
    const keysToRemove = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith("cg39_")) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // ignore storage access errors
  }
}
