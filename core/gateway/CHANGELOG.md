# @adaline/gateway

## 1.16.2

### Patch Changes

- 1bd800e: Scope `completeChat` and `getEmbeddings` cache keys to the full effective provider request, including provider URL, body, headers, and `options.customHeaders`, with canonical key ordering and case-insensitive header merging. Cache hits now return isolated clones with each call's own `metadataForCallbacks`, and `provider.request` omits request headers as well as URL credentials, query parameters, and fragments.

## 1.16.1

### Patch Changes

- d4a9965: Dependency security upgrades. `axios` now requires `^1.20.0` (was `^1.14.0`), the first release line that includes the fixes for the published axios advisories, and `uuid` moves from `^10.0.0` to `^11.1.1`. No API or behaviour changes, and the compiled code is unchanged.

## 1.16.0

### Minor Changes

- a9bc41b: Security: always verify TLS certificates and connect directly. The non-streaming Node HTTP path created its HTTPS agent with `rejectUnauthorized: false`, so anyone able to present a self-signed certificate could read provider API keys and prompts (reported by Lukmana). Built-in forward-proxy support is removed together with the `proxy-agent` dependency: the Gateway now always connects straight to the model's `baseUrl` or the tool URL, ignores `HTTP_PROXY`, `HTTPS_PROXY` and `ALL_PROXY`, and never lets axios proxy a request on its own, for regular, streaming and analytics requests alike. `enableProxyAgent` is deprecated and ignored (still accepted, so existing code compiles). Migration: to trust a private or corporate CA use `NODE_EXTRA_CA_CERTS`; to control the transport pass your own `HttpClient`, or an `IsomorphicHttpClient` built on your own axios instance. Also fixes `new Gateway()` throwing a dynamic-require error for `proxy-agent` in ESM and browser builds, and `PostAnalytics` now accepts an optional `endpointUrl`.

## 1.15.1

### Patch Changes

- 6432fa6: Documentation housekeeping: refresh the quickstart examples to current models, correct the provider embedding matrix, and add the missing package READMEs for `@adaline/xai`, `@adaline/tsconfig` and `eslint-config-adaline`.

## 1.15.0

### Minor Changes

- 4f55295:

## 1.14.1

### Patch Changes

- 48702e8: Fix top dependabot vulnerabilities

## 1.14.0

### Minor Changes

- 5b21690: Remove the redundant 'type' union on 'search-result' modality, not a discriminanted union anynmore

## 1.13.1

### Patch Changes

- e98e85e: bump rollup to >=4.59.0 to resolve CVE (Arbitrary File Write via Path Traversal)

## 1.13.0

### Minor Changes

- ba6ea54: Implement retry with delay (response based) + jitter in case of 429 errors

## 1.12.0

### Minor Changes

- f50ecbb: add thoughtsignature

## 1.11.1

### Patch Changes

- c44ce3a: Release latest modalities ('search-result' and 'error') into Gateway

## 1.11.0

### Minor Changes

- 14d8a3d: bump minor version

## 1.10.0

### Minor Changes

- 717f754: increased the backoff time in retry delays

## 1.9.1

### Patch Changes

- aa2f870: gpt5 config

## 1.9.0

### Minor Changes

- fix
- 762415a: add mcp

## 1.8.0

### Minor Changes

- ce81194: Add file name in PDF modality

## 1.7.0

### Minor Changes

- 349b6d6: Update 'pdf' modality support across Gateway

## 1.6.0

### Minor Changes

- 60cf332: Add proxyHeaders for proxy get-tool-responses

## 1.5.0

### Minor Changes

- c7af267: Update schema for tool request

## 1.4.0

### Minor Changes

- 239ebe7: Add proxyHeaders in tools for routing get responses request via a proxy

## 1.3.0

### Minor Changes

- 84a5ff4: support auto tool calls with custom tool api, proxy routing, telemetry, etc.

## 1.2.0

### Minor Changes

- bfa8adf: Add Claude 4 models, new docs

## 1.1.0

### Minor Changes

- fe8d747: Rename image modality media_type to mediaType

## 1.0.0

### Major Changes

- e74908d: first stable, major release

## 0.33.0

### Minor Changes

- 4d02433: Add model pricing to all providers

## 0.32.0

### Minor Changes

- a17494d: Add unit tests, claude sonnet 3.7 extended thinking

## 0.31.0

### Minor Changes

- c0e688e: fixes

## 0.30.0

### Minor Changes

- c3ac896: fixes

## 0.29.0

### Minor Changes

- 1936d9b: First release for custom provider, abortSignal in stream

## 0.28.0

### Minor Changes

- ab5b072: fixes

## 0.27.0

### Minor Changes

- 749462f: minor changes

## 0.26.0

### Minor Changes

- 2b8b3a0: Pre-release for Gateway Proxy Service

## 0.25.0

### Minor Changes

- 06a8f0e: Add support for more models and fixes for openai

## 0.24.0

### Minor Changes

- 23dd75c: Fix for browser enviroment
