import { afterEach, describe, expect, it, vi } from "vitest";

import { ChatModelV1, EmbeddingModelV1 } from "@adaline/provider";

import { Gateway, IsomorphicHttpClient, LRUCache } from "../src";

type CallOptions = {
  token?: string;
  organization?: string;
  url?: string;
  config?: Record<string, unknown>;
  headers?: Record<string, string>;
  data?: Record<string, unknown>;
  options?: { enableCache: boolean; customHeaders?: Record<string, string>; metadataForCallbacks?: unknown };
};

function setup(
  operation: "completeChat" | "getEmbeddings",
  cacheOverrides?: { completeChatCache?: LRUCache<any>; getEmbeddingsCache?: LRUCache<any> }
) {
  const httpClient = new IsomorphicHttpClient({});
  const post = vi.spyOn(httpClient, "post").mockResolvedValue({
    data: { result: "ok" },
    headers: {},
    status: { code: 200, text: "OK" },
  });
  const onCached = vi.fn();
  const onComplete = vi.fn();
  const gateway = new Gateway({
    httpClient,
    enableAnalytics: false,
    ...cacheOverrides,
    completeChatCallbacks: [{ onChatCached: onCached, onChatComplete: onComplete }],
    getEmbeddingsCallbacks: [{ onGetEmbeddingsCached: onCached, onGetEmbeddingsComplete: onComplete }],
  });

  const call = ({
    token = "token-a",
    organization = "org-a",
    url = "https://example.test/model",
    config = {},
    headers,
    data = { input: "hello" },
    options,
  }: CallOptions = {}) => {
    const getUrl = async () => url;
    const getHeaders = async () => headers ?? { Authorization: `Bearer ${token}`, "OpenAI-Organization": organization };
    const getData = async () => data;
    const modelSchema = { name: "test-model" };
    if (operation === "completeChat") {
      return gateway.completeChat({
        model: {
          modelSchema,
          getCompleteChatUrl: getUrl,
          getCompleteChatHeaders: getHeaders,
          getCompleteChatData: getData,
          transformCompleteChatResponse: () => ({ messages: [] }),
        } as unknown as ChatModelV1,
        config,
        messages: [{ role: "user", content: [{ modality: "text", value: "hello" }] }],
        options,
      });
    }
    return gateway.getEmbeddings({
      model: {
        modelSchema,
        getGetEmbeddingsUrl: getUrl,
        getGetEmbeddingsHeaders: getHeaders,
        getGetEmbeddingsData: getData,
        transformGetEmbeddingsResponse: () => ({ encodingFormat: "float", embeddings: [] }),
      } as unknown as EmbeddingModelV1,
      config,
      embeddingRequests: { modality: "text", requests: ["hello"] },
      options,
    });
  };

  return { gateway, call, post, onCached, onComplete };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(["completeChat", "getEmbeddings"] as const)("Gateway.%s cache", (operation) => {
  it("scopes default cache entries to the provider headers and URL", async () => {
    const { call, post } = setup(operation);
    const first = await call();
    expect((await call({ token: "token-b" })).cached).toBe(false);
    expect((await call({ organization: "org-b" })).cached).toBe(false);
    expect((await call({ url: "https://example.test/model?key=other" })).cached).toBe(false);
    expect((await call()).cached).toBe(true);
    expect(first.cached).toBe(false);
    expect(post).toHaveBeenCalledTimes(4);
  });

  it("uses custom headers for transport and caching while keeping request details sanitized", async () => {
    const { call, post, onComplete, onCached } = setup(operation);
    const set = vi.spyOn(LRUCache.prototype, "set");
    const url = "https://example.test/model?key=query-token";
    const options = { enableCache: true, customHeaders: { "X-Project": "project-a" }, metadataForCallbacks: "call-a" };
    const first = await call({ url, options });
    const hit = await call({ url, options: { ...options, metadataForCallbacks: "call-b" } });
    const other = await call({ url, options: { ...options, customHeaders: { "X-Project": "project-b" } } });

    expect(post.mock.calls[0][0]).toBe(url);
    expect(post.mock.calls[0][2]).toMatchObject({
      Authorization: "Bearer token-a",
      "OpenAI-Organization": "org-a",
      "X-Project": "project-a",
    });
    expect(post).toHaveBeenCalledTimes(2);
    expect(other.cached).toBe(false);
    expect(hit.cached).toBe(true);
    expect(first.provider.request).toEqual({ url: "https://example.test/model", headers: {}, data: { input: "hello" } });
    expect(hit.provider.request).toEqual(first.provider.request);
    expect(onComplete).toHaveBeenCalledWith("call-a", first);
    expect(onCached).toHaveBeenCalledWith("call-b", hit);
    expect(first.metadataForCallbacks).toBe("call-a");
    expect(hit.metadataForCallbacks).toBe("call-b");

    const [key, entry] = set.mock.calls[0];
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(entry).not.toHaveProperty("metadataForCallbacks");
    expect(JSON.stringify(entry)).not.toMatch(/token-a|org-a|project-a|query-token|call-a/);
  });

  it("isolates each response from later calls and leaves absent metadata unset", async () => {
    const { call, post } = setup(operation);
    const first = await call({ options: { enableCache: true, metadataForCallbacks: { callback: vi.fn() } } });
    first.provider.response.data.result = "changed on miss";
    const hit = await call();
    expect(hit.metadataForCallbacks).toBeUndefined();
    expect(hit.provider.response.data.result).toBe("ok");
    hit.provider.response.data.result = "changed on hit";
    expect((await call()).provider.response.data.result).toBe("ok");
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("returns non-cloneable provider results without caching or retrying them", async () => {
    const { call, post } = setup(operation);
    const set = vi.spyOn(LRUCache.prototype, "set");
    const data = { result: "ok", helper: vi.fn() };
    post.mockResolvedValueOnce({ data, headers: {}, status: { code: 200, text: "OK" } });
    expect((await call()).provider.response.data).toBe(data);
    expect(set).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledOnce();
  });

  it("merges custom headers case-insensitively and canonicalizes cache keys across header case and key order", async () => {
    const { call, post } = setup(operation);
    const first = await call({
      config: { temperature: 0, maxTokens: 16 },
      options: { enableCache: true, customHeaders: { authorization: "Bearer override-a", "X-One": "1", "X-Two": "2" } },
    });
    const sentHeaders = post.mock.calls[0][2] as Record<string, string>;
    expect(sentHeaders).toEqual({
      "OpenAI-Organization": "org-a",
      source: "adaline.ai",
      authorization: "Bearer override-a",
      "X-One": "1",
      "X-Two": "2",
    });
    expect("Authorization" in sentHeaders).toBe(false);

    // Different key order and header casing for the same effective request still hits the cache.
    const hit = await call({
      config: { maxTokens: 16, temperature: 0 },
      options: { enableCache: true, customHeaders: { "x-two": "2", "x-one": "1", Authorization: "Bearer override-a" } },
    });
    expect(first.cached).toBe(false);
    expect(hit.cached).toBe(true);

    // Overriding with a different effective credential misses the cache.
    const miss = await call({
      config: { maxTokens: 16, temperature: 0 },
      options: { enableCache: true, customHeaders: { "x-two": "2", "x-one": "1", authorization: "Bearer override-b" } },
    });
    expect(miss.cached).toBe(false);
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("sanitizes URLs with credentials, query parameters, fragments, or relative paths", async () => {
    const { call } = setup(operation);
    const withCreds = await call({ url: "https://user:pass@example.test:8443/v1/model?key=secret#frag" });
    expect(withCreds.provider.request.url).toBe("https://example.test:8443/v1/model");
    expect(withCreds.provider.request.headers).toEqual({});

    const relative = await call({ url: "/v1/model?key=secret#frag" });
    expect(relative.provider.request.url).toBe("/v1/model");
    expect(relative.provider.request.headers).toEqual({});

    const protocolRelative = await call({ url: "//user:pass@example.test/v1/model?key=secret#frag" });
    expect(protocolRelative.provider.request.url).toBe("//example.test/v1/model");
    expect(protocolRelative.provider.request.headers).toEqual({});
  });

  it("handles malformed or externally populated cache entries safely", async () => {
    const customCache = new LRUCache<any>();
    const { call, post } = setup(operation, { completeChatCache: customCache, getEmbeddingsCache: customCache });

    // Seed an entry with stale metadataForCallbacks, then read without passing metadataForCallbacks.
    await call();
    const getSpy = vi.spyOn(customCache, "get");
    const origGet = customCache.get.bind(customCache);
    getSpy.mockImplementationOnce(async (key) => {
      const existing = await origGet(key);
      return existing ? { ...existing, metadataForCallbacks: "stale-secret-meta" } : undefined;
    });
    const hit = await call();
    expect(hit.cached).toBe(true);
    expect(hit.metadataForCallbacks).toBeUndefined();
    expect("metadataForCallbacks" in hit).toBe(false);

    // Malformed entry missing `provider` falls through to a cache miss rather than throwing.
    getSpy.mockResolvedValueOnce({ cached: false } as any);
    const recovered = await call();
    expect(recovered.cached).toBe(false);
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("skips caching without failing when request data cannot be serialized for a cache key", async () => {
    const { call, post } = setup(operation);
    const set = vi.spyOn(LRUCache.prototype, "set");
    const result = await call({ data: { count: BigInt(1) } as unknown as Record<string, unknown> });
    expect(result.cached).toBe(false);
    expect(set).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledOnce();
  });

  it("bypasses cache reads and writes when disabled", async () => {
    const { call, post } = setup(operation);
    const get = vi.spyOn(LRUCache.prototype, "get");
    const set = vi.spyOn(LRUCache.prototype, "set");
    const result = await call({ options: { enableCache: false } });
    expect(result.provider.request.headers).toEqual({});
    expect(result.cached).toBe(false);
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledOnce();
  });
});

describe("Gateway shared cache instance across operations", () => {
  it("does not collide when completeChat and getEmbeddings share one cache", async () => {
    const sharedCache = new LRUCache<any>();
    const httpClient = new IsomorphicHttpClient({});
    const post = vi.spyOn(httpClient, "post").mockResolvedValue({
      data: { result: "ok" },
      headers: {},
      status: { code: 200, text: "OK" },
    });
    const gateway = new Gateway({
      httpClient,
      enableAnalytics: false,
      completeChatCache: sharedCache,
      getEmbeddingsCache: sharedCache,
    });

    const common = {
      modelSchema: { name: "shared-model" },
      getCompleteChatUrl: async () => "https://example.test/v1",
      getCompleteChatHeaders: async () => ({ Authorization: "Bearer same-token" }),
      getCompleteChatData: async () => ({ payload: "same" }),
      transformCompleteChatResponse: () => ({ messages: [] }),
      getGetEmbeddingsUrl: async () => "https://example.test/v1",
      getGetEmbeddingsHeaders: async () => ({ Authorization: "Bearer same-token" }),
      getGetEmbeddingsData: async () => ({ payload: "same" }),
      transformGetEmbeddingsResponse: () => ({ encodingFormat: "float" as const, embeddings: [] }),
    };

    const chat = await gateway.completeChat({
      model: common as unknown as ChatModelV1,
      config: {},
      messages: [{ role: "user", content: [{ modality: "text", value: "hello" }] }],
    });
    const embeddings = await gateway.getEmbeddings({
      model: common as unknown as EmbeddingModelV1,
      config: {},
      embeddingRequests: { modality: "text", requests: ["hello"] },
    });

    expect(chat.cached).toBe(false);
    expect(embeddings.cached).toBe(false);
    expect(post).toHaveBeenCalledTimes(2);
  });
});
