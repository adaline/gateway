import sha256 from "crypto-js/sha256.js";

import { GatewayError } from "../errors/errors";
import { HttpClientError, HttpRequestError } from "../plugins/http-client/http-client.error";

type ProviderRequest = {
  url: string;
  headers: Record<string, string>;
  data: Record<string, unknown>;
};

const canonicalizeValue = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value !== null && typeof value === "object") {
    if (typeof (value as { toJSON?: unknown }).toJSON === "function") {
      return canonicalizeValue((value as { toJSON: () => unknown }).toJSON());
    }
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const entry = (value as Record<string, unknown>)[key];
      if (entry !== undefined) {
        sorted[key] = canonicalizeValue(entry);
      }
    }
    return sorted;
  }
  return value;
};

const mergeHeaders = (base: Record<string, string>, overrides?: Record<string, string>): Record<string, string> => {
  const result: Record<string, string> = {};
  const keyByLower = new Map<string, string>();
  const apply = (entries: Record<string, string>) => {
    for (const [key, value] of Object.entries(entries)) {
      if (value === undefined) continue;
      const lower = key.toLowerCase();
      const existingKey = keyByLower.get(lower);
      if (existingKey && existingKey !== key) {
        delete result[existingKey];
      }
      result[key] = value;
      keyByLower.set(lower, key);
    }
  };
  apply(base);
  if (overrides) {
    apply(overrides);
  }
  return result;
};

const normalizeHeadersForCacheKey = (headers: Record<string, string>): Record<string, string> => {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (value !== undefined) {
      normalized[key.toLowerCase()] = value;
    }
  }
  return canonicalizeValue(normalized) as Record<string, string>;
};

const getCacheKeyHash = (operation: string, model: string, input: object, providerRequest: ProviderRequest): string | undefined => {
  try {
    // Hash the complete canonicalized request after header overrides. Only the digest reaches the cache.
    const serialized = JSON.stringify(
      canonicalizeValue({
        operation,
        model,
        input,
        providerRequest: {
          url: providerRequest.url,
          headers: normalizeHeadersForCacheKey(providerRequest.headers),
          data: providerRequest.data,
        },
      })
    );
    return sha256(serialized).toString();
  } catch {
    return undefined;
  }
};

const sanitizeUrl = (url: string): string => {
  try {
    const parsed = new URL(url);
    return parsed.origin === "null" ? parsed.pathname : `${parsed.origin}${parsed.pathname}`;
  } catch {
    if (url.startsWith("//")) {
      try {
        const parsed = new URL(`https:${url}`);
        return `//${parsed.host}${parsed.pathname}`;
      } catch {
        // Fall through to strip query and fragment.
      }
    }
    return url.split(/[?#]/, 1)[0];
  }
};

const getProviderRequestDetails = ({ url, data }: ProviderRequest) => {
  // Providers can authenticate through arbitrary headers or URL parameters.
  return { url: sanitizeUrl(url), headers: {}, data };
};

const cloneCacheEntry = <T>(value: T): T | undefined => {
  try {
    return structuredClone(value);
  } catch {
    // Custom models and HTTP clients can return values that cannot be cloned.
    // Skip caching those values instead of retrying a successful provider call.
    return undefined;
  }
};

const castToError = (err: any): GatewayError => {
  if (err instanceof GatewayError) return err;
  if (HttpClientError.isHttpClientError(err)) return new GatewayError(err.message);
  if (HttpRequestError.isHttpRequestError(err)) return new GatewayError(err.message, err.cause.status, err.cause.data);
  if (err instanceof Error) return new GatewayError(err.message);
  return new GatewayError(err);
};

const isRunningInBrowser = () => {
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  return typeof window !== "undefined" && typeof window.document !== "undefined" && typeof navigator !== "undefined";
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
};

const logColors = {
  error: "color: red",
  warn: "color: yellow",
  info: "color: green",
};

const verbose = (level: keyof typeof logLevels, action: string, ...args: any[]) => {
  if (!isRunningInBrowser()) {
    // Node.js environment
    switch (level) {
      case "error":
        console.error(...args);
        break;
      case "warn":
        console.warn(...args);
        break;
      default:
        console.log(...args);
    }
  } else if (isRunningInBrowser()) {
    // Browser environment
    console.log(`%c[${level.toUpperCase()}] [${action}]`, logColors[level], ...args);
  }
};

const debug = (level: keyof typeof logLevels, action: string, ...args: any[]) => {
  if (isRunningInBrowser()) return;
  // eslint-disable-next-line turbo/no-undeclared-env-vars
  if (process?.env?.DEBUG !== "true") return;
  verbose(level, action, ...args);
};

type Prettify<T> = {
  [K in keyof T]: T[K];
} & unknown;

interface BaseCallback {
  [key: string]: (...args: any[]) => void | Promise<void>;
}

type ArgumentsType<T> = T extends (...args: infer A) => any ? A : never;

const safelyInvokeCallbacks = async <T extends BaseCallback, K extends keyof T>(
  callbacks: T[],
  name: keyof T,
  ...args: ArgumentsType<T[K]>
): Promise<void> => {
  const promises: Promise<void>[] = [];

  callbacks.forEach((callback) => {
    const func = callback[name];
    if (typeof func === "function") {
      try {
        const result = func(...args);
        if (result instanceof Promise) {
          promises.push(result);
        }
      } catch (error) {
        debug("error", `SAFELY_INVOKE_CALLBACKS:${String(name)}:`, error);
      }
    }
  });

  await Promise.allSettled(promises);
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const calcRateLimitRetryTimeout = (
  maxRetries: number,
  backOffInitialDelay: number,
  backOffMultiplier: number,
  executionTimePerAttempt: number
): number => {
  let totalDelayTime = 0;
  const totalExecutionTime = maxRetries * executionTimePerAttempt;

  for (let i = 0; i < maxRetries; i++) {
    totalDelayTime += backOffInitialDelay * Math.pow(backOffMultiplier, i);
  }

  return totalDelayTime + totalExecutionTime;
};

const defaultShouldRetry = (status: number) => {
  // Rate limit errors are handled separately.

  // Retry on request timeouts.
  if (status === 408) return true;
  // Retry on lock timeouts.
  if (status === 409) return true;
  // Retry internal errors.
  if (status >= 500) return true;

  return false;
};

export {
  calcRateLimitRetryTimeout,
  castToError,
  cloneCacheEntry,
  debug,
  defaultShouldRetry,
  delay,
  getCacheKeyHash,
  getProviderRequestDetails,
  isRunningInBrowser,
  mergeHeaders,
  safelyInvokeCallbacks,
  type Prettify,
};
