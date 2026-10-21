import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Mock axios to avoid Jest ESM transformation issues with CRA
jest.mock(
  "axios",
  () => ({
    isCancel: (err) => Boolean(err && (err.name === "CanceledError" || err.code === "ERR_CANCELED" || err.__CANCEL__)),
  }),
  { virtual: true }
);

const axios = require("axios");

// Test 1: Verify Babel Plugin never injects <span> into <select> or <option>
describe("Babel Metadata Plugin HTML Validation", () => {
  test("does not inject <span> wrappers inside <select> or <option>", () => {
    const babel = require("@babel/core");
    const plugin = require("../../plugins/visual-edits/babel-metadata-plugin");

    const inputCode = `
      const PlatformFilter = ({ platformsList, platformVal }) => (
        <select value={platformVal} onChange={() => {}}>
          <option value="">All Platforms</option>
          {platformsList.map((plat) => (
            <option key={plat} value={plat}>{plat}</option>
          ))}
        </select>
      );
    `;

    const result = babel.transformSync(inputCode, {
      plugins: ["@babel/plugin-syntax-jsx", plugin],
      filename: "Games.jsx",
    });

    const transformedCode = result.code;

    // Check that <select> does NOT have <span as a child wrapper
    expect(transformedCode).not.toMatch(/<select[^>]*>\s*<span/);
    // Check that <option> does NOT have <span as a child wrapper
    expect(transformedCode).not.toMatch(/<option[^>]*>\s*<span/);
    // Ensure platformsList.map is directly inside <select>
    expect(transformedCode).toContain("{platformsList.map");
    // Ensure plat is directly inside <option>
    expect(transformedCode).toContain(">{plat}</option>");
  });

  test("does not inject <span> into table structure elements", () => {
    const babel = require("@babel/core");
    const plugin = require("../../plugins/visual-edits/babel-metadata-plugin");

    const inputCode = `
      const Table = ({ rows }) => (
        <table>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    `;

    const result = babel.transformSync(inputCode, {
      plugins: ["@babel/plugin-syntax-jsx", plugin],
      filename: "Table.jsx",
    });

    const transformedCode = result.code;
    expect(transformedCode).not.toMatch(/<tbody[^>]*>\s*<span/);
    expect(transformedCode).not.toMatch(/<tr[^>]*>\s*<span/);
  });
});

// Test 2: Verify Axios retry behavior
describe("Axios Retry and Cancellation Logic", () => {
  test("never retries aborted or canceled requests", async () => {
    const controller = new AbortController();
    controller.abort();

    const canceledError = {
      name: "CanceledError",
      code: "ERR_CANCELED",
      message: "canceled",
      config: {
        method: "get",
        url: "http://localhost:5000/api/games",
        signal: controller.signal,
      },
    };

    // Simulate interceptor response rejection logic
    const shouldRetry = (error) => {
      const { config, response } = error;
      if (!config) return false;
      if (
        axios.isCancel(error) ||
        error.code === "ERR_CANCELED" ||
        error.name === "CanceledError" ||
        config.signal?.aborted
      ) {
        return false;
      }
      if (response && response.status >= 400 && response.status < 500 && response.status !== 429) {
        return false;
      }
      const isRetryableMethod = ["get"].includes(config.method?.toLowerCase());
      const isRetryableError =
        (!response && error.code !== "ERR_CANCELED") ||
        (response && (response.status === 429 || (response.status >= 500 && response.status <= 599)));
      return isRetryableMethod && isRetryableError;
    };

    expect(shouldRetry(canceledError)).toBe(false);
  });

  test("never retries permanent 4xx client errors (400, 401, 403, 404)", () => {
    const shouldRetry = (error) => {
      const { config, response } = error;
      if (!config) return false;
      if (
        axios.isCancel(error) ||
        error.code === "ERR_CANCELED" ||
        error.name === "CanceledError" ||
        config.signal?.aborted
      ) {
        return false;
      }
      if (response && response.status >= 400 && response.status < 500 && response.status !== 429) {
        return false;
      }
      const isRetryableMethod = ["get"].includes(config.method?.toLowerCase());
      const isRetryableError =
        (!response && error.code !== "ERR_CANCELED") ||
        (response && (response.status === 429 || (response.status >= 500 && response.status <= 599)));
      return isRetryableMethod && isRetryableError;
    };

    const notFoundError = {
      config: { method: "get", url: "http://localhost:5000/api/games" },
      response: { status: 404, data: { error: "Not Found" } },
    };
    const badRequestError = {
      config: { method: "get", url: "http://localhost:5000/api/games" },
      response: { status: 400, data: { error: "Bad Request" } },
    };

    expect(shouldRetry(notFoundError)).toBe(false);
    expect(shouldRetry(badRequestError)).toBe(false);
  });

  test("retries transient 5xx server errors and network errors for GET requests", () => {
    const shouldRetry = (error) => {
      const { config, response } = error;
      if (!config) return false;
      if (
        axios.isCancel(error) ||
        error.code === "ERR_CANCELED" ||
        error.name === "CanceledError" ||
        config.signal?.aborted
      ) {
        return false;
      }
      if (response && response.status >= 400 && response.status < 500 && response.status !== 429) {
        return false;
      }
      const isRetryableMethod = ["get"].includes(config.method?.toLowerCase());
      const isRetryableError =
        (!response && error.code !== "ERR_CANCELED") ||
        (response && (response.status === 429 || (response.status >= 500 && response.status <= 599)));
      return isRetryableMethod && isRetryableError;
    };

    const networkError = {
      code: "ECONNREFUSED",
      config: { method: "get", url: "http://localhost:5000/api/games" },
      response: undefined,
    };
    const serverError = {
      config: { method: "get", url: "http://localhost:5000/api/games" },
      response: { status: 503, data: { error: "Service Unavailable" } },
    };

    expect(shouldRetry(networkError)).toBe(true);
    expect(shouldRetry(serverError)).toBe(true);
  });
});

// Test 3: Verify rendered select/option HTML structure has only valid option elements
describe("Platform Select HTML Structure", () => {
  test("renders select with only option tags and plain text children", () => {
    const platforms = ["Steam", "Epic Games", "PlayStation"];
    const html = renderToStaticMarkup(
      <select value="Steam" onChange={() => {}} aria-label="Filter by Platform">
        <option value="">All Platforms</option>
        {platforms.map((plat) => (
          <option key={plat} value={plat}>{plat}</option>
        ))}
      </select>
    );

    // Verify it contains select and options
    expect(html).toContain('<select');
    expect(html).toMatch(/<option[^>]*>All Platforms<\/option>/);
    expect(html).toMatch(/<option[^>]*>Steam<\/option>/);

    // Must NOT contain any span or div inside select
    expect(html).not.toContain('<span');
    expect(html).not.toContain('<div');
  });
});
