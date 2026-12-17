import https from "node:https";
import axios from "axios";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { IsomorphicHttpClient } from "../../../src/plugins/http-client/isomorphic.http-client";
import {
  clearProxyEnv,
  createSelfSignedCertificate,
  RecordingProxy,
  routeProxyEnvTo,
  startHttpServer,
  startHttpsServer,
  startRecordingProxy,
  TargetServer,
  TlsCredentials,
} from "../../helpers/transport-lab";

// The client must (1) refuse a server whose certificate it cannot verify before sending anything, and
// (2) always connect straight to the URL it was given, never through a proxy taken from the environment.

const API_KEY_HEADERS = { Authorization: "Bearer sk-test-secret", "x-api-key": "test-secret" };
const SELF_SIGNED_ERROR = /self[- ]signed certificate/i;
const NON_STREAMING_METHODS = ["get", "post", "put", "delete", "patch"] as const;

const collect = async (stream: AsyncGenerator<string, void, unknown>): Promise<string> => {
  let received = "";
  for await (const chunk of stream) received += chunk;
  return received;
};

describe("IsomorphicHttpClient", () => {
  let credentials: TlsCredentials;
  let httpsServer: TargetServer;
  let httpServer: TargetServer;
  let proxy: RecordingProxy;

  // A client whose caller explicitly trusts the test certificate through their own axios instance.
  const createTrustingClient = (): IsomorphicHttpClient =>
    new IsomorphicHttpClient({
      timeoutInMilliseconds: 5000,
      axiosInstance: axios.create({ httpsAgent: new https.Agent({ ca: credentials.cert }) }),
    });

  beforeAll(async () => {
    credentials = await createSelfSignedCertificate();
    httpsServer = await startHttpsServer(credentials);
    httpServer = await startHttpServer();
    proxy = await startRecordingProxy();
  });

  afterAll(async () => {
    await Promise.all([httpsServer.close(), httpServer.close(), proxy.close()]);
  });

  beforeEach(() => {
    httpsServer.requests.length = 0;
    httpServer.requests.length = 0;
    proxy.requests.length = 0;
    proxy.connects.length = 0;
    clearProxyEnv();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("TLS certificate verification", () => {
    it.each(NON_STREAMING_METHODS)("rejects an untrusted certificate on %s and never sends the API key", async (method) => {
      const client = new IsomorphicHttpClient({ timeoutInMilliseconds: 5000 });

      await expect(client[method](`${httpsServer.url}/chat`, { prompt: "hello" }, API_KEY_HEADERS)).rejects.toMatchObject({
        info: expect.stringMatching(SELF_SIGNED_ERROR),
      });
      expect(httpsServer.requests).toHaveLength(0);
    });

    it("rejects an untrusted certificate when streaming and never sends the API key", async () => {
      const client = new IsomorphicHttpClient({ timeoutInMilliseconds: 5000 });

      await expect(
        collect(client.stream<string>(`${httpsServer.url}/chat`, "post", { stream: true }, API_KEY_HEADERS))
      ).rejects.toMatchObject({
        info: expect.stringMatching(SELF_SIGNED_ERROR),
      });
      expect(httpsServer.requests).toHaveLength(0);
    });

    // `enableProxyAgent` used to switch certificate verification off when it was true (the default).
    it.each([true, false])("still verifies certificates when the deprecated enableProxyAgent option is %s", async (enableProxyAgent) => {
      const client = new IsomorphicHttpClient({ timeoutInMilliseconds: 5000, enableProxyAgent });

      await expect(client.post(`${httpsServer.url}/chat`, { prompt: "hello" }, API_KEY_HEADERS)).rejects.toMatchObject({
        info: expect.stringMatching(SELF_SIGNED_ERROR),
      });
      await expect(
        collect(client.stream<string>(`${httpsServer.url}/chat`, "post", { stream: true }, API_KEY_HEADERS))
      ).rejects.toMatchObject({
        info: expect.stringMatching(SELF_SIGNED_ERROR),
      });
      expect(httpsServer.requests).toHaveLength(0);
    });

    // Control: the same server works once its certificate is trusted, so the rejections above come from
    // certificate verification and not from a broken test server.
    it("connects when the caller's axios instance trusts the certificate", async () => {
      const client = createTrustingClient();

      const response = await client.post<{ text: string }>(`${httpsServer.url}/chat`, { prompt: "hello" }, API_KEY_HEADERS);
      const streamed = await collect(client.stream<string>(`${httpsServer.url}/chat`, "post", { stream: true }, API_KEY_HEADERS));

      expect(response.status.code).toBe(200);
      expect(response.data.text).toBe("pong");
      expect(streamed).toBe("pong");
      expect(httpsServer.requests).toHaveLength(2);
      httpsServer.requests.forEach((request) => expect(request.headers.authorization).toBe(API_KEY_HEADERS.Authorization));
    });
  });

  describe("proxy environment variables", () => {
    beforeEach(() => {
      routeProxyEnvTo(proxy.url);
    });

    it.each(NON_STREAMING_METHODS)("connects directly to an https target on %s", async (method) => {
      const client = createTrustingClient();

      const response = await client[method]<{ text: string }>(`${httpsServer.url}/chat`, { prompt: "hello" }, API_KEY_HEADERS);

      expect(response.data.text).toBe("pong");
      expect(httpsServer.requests).toHaveLength(1);
      expect(proxy.requests).toHaveLength(0);
      expect(proxy.connects).toHaveLength(0);
    });

    it("connects directly to an https target when streaming", async () => {
      const client = createTrustingClient();

      const streamed = await collect(client.stream<string>(`${httpsServer.url}/chat`, "post", { stream: true }, API_KEY_HEADERS));

      expect(streamed).toBe("pong");
      expect(httpsServer.requests).toHaveLength(1);
      expect(proxy.requests).toHaveLength(0);
      expect(proxy.connects).toHaveLength(0);
    });

    it.each([undefined, true, false])("connects directly to an http target when enableProxyAgent is %s", async (enableProxyAgent) => {
      const client = new IsomorphicHttpClient({ timeoutInMilliseconds: 5000, enableProxyAgent });

      const response = await client.post<{ text: string }>(`${httpServer.url}/tool`, { q: "x" }, API_KEY_HEADERS);
      const streamed = await collect(client.stream<string>(`${httpServer.url}/chat`, "post", { stream: true }, API_KEY_HEADERS));

      expect(response.data.text).toBe("pong");
      expect(streamed).toBe("pong");
      expect(httpServer.requests).toHaveLength(2);
      expect(proxy.requests).toHaveLength(0);
      expect(proxy.connects).toHaveLength(0);
    });

    // axios's own `proxy` option would send an https request to the proxy in cleartext, so it is never honoured,
    // not even when the caller set it on their own instance. A caller who wants a proxy configures an agent.
    it("ignores a proxy configured on the caller's axios instance", async () => {
      clearProxyEnv();
      const { hostname, port } = new URL(proxy.url);
      const client = new IsomorphicHttpClient({
        timeoutInMilliseconds: 5000,
        axiosInstance: axios.create({
          httpsAgent: new https.Agent({ ca: credentials.cert }),
          proxy: { protocol: "http", host: hostname, port: Number(port) },
        }),
      });

      const response = await client.post<{ text: string }>(`${httpsServer.url}/chat`, { prompt: "hello" }, API_KEY_HEADERS);
      const streamed = await collect(client.stream<string>(`${httpsServer.url}/chat`, "post", { stream: true }, API_KEY_HEADERS));

      expect(response.data.text).toBe("pong");
      expect(streamed).toBe("pong");
      expect(httpsServer.requests).toHaveLength(2);
      expect(proxy.requests).toHaveLength(0);
      expect(proxy.connects).toHaveLength(0);
    });

    it("still rejects an untrusted certificate instead of handing the request to the proxy", async () => {
      const client = new IsomorphicHttpClient({ timeoutInMilliseconds: 5000 });

      await expect(client.post(`${httpsServer.url}/chat`, { prompt: "hello" }, API_KEY_HEADERS)).rejects.toMatchObject({
        info: expect.stringMatching(SELF_SIGNED_ERROR),
      });
      expect(httpsServer.requests).toHaveLength(0);
      expect(proxy.requests).toHaveLength(0);
      expect(proxy.connects).toHaveLength(0);
    });
  });
});
