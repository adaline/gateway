# Adaline Gateway

![npm bundle size](https://img.shields.io/bundlephobia/minzip/@adaline/gateway)
![npm type definitions](https://img.shields.io/npm/types/@adaline/gateway)
![ESLint](https://img.shields.io/badge/ESLint-passing-brightgreen.svg)
![NPM](https://img.shields.io/npm/l/@adaline/gateway)
[![NPM version](https://img.shields.io/npm/v/@adaline/gateway.svg)](https://npmjs.org/package/@adaline/gateway)

The only fully local production-grade Super SDK that provides a simple, unified, and powerful interface for calling more than 300+ LLMs.

- Production-ready and used by enterprises.
- Fully local and _NOT_ a proxy. You can deploy it anywhere.
- Comes with batching, retries, caching, callbacks, and OpenTelemetry support.
- Supports custom plugins for caching, logging, HTTP client, and more. You can use it like LEGOs and make it work with your infrastructure.
- Supports plug-and-play providers. You can run fully custom providers and still leverage all the benefits of Adaline Gateway.

## Features

- 🔧 Strongly typed in TypeScript
- 📦 Isomorphic - works everywhere
- 🔒 100% local and private and _NOT_ a proxy
- 🛠️ Tool calling support across all compatible LLMs
- 📊 Batching for all requests with custom queue support
- 🔄 Automatic retries with exponential backoff
- ⏳ Caching with custom cache plug-in support
- 📞 Callbacks for full custom instrumentation and hooks
- 🔍 OpenTelemetry to plug tracing into your existing infrastructure
- 🔌 Plug-and-play custom providers for local and custom models

## Quickstart

### Install packages

```bash
npm install @adaline/gateway @adaline/types @adaline/openai @adaline/anthropic
```

### Create a Gateway object

Gateway object maintains the queue, cache, callbacks, implements OpenTelemetry, etc. You should use the same Gateway object everywhere to get the benefits of all the features.

```typescript
import { Gateway } from "@adaline/gateway";

const gateway = new Gateway();
```

`completeChat` and `getEmbeddings` cache responses by default. The cache key includes the model, input, provider URL, body, and headers, including `options.customHeaders`. Each call gets its own `metadataForCallbacks`. The returned `provider.request` includes the body and endpoint with an empty headers object and no URL credentials, query, or fragment.

If your HTTP client adds credentials after the Gateway builds the request, use a separate cache per tenant or set `options.enableCache` to `false`.

### Create a provider object

Provider object stores the types/information about all the models within that provider. It exposes the list of all the chat `openai.chatModelLiterals()` and embedding `openai.embeddingModelLiterals()` models.

```typescript
import { Anthropic } from "@adaline/anthropic";
import { OpenAI } from "@adaline/openai";

const openai = new OpenAI();
const anthropic = new Anthropic();
```

### Create a model object

Model object enforces the types from roles, to config, to different modalities that are supported by that model. You can also provide other keys like `baseUrl`, `organization`, etc.

Model object also exposes functions:

- `transformModelRequest` that takes a request formatted for the provider and converts it into the Adaline super-types.
- `getStreamChatData` that is then used to compose other provider calls. For example, calling an Anthropic model from Bedrock.
- and many more to enable deep composability and provide runtime validations.

```typescript
const gpt54Mini = openai.chatModel({
  modelName: "gpt-5.4-mini",
  apiKey: "your-api-key",
});

const sonnet = anthropic.chatModel({
  modelName: "claude-sonnet-5-5",
  apiKey: "your-api-key",
});
```

### Create the config object

Config object provides type checks and also accepts generics that can be used to add max, min, and other validation checks per model.

```typescript
import { Config } from "@adaline/types";

const config = Config().parse({
  maxTokens: 200,
  temperature: 0.9,
});
```

### Create the messages object

Message object is the Adaline super-type that supports all the roles and modalities across 300+ LLMs.

```typescript
import { MessageType } from "@adaline/types";

const messages: MessageType[] = [
  {
    role: "system",
    content: [
      {
        modality: "text",
        value: "You are a helpful assistant. You are extremely concise.",
      },
    ],
  },
  {
    role: "user",
    content: [
      {
        modality: "text",
        value: `What is ${Math.floor(Math.random() * 100) + 1} + ${Math.floor(Math.random() * 100) + 1}?`,
      },
    ],
  },
];
```

### Stream chat using Gateway

```typescript
await gateway.streamChat({
  model: gpt54Mini,
  config: config,
  messages: messages,
});
```

### Complete chat using Gateway

```typescript
await gateway.completeChat({
  model: sonnet,
  config: config,
  messages: messages,
});
```

## Network and TLS

The Gateway connects straight to the URL it is given: a model's `baseUrl` (or the provider's default) and the URLs of your HTTP tools. The server's TLS certificate is always verified with the runtime's defaults, and there is no option to turn verification off.

- **Private or corporate CAs:** add the CA to Node's trust store with [`NODE_EXTRA_CA_CERTS`](https://nodejs.org/api/cli.html#node_extra_ca_certsfile).
- **Your own LLM gateway:** set the model's `baseUrl`.
- **Proxies:** `HTTP_PROXY`, `HTTPS_PROXY` and `ALL_PROXY` are ignored. The `enableProxyAgent` option is deprecated and has no effect.

If you need full control of the transport, pass your own `HttpClient`, or an `IsomorphicHttpClient` built on your own axios instance:

```typescript
import https from "node:https";
import axios from "axios";

import { Gateway, IsomorphicHttpClient } from "@adaline/gateway";

const gateway = new Gateway({
  httpClient: new IsomorphicHttpClient({
    timeoutInMilliseconds: 60_000,
    axiosInstance: axios.create({ httpsAgent: new https.Agent({ ca: privateCaPem }) }),
  }),
});
```
