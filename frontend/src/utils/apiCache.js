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
const REQUEST_TIMEOUT_MS = 15000;
const RETRY_DELAYS_MS = [1500, 3000, 6000];

let wakeUpPromise = null;
let isColdStarting = false;
const coldStartListeners = new Set();

const notifyColdStart = (active) => {
  if (isColdStarting === active) return;
  isColdStarting = active;
  coldStartListeners.forEach((cb) => {
    try {
      cb(active);
    } catch {
      // Ignore listener errors
    }
  });
};

/**
 * Subscribe to Render cold-start wake-up status.
 * Returns an unsubscribe function.
 */
export function subscribeColdStart(listener) {
  if (typeof listener !== "function") return () => {};
  coldStartListeners.add(listener);
  listener(isColdStarting);
  return () => {
    coldStartListeners.delete(listener);
  };
}

const isTransientColdStartError = (err) => {
  if (!err || axios.isCancel(err) || err.name === "CanceledError" || err.code === "ERR_CANCELED") {
    return false;
  }
  const status = err.response?.status;
  if (!err.response) return true; // Network error or timeout during Render wake-up
  return status === 502 || status === 503 || status === 504;
};

const sleepWithAbort = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new axios.CanceledError("Request aborted"));
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new axios.CanceledError("Request aborted"));
    };
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
  });

/**
 * Single-flight backend wake-up probe with bounded exponential backoff.
 * Prevents 10 concurrent users/requests from firing simultaneous wake-up storms.
 */
async function ensureBackendAwake(signal) {
  if (wakeUpPromise) {
    return wakeUpPromise;
  }

  wakeUpPromise = (async () => {
    notifyColdStart(true);
    try {
      for (let i = 0; i < RETRY_DELAYS_MS.length; i++) {
        await sleepWithAbort(RETRY_DELAYS_MS[i], signal);
        try {
          await axios.get(`${API_URL}/health`, { timeout: REQUEST_TIMEOUT_MS });
          return true;
        } catch (probeErr) {
          if (!isTransientColdStartError(probeErr) || i === RETRY_DELAYS_MS.length - 1) {
            throw probeErr;
          }
        }
      }
    } finally {
      notifyColdStart(false);
      wakeUpPromise = null;
    }
  })();

  return wakeUpPromise;
}

/**
 * Resilient GET for idempotent read endpoints.
 * Applies a 15s timeout and single-flight cold-start recovery (never used for POST/PUT/DELETE).
 */
export async function resilientGet(url, config = {}) {
  const mergedConfig = { timeout: REQUEST_TIMEOUT_MS, ...config };
  try {
    return await axios.get(url, mergedConfig);
  } catch (err) {
    if (!isTransientColdStartError(err)) {
      throw err;
    }
    await ensureBackendAwake(mergedConfig.signal);
    return axios.get(url, mergedConfig);
  }
}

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

  const reqPromise = resilientGet(url)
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
