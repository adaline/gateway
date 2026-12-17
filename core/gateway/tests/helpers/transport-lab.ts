import http from "node:http";
import https from "node:https";
import { AddressInfo } from "node:net";
import { generate } from "selfsigned";
import { vi } from "vitest";

// Local servers for transport tests. Nothing here talks to a real provider: every server listens on
// 127.0.0.1 and records what reached it, so tests can assert where credentials did and did not go.

type TlsCredentials = { key: string; cert: string };

type RecordedRequest = {
  method: string;
  path: string;
  headers: http.IncomingHttpHeaders;
  body: string;
};

type TargetServer = {
  /** Origin without a trailing slash, e.g. https://localhost:1234 */
  url: string;
  /** Every request that got far enough to be read by the server. */
  requests: RecordedRequest[];
  close: () => Promise<void>;
};

type RecordingProxy = {
  url: string;
  /** Absolute-form requests: what a client sends when it hands a request to the proxy in cleartext. */
  requests: RecordedRequest[];
  /** "host:port" targets of CONNECT tunnels the proxy was asked to open. */
  connects: string[];
  close: () => Promise<void>;
};

const PROXY_ENV_VARS = ["HTTP_PROXY", "http_proxy", "HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"];
const NO_PROXY_ENV_VARS = ["NO_PROXY", "no_proxy"];

/**
 * A throwaway self-signed certificate for localhost: what an attacker without a trusted certificate can present.
 * It is generated in memory for each run, so no key is committed and no system tool is needed.
 */
const createSelfSignedCertificate = async (): Promise<TlsCredentials> => {
  const notAfterDate = new Date();
  notAfterDate.setDate(notAfterDate.getDate() + 2);
  const { private: key, cert } = await generate([{ name: "commonName", value: "localhost" }], {
    keySize: 2048,
    algorithm: "sha256",
    notAfterDate,
    extensions: [
      {
        name: "subjectAltName",
        altNames: [
          { type: 2, value: "localhost" },
          { type: 7, ip: "127.0.0.1" },
        ],
      },
    ],
  });
  return { key, cert };
};

const listen = (server: http.Server): Promise<number> =>
  new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)));

const close = (server: http.Server): Promise<void> =>
  new Promise((resolve) => {
    server.closeAllConnections();
    server.close(() => resolve());
  });

const readBody = (req: http.IncomingMessage): Promise<string> =>
  new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", () => resolve(""));
  });

const isStreamRequest = (body: string): boolean => {
  try {
    return (JSON.parse(body) as { stream?: boolean }).stream === true;
  } catch {
    return false;
  }
};

/** A stand-in for a provider or tool endpoint. Streams when the JSON body has `stream: true`. */
const createTargetHandler = (requests: RecordedRequest[]): http.RequestListener => {
  return async (req, res) => {
    const body = await readBody(req);
    requests.push({ method: req.method ?? "", path: (req.url ?? "").split("?")[0], headers: req.headers, body });

    if (isStreamRequest(body)) {
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write("po");
      res.end("ng");
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ text: "pong", vectors: [[0.1, 0.2, 0.3]] }));
  };
};

const startHttpsServer = async (credentials: TlsCredentials): Promise<TargetServer> => {
  const requests: RecordedRequest[] = [];
  const server = https.createServer(credentials, createTargetHandler(requests));
  const port = await listen(server);
  return { url: `https://localhost:${port}`, requests, close: () => close(server) };
};

const startHttpServer = async (): Promise<TargetServer> => {
  const requests: RecordedRequest[] = [];
  const server = http.createServer(createTargetHandler(requests));
  const port = await listen(server);
  return { url: `http://localhost:${port}`, requests, close: () => close(server) };
};

/** A forward proxy that never forwards anything: it only records that a client tried to use it. */
const startRecordingProxy = async (): Promise<RecordingProxy> => {
  const requests: RecordedRequest[] = [];
  const connects: string[] = [];
  const server = http.createServer(async (req, res) => {
    const body = await readBody(req);
    requests.push({ method: req.method ?? "", path: req.url ?? "", headers: req.headers, body });
    res.writeHead(502);
    res.end();
  });
  server.on("connect", (req, socket) => {
    connects.push(req.url ?? "");
    socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
  });
  const port = await listen(server);
  return { url: `http://127.0.0.1:${port}`, requests, connects, close: () => close(server) };
};

/** Point every proxy environment variable at `proxyUrl`, with no NO_PROXY exemption for localhost. */
const routeProxyEnvTo = (proxyUrl: string): void => {
  PROXY_ENV_VARS.forEach((name) => vi.stubEnv(name, proxyUrl));
  NO_PROXY_ENV_VARS.forEach((name) => vi.stubEnv(name, ""));
};

/** Start from a proxy-free environment, whatever the machine running the tests has configured. */
const clearProxyEnv = (): void => {
  [...PROXY_ENV_VARS, ...NO_PROXY_ENV_VARS].forEach((name) => vi.stubEnv(name, ""));
};

export {
  clearProxyEnv,
  createSelfSignedCertificate,
  routeProxyEnvTo,
  startHttpServer,
  startHttpsServer,
  startRecordingProxy,
  type RecordedRequest,
  type RecordingProxy,
  type TargetServer,
  type TlsCredentials,
};
