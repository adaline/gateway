import https from "node:https";
import axios from "axios";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ChatModelV1, EmbeddingModelV1 } from "@adaline/provider";
import { MessageType, ToolType } from "@adaline/types";

import { Gateway } from "../src/gateway";
import { GatewayOptionsType } from "../src/gateway.types";
import { IsomorphicHttpClient } from "../src/plugins/http-client/isomorphic.http-client";
import {
  clearProxyEnv,
  createSelfSignedCertificate,
  RecordingProxy,
  routeProxyEnvTo,
  startHttpsServer,
  startRecordingProxy,
  TargetServer,
  TlsCredentials,
} from "./helpers/transport-lab";

// Every network-facing Gateway method, exercised through the public API against a local HTTPS server.
// The Gateway must never send credentials to a server it cannot verify, and must never route a request
// through a proxy taken from the environment.

const API_KEY = "Bearer sk-test-secret";
const SELF_SIGNED_ERROR = /self[- ]signed certificate/i;

const QUEUE_OPTIONS = { maxConcurrentTasks: 4, retryCount: 1, retry: { initialDelay: 1, exponentialFactor: 1 }, timeout: 5000 };
const MESSAGES: MessageType[] = [{ role: "user", content: [{ modality: "text", value: "ping" }] }];
const TOOL_RETRY = { maxAttempts: 1, initialDelay: 1, exponentialFactor: 1 };

async function* textChunk(chunk: string, buffer: string) {
  yield {
    partialResponse: { partialMessages: [{ role: "assistant", partialContent: { modality: "partial-text", value: chunk } }] },
    buffer,
  };
}

// Minimal models: just enough of the provider contract for the handlers to build a request and read a response.
const createChatModel = (baseUrl: string): ChatModelV1 =>
  ({
    modelSchema: { name: "stub-chat-model" },
    getCompleteChatUrl: async () => `${baseUrl}/chat`,
    getCompleteChatHeaders: async () => ({ Authorization: API_KEY, "Content-Type": "application/json" }),
    getCompleteChatData: async () => ({ prompt: "ping" }),
    transformCompleteChatResponse: (response: unknown) => ({
      messages: [{ role: "assistant", content: [{ modality: "text", value: (response as { text: string }).text }] }],
    }),
    getStreamChatUrl: async () => `${baseUrl}/chat`,
    getStreamChatHeaders: async () => ({ Authorization: API_KEY, "Content-Type": "application/json" }),
    getStreamChatData: async () => ({ prompt: "ping", stream: true }),
    transformStreamChatResponseChunk: textChunk,
    getProxyCompleteChatUrl: async () => `${baseUrl}/chat`,
    getProxyCompleteChatHeaders: async (_data: unknown, headers: Record<string, string>) => headers,
    getProxyStreamChatUrl: async () => `${baseUrl}/chat`,
    getProxyStreamChatHeaders: async (_data: unknown, headers: Record<string, string>) => headers,
    transformProxyStreamChatResponseChunk: textChunk,
  }) as unknown as ChatModelV1;

const createEmbeddingModel = (baseUrl: string): EmbeddingModelV1 =>
  ({
    modelSchema: { name: "stub-embedding-model" },
    getGetEmbeddingsUrl: async () => `${baseUrl}/embeddings`,
    getGetEmbeddingsHeaders: async () => ({ Authorization: API_KEY, "Content-Type": "application/json" }),
    getGetEmbeddingsData: async () => ({ input: ["hello"] }),
    transformGetEmbeddingsResponse: (response: unknown) => ({
      encodingFormat: "float",
      embeddings: (response as { vectors: number[][] }).vectors.map((embedding, index) => ({ index, embedding })),
    }),
  }) as unknown as EmbeddingModelV1;

const createTool = (name: string, request: NonNullable<ToolType["request"]>): ToolType => ({
  type: "function",
  definition: { schema: { name, description: "lookup", parameters: { type: "object", properties: { q: { type: "string" } } } } },
  request,
});

const callTool = async (gateway: Gateway, tool: ToolType): Promise<string> => {
  const name = tool.definition.schema.name;
  const { toolResponses } = await gateway.getToolResponses({
    tools: [tool],
    messages: [
      { role: "assistant", content: [{ modality: "tool-call", index: 0, id: "call_0", name, arguments: JSON.stringify({ q: "x" }) }] },
    ],
  });
  const toolResponse = toolResponses["call_0"];
  // A failed tool call is reported in the response rather than thrown; surface it so every method reads the same.
  if (toolResponse.apiResponse?.statusCode !== 200) throw new Error(toolResponse.data);
  return toolResponse.data;
};

