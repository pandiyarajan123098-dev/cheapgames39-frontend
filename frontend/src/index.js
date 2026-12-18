import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";
import axios from "axios";

// 1. Configure default request timeout (10 seconds)
axios.defaults.timeout = 10000;

// 2. Configure automatic response retries with exponential backoff
axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    if (!config) return Promise.reject(error);

    // Never retry if request was intentionally cancelled or aborted (e.g. AbortController / rapid filter changes)
    if (
      axios.isCancel(error) ||
      error.code === "ERR_CANCELED" ||
      error.name === "CanceledError" ||
      config.signal?.aborted
    ) {
      return Promise.reject(error);
    }

    // Never retry permanent 4xx client errors (400, 401, 403, 404, etc.), except possibly 429 Too Many Requests
    if (response && response.status >= 400 && response.status < 500 && response.status !== 429) {
      return Promise.reject(error);
    }

    // Track retry count
    config.__retryCount = config.__retryCount || 0;
    const maxRetries = 3;
    const initialDelay = 1000; // 1 second base delay

    // Only retry GET requests (idempotent operations) to prevent duplicate submissions
    const isRetryableMethod = ["get"].includes(config.method?.toLowerCase());

    // Only retry on network errors (no response) or transient 5xx server issues / 429 rate limit
    const isRetryableError =
      (!response && error.code !== "ERR_CANCELED") ||
      (response && (response.status === 429 || (response.status >= 500 && response.status <= 599)));

    if (config.__retryCount < maxRetries && isRetryableMethod && isRetryableError) {
      config.__retryCount += 1;
      
      // Exponential backoff: delay = initialDelay * 2^(attempt - 1)
      const delay = initialDelay * Math.pow(2, config.__retryCount - 1);
      
      const reason = response ? `HTTP ${response.status}` : (error.code || "network error");
      console.warn(
        `[Axios Retry] Request to ${config.url} failed (${reason}). Retrying (Attempt ${config.__retryCount}/${maxRetries}) in ${delay}ms...`
      );

      await new Promise((resolve) => setTimeout(resolve, delay));
      return axios(config);
    }

    return Promise.reject(error);
  }
);

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

const initAnalyticsIdle = () => {
  import("react-ga4")
    .then(({ default: ReactGA }) => {
      ReactGA.initialize("G-54GHE1J6FL");
    })
    .catch(() => {});

  import("react-facebook-pixel")
    .then(({ default: ReactPixel }) => {
      ReactPixel.init("839517359239880");
      ReactPixel.pageView();
    })
    .catch(() => {});
};

if (typeof window !== "undefined") {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(initAnalyticsIdle, { timeout: 2500 });
  } else {
    window.setTimeout(initAnalyticsIdle, 1500);
  }
}