// One entry per network-facing Gateway method. Each resolves to the text it got back from the server.
const GATEWAY_CALLS: { name: string; run: (gateway: Gateway, baseUrl: string) => Promise<string> }[] = [
  {
    name: "completeChat",
    run: async (gateway, baseUrl) => {
      const { response } = await gateway.completeChat({
        model: createChatModel(baseUrl),
        config: {},
        messages: MESSAGES,
        options: { enableCache: false },
      });
      return JSON.stringify(response.messages);
    },
  },
  {
    name: "streamChat",
    run: async (gateway, baseUrl) => {
      let received = "";
      for await (const part of gateway.streamChat({ model: createChatModel(baseUrl), config: {}, messages: MESSAGES })) {
        received += JSON.stringify(part.response.partialMessages);
      }
      return received.replace(/[^a-z]/g, "");
    },
  },
  {
    name: "getEmbeddings",
    run: async (gateway, baseUrl) => {
      const { response } = await gateway.getEmbeddings({
        model: createEmbeddingModel(baseUrl),
        config: {},
        embeddingRequests: { modality: "text", requests: ["hello"] },
        options: { enableCache: false },
      });
      return response.embeddings.length === 1 ? "pong" : "";
    },
  },
  {
    name: "getToolResponses (post)",
    run: (gateway, baseUrl) =>
      callTool(
        gateway,
        createTool("tool_post", {
          type: "http",
          method: "post",
          url: `${baseUrl}/tool`,
          headers: { Authorization: API_KEY },
          retry: TOOL_RETRY,
        })
      ),
  },
  {
    name: "getToolResponses (get)",
    run: (gateway, baseUrl) =>
      callTool(
        gateway,
        createTool("tool_get", {
          type: "http",
          method: "get",
          url: `${baseUrl}/tool`,
          headers: { Authorization: API_KEY },
          retry: TOOL_RETRY,
        })
      ),
  },
  {
    // The tool's own `proxyUrl` relay is an application-level feature and is unrelated to network proxies.
    name: "getToolResponses (relayed through the tool's proxyUrl)",
    run: (gateway, baseUrl) =>
      callTool(
        gateway,
        createTool("tool_relay", {
          type: "http",
          method: "post",
          url: "https://tool.invalid/run",
          proxyUrl: `${baseUrl}/tool-relay`,
          proxyHeaders: { Authorization: API_KEY },
          retry: TOOL_RETRY,
        })
      ),
  },
  {
    name: "proxyCompleteChat",
    run: async (gateway, baseUrl) => {
      const { providerResponse } = await gateway.proxyCompleteChat({
        model: createChatModel(baseUrl),
        data: { prompt: "ping" },
        headers: { authorization: API_KEY, "content-type": "application/json" },
      });
      return (providerResponse.data as { text: string }).text;
    },
  },
  {
    name: "proxyStreamChat",
    run: async (gateway, baseUrl) => {
      let received = "";
      for await (const part of gateway.proxyStreamChat({
        model: createChatModel(baseUrl),
        data: { prompt: "ping", stream: true },
        headers: { authorization: API_KEY, "content-type": "application/json" },
      })) {
        received += String(part.providerResponse);
      }
      return received;
    },
  },
  {
    name: "proxyGetEmbeddings",
    run: async (gateway, baseUrl) => {
      const { providerResponse } = await gateway.proxyGetEmbeddings({
        model: createEmbeddingModel(baseUrl),
        data: { input: "hello" },
        headers: { authorization: API_KEY, "content-type": "application/json" },
      });
      return (providerResponse.data as { text: string }).text;
    },
  },
];

// How consumers construct the Gateway today. `enableProxyAgent` is deprecated and must make no difference.
const GATEWAY_OPTIONS: { name: string; options: GatewayOptionsType }[] = [
  { name: "default options", options: {} },
  { name: "enableProxyAgent: false", options: { enableProxyAgent: false } },
  { name: "enableProxyAgent: true", options: { enableProxyAgent: true } },
];

describe("Gateway transport", () => {
  let credentials: TlsCredentials;
  let server: TargetServer;
  let proxy: RecordingProxy;

  beforeAll(async () => {
    credentials = await createSelfSignedCertificate();
    server = await startHttpsServer(credentials);
    proxy = await startRecordingProxy();
  });

  afterAll(async () => {
    await Promise.all([server.close(), proxy.close()]);
  });

  beforeEach(() => {
    server.requests.length = 0;
    proxy.requests.length = 0;
    proxy.connects.length = 0;
    clearProxyEnv();
    // The Gateway logs rejected requests to the console; keep the test output readable.
    vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe.each(GATEWAY_OPTIONS)("with $name", ({ options }) => {
    const createGateway = (extra: GatewayOptionsType = {}): Gateway =>
      new Gateway({ ...options, enableAnalytics: false, queueOptions: QUEUE_OPTIONS, ...extra });

    describe("when the server's certificate cannot be verified", () => {
      it.each(GATEWAY_CALLS)("$name fails and sends nothing to the server", async ({ run }) => {
        await expect(run(createGateway(), server.url)).rejects.toThrow(SELF_SIGNED_ERROR);
        expect(server.requests).toHaveLength(0);
      });
    });

    describe("when proxy environment variables are set", () => {
      // The caller trusts the test certificate through their own axios instance.
      const createTrustingGateway = (): Gateway =>
        createGateway({
          httpClient: new IsomorphicHttpClient({
            timeoutInMilliseconds: 5000,
            axiosInstance: axios.create({ httpsAgent: new https.Agent({ ca: credentials.cert }) }),
          }),
        });

      beforeEach(() => {
        routeProxyEnvTo(proxy.url);
      });

      it.each(GATEWAY_CALLS)("$name connects directly to the server and never touches the proxy", async ({ run }) => {
        await expect(run(createTrustingGateway(), server.url)).resolves.toContain("pong");

        expect(server.requests).toHaveLength(1);
        expect(server.requests[0].headers.authorization).toBe(API_KEY);
        expect(proxy.requests).toHaveLength(0);
        expect(proxy.connects).toHaveLength(0);
      });

      it.each(GATEWAY_CALLS)("$name still refuses an unverified server instead of using the proxy", async ({ run }) => {
        await expect(run(createGateway(), server.url)).rejects.toThrow(SELF_SIGNED_ERROR);

        expect(server.requests).toHaveLength(0);
        expect(proxy.requests).toHaveLength(0);
        expect(proxy.connects).toHaveLength(0);
      });
    });
  });
});
