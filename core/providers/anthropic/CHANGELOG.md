# @adaline/anthropic

## 1.17.0

### Minor Changes

- da5d4a6: Parity sync 2026-12-18 for Anthropic. Removed claude-sonnet-4-5-20250929, which was retired on the Claude API on 2026-11-30 and now returns 404. claude-opus-4-5-20251101 is deprecated and retires on 2027-01-22; it stays registered for now. Bedrock keeps both models.

### Patch Changes

- 7587c98: Reject assistant prefill locally for Claude models that do not support it. Models from the Claude 4.6 generation onward answer a conversation that ends with an assistant message with a 400 ("This model does not support assistant message prefill. The conversation must end with a user message."), which reached callers as a raw HTTP error. For those models (claude-sonnet-4-6, claude-opus-4-6, claude-opus-4-7, claude-opus-4-8, claude-fable-5, claude-sonnet-5, claude-opus-5, claude-fable-5-1, claude-fable-5-2, claude-opus-5-5, claude-sonnet-5-5, claude-haiku-5-5, and the same models on Bedrock) the request is now refused before it is sent, with an `InvalidMessagesError` that names the model and says the conversation must end with a user or tool-result message. Messages are never rewritten. Models that accept prefill (claude-haiku-4-5, claude-opus-4-5) and models that have not been verified behave exactly as before.

## 1.16.0

### Minor Changes

- 7797ec4: Parity sync 2026-11-20 for Claude on the Claude API and AWS Bedrock (verified against Anthropic's models, pricing, thinking and effort docs, AWS model cards and the AWS pricing feed).

  **Adaptive thinking and effort (fixes broken thinking on current models).** Claude Opus 4.7, Opus 4.8 and every Claude 5.x model reject `thinking: { type: "enabled", budget_tokens }` with a 400 error, so these models now use a new `adaptiveThinking` config:

  - `thinkingMode` → `thinking: { type: "adaptive", display: "summarized" }`, `{ type: "disabled" }` or `{ type: "between_tools" }`, limited to the values each model accepts.
  - `reasoningEffort` → `output_config.effort` (`low`/`medium`/`high`/`xhigh`/`max`, per-model levels and defaults).
  - `temperature` / `topP` / `topK` are no longer offered on models that reject non-default sampling values.
  - `toolChoice` drops `any` and named tools on models that reject forced tool use (Opus 5.5, Sonnet 5.5, Fable 5.1, Fable 5.2) and offers `auto` / `none`.
  - Opus 4.6 and Sonnet 4.6 move from deprecated budget thinking to adaptive thinking. **Breaking:** pass `thinkingMode` / `reasoningEffort` instead of `reasoningEnabled` / `maxReasoningTokens` for these models.
  - Opus 4.5 keeps budget thinking and gains the `reasoningEffort` control.

  **Stop reason.** `ChatResponse` and `PartialChatResponse` gain an optional `stopReason` string, and `mergePartialMessages` carries the last one reported. Anthropic and Bedrock populate it from `stop_reason`, so a `"refusal"` (HTTP 200 from the dual-use classifiers on Fable 5.x / Opus 5.5) can be told apart from an ordinary completion.

  Added:

  - Anthropic: `claude-fable-5-2`, `claude-fable-5-1`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` (prompt-length tiered pricing), `voyage-code-4`.
  - Bedrock: `anthropic.claude-fable-5-2`, `anthropic.claude-fable-5-1`, `anthropic.claude-opus-5-5`, `anthropic.claude-sonnet-5-5`, `anthropic.claude-haiku-5-5`. Bedrock Claude models now support thinking (adaptive or extended, matching the Claude API).
  - Bedrock inference-profile prefixes `apac.`, `au.`, `jp.`, `ca.`, `in.` and `us-gov.` are now recognised.

  Removed (Bedrock end of life) — **breaking** for consumers pinning these literals: `anthropic.claude-3-haiku-20240307-v1:0`, `anthropic.claude-3-5-haiku-20241022-v1:0`, `anthropic.claude-sonnet-4-20250514-v1:0`.

  Corrected: `claude-sonnet-5` pricing $3/$15 → $2/$10 (the intro price became standard); `voyage-4-large` $0.18 → $0.12; Haiku 4.5 max output 8K → 64K with extended thinking; Sonnet 4.6 1M input / 128K output; Opus 4.6 and 4.7 1M input; Bedrock Opus 4.6 1M input and Haiku 4.5 64K output; descriptions and data-retention notes.

### Patch Changes

- Updated dependencies [7797ec4]
- Updated dependencies [7797ec4]
  - @adaline/types@1.16.0
  - @adaline/provider@1.11.0

## 1.15.0

### Minor Changes

- 173dbff: Add the latest provider models and correct spec/pricing drift (verified against official provider pages, 2026-07-29).

  Added:

  - Anthropic: `claude-opus-5` (1M context, 128K output, adaptive thinking).
  - Bedrock: `anthropic.claude-opus-5` and `anthropic.claude-fable-5` — the fable-5 gap from the previous sync is closed (AWS pricing confirmed at $10/$50 via the AWS pricing feed; requires the provider_data_share opt-in).
  - Google: `gemini-3.6-flash`, `gemini-3.5-flash-lite` (both GA 2026-07-21).
  - Vertex: wrappers for both new Gemini models.
  - xAI: newly documented reasoning-effort controls for `grok-4.5` (low/medium/high, default high) and `grok-4.20-multi-agent-0309` (low/medium/high/xhigh, selecting agent count).

  Fixed:

  - OpenAI gpt-5.6 family: usable input corrected to 922K (was the 1.05M total context window); long-context pricing tiers added for `gpt-5.6-sol` and `gpt-5.6-luna`; reasoning-effort enum gains `max`.
  - Google: `gemini-embedding-001` deprecation annotation corrected — shutdown is 2028-05-14, not 2026-07-14 (release-date misread in the previous sync).
  - Vertex: `gemini-3.1-pro-preview`(+customtools) output pricing was understated ($8/$12 → $12/$18; >200K input $3.5 → $4).
  - Groq: `openai/gpt-oss-120b` was priced at gpt-oss-20b's rates ($0.075/$0.30 → $0.15/$0.60); documented max-output corrections for qwen3.6-27b (16,384) and the gpt-oss family (65,536).
  - Bedrock: `anthropic.claude-opus-4-8` $6/$30 → $5/$25; `anthropic.claude-3-5-haiku` $1/$5 → $0.80/$4.00 (standard on-demand rate, not latency-optimized).
  - Provider: `SelectStringConfigItem` def accepts `default: null` for params whose upstream documents no default.

### Patch Changes

- Updated dependencies [173dbff]
  - @adaline/provider@1.10.6

## 1.14.1

### Patch Changes

- c4b114e: Add the latest provider models (researched 2026-07-10 from official docs, pricing, and deprecation pages).

  Added:

  - OpenAI: `gpt-5.6-sol`, `gpt-5.6-terra` (tiered pricing @272k), `gpt-5.6-luna`, with new `reasoning_effort: xhigh` and `reasoning_mode: standard|pro` config support (reasoningMode routes via the Responses API; the gpt-5.6 web-search bundle is default-deny on live web access).
  - Anthropic: `claude-sonnet-5` (1M context, 128K output).
  - Azure OpenAI: `gpt-5.4`, `gpt-5.4-mini`, `gpt-5.4-nano`, `gpt-5.4-pro`, `gpt-5.5`, `gpt-5-pro`, `o3-pro`, `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`.
  - Bedrock: `anthropic.claude-sonnet-5`, `anthropic.claude-opus-4-8`.
  - Vertex: `gemini-3.5-flash`, `gemini-3.1-flash-lite`.
  - Groq: `qwen/qwen3.6-27b`, `meta-llama/llama-prompt-guard-2-86m`, `meta-llama/llama-prompt-guard-2-22m`.
  - xAI: `grok-4.5`, `grok-4.3`, `grok-4.20-0309-reasoning`, `grok-4.20-0309-non-reasoning`, `grok-4.20-multi-agent-0309`, `grok-build-0.1` — the replacement catalog for the models retired in the previous release.

  Fixed:

  - Bedrock (minor): corrected model IDs `anthropic.claude-opus-4-7-v1` → `anthropic.claude-opus-4-7` and `anthropic.claude-sonnet-4-6-v1` → `anthropic.claude-sonnet-4-6` (old IDs were never served), plus wrong 200K context limits (now 1M per AWS model cards).
  - OpenAI: `chatgpt-5.2` was missing its pricing entry, so runtime cost lookup threw.
  - Google: `gemini-2.5-pro` pricing is now context-tiered @200k; `gemini-embedding-2` corrected to $0.20/M.
  - xAI (minor): request schema narrows `reasoning_effort` to the documented values (`none`, `low`).
  - Deprecation notes added to descriptions of deprecated-but-live models across OpenAI, Google, and Groq (notably `gemini-embedding-001` shuts down 2026-07-14).

## 1.14.0

### Minor Changes

- 6209467: Remove models the providers no longer serve, per official deprecation/retirement pages (retrieved 2026-07-10).

  BREAKING (for consumers pinning these literals or importing their classes):

  - Anthropic: all Claude 3.x models and the Claude 4 20250514 snapshots (9 models, retired on the first-party API).
  - Google: the Gemini 1.5 and 2.0 families, `text-embedding-004`, `text-embedding-001` (13 models removed); the retired 2.5/3 preview models are unregistered from routing but their schemas remain exported for `@adaline/vertex` (4 models).
  - Vertex: the Gemini 1.5 and 2.0 families, `text-embedding-004`, `textembedding-gecko@003`, `textembedding-gecko-multilingual@001` (14 models).
  - Azure OpenAI: the GPT-3.5/GPT-4 legacy family and retired chat aliases (`gpt-5-chat-latest`, `gpt-5.2-chat-latest`, `chatgpt-5.2`, `chatgpt-4o-latest`) (13 models).
  - Bedrock: `anthropic.claude-3-opus-20240229-v1:0`, `anthropic.claude-opus-4-20250514-v1:0`.
  - Groq: `gemma2-9b-it`, `deepseek-r1-distill-llama-70b`, `moonshotai/kimi-k2-instruct(-0905)`, `meta-llama/llama-4-maverick-17b-128e-instruct`, `meta-llama/llama-guard-4-12b`.
  - xAI: the entire previous catalog (grok-2/grok-3/grok-4/grok-4.1-fast families and `grok-code-fast-1`, 14 models retired by xAI on 2026-05-15). Replacement models land in the follow-up release.

  Also:

  - Sweeps orphan pricing-only keys with no model files across google, vertex, groq, xai, and anthropic.
  - Vertex: `text-multilingual-embedding-002` had a model file but was never registered with the provider; now routable.
  - Bedrock: legacy models still served (Claude 3 Haiku/Sonnet, 3.5 Sonnet v1+v2, 3.7 Sonnet, Sonnet 4) are annotated with their AWS EOL dates.

## 1.13.11

### Patch Changes

- 28355f9: Add latest provider chat models with pricing and configs:

  - OpenAI: `gpt-5.5-pro`, `gpt-5.4-nano`, `gpt-5-pro`, `o3-pro`, and register the previously-unexposed `gpt-5.5` base model.
  - Anthropic: `claude-opus-4-8`, `claude-fable-5`.
  - Google: `gemini-3.5-flash`, `gemini-3.1-flash-lite`.

## 1.13.10

### Patch Changes

- ba89b82:

## 1.13.9

### Patch Changes

- 233d4e4: New embedding models shipped in #217 (catalog top-up, no breaking changes):

  **Google (Generative Language API)**

  - `gemini-embedding-001` registered in `provider.google.ts` so `getEmbeddingModel("gemini-embedding-001")` dispatches correctly. (Model file was added in a prior commit but not wired into `embeddingModelFactories`.)
  - `gemini-embedding-2` — Matryoshka, default 3072 dims (configurable to 768 / 1536 / 3072 via `outputDimensionality`), max input 8192 tokens (4× v1).

  **Vertex AI**

  - `gemini-embedding-001` registered (same fix as Google).
  - `gemini-embedding-2` — same model on the Vertex surface.
  - `text-embedding-005` — English-only general-purpose text embedding, default 768 dims, drop-in successor to `text-embedding-004`.

  **Anthropic (Voyage)**

  - `voyage-4-large` — top-quality general purpose, 1024 default dims, 32K input tokens. $0.18/M.
  - `voyage-4` — balanced cost/quality, 1024, 32K. $0.06/M.
  - `voyage-4-lite` — lower latency, lower cost, 1024, 32K. $0.02/M.
  - `voyage-4-nano` — open-weight, smallest tier, 1024, 32K. $0.01/M.

  All literals verified against the official docs at PR-creation time (`ai.google.dev/gemini-api/docs/embeddings`, `docs.voyageai.com/docs/embeddings`).

## 1.13.8

### Patch Changes

- ab5f7df: Add current-generation Voyage embedding models and full embedding pricing + config support.

  - New models registered under the Anthropic provider: `voyage-3.5`, `voyage-3.5-lite`, `voyage-3-large`, `voyage-code-3` (32K context; default output dimension 1024, configurable to 256/512/1024/2048).
  - Embedding-model pricing: new `EmbeddingModelPrice` type (`@adaline/types`), a `price` field on `EmbeddingModelSchema` and a now-required `getModelPricing()` on `EmbeddingModelV1` (`@adaline/provider`), and per-model USD-per-1M-token pricing for all ten Voyage models.
  - `getModelPricing()` is now required on every embedding model. Every provider implements it: OpenAI, Google, Vertex and Together AI return per-model pricing (Together AI does a runtime model-name lookup and throws for unknown models, like its chat models), while Azure throws "Pricing configuration not supported azure provider." (mirroring its chat models).
  - Embedding config now supports `output_dimension` and `output_dtype` (float/int8/uint8/binary/ubinary) on the flexible-dimension models, in addition to `input_type`, `encoding_format`, and `truncation`. `output_dimension` is forwarded to the Voyage API as an integer.

  Fully backwards compatible: legacy fixed-dimension models keep their existing config (no `output_dimension`/`output_dtype`), `EmbeddingModelSchema.price` is runtime-permissive so dynamic base schemas can omit it, and existing `getEmbeddings` calls are unaffected.

- Updated dependencies [ab5f7df]
  - @adaline/provider@1.10.5
  - @adaline/types@1.15.1

## 1.13.7

### Patch Changes

- Updated dependencies [4f55295]
  - @adaline/types@1.15.0
  - @adaline/provider@1.10.4

## 1.13.6

### Patch Changes

- 5523824: Add support for Anthropic Claude Opus 4.7 (`claude-opus-4-7`) in the Anthropic provider and Claude Opus 4.7 on Amazon Bedrock (`anthropic.claude-opus-4-7-v1`) with pricing metadata ($5/M input, $25/M output). Supports 200K context, 128K max output tokens, and extended thinking.

## 1.13.5

### Patch Changes

- 48702e8: Fix top dependabot vulnerabilities
- Updated dependencies [48702e8]
  - @adaline/provider@1.10.3
  - @adaline/types@1.14.1

## 1.13.4

### Patch Changes

- 5b21690: Remove the redundant 'type' union on 'search-result' modality, not a discriminanted union anynmore
- Updated dependencies [5b21690]
  - @adaline/types@1.14.0
  - @adaline/provider@1.10.2

## 1.13.3

### Patch Changes

- Updated dependencies [3cab885]
  - @adaline/types@1.13.0
  - @adaline/provider@1.10.1

## 1.13.2

### Patch Changes

- e98e85e: bump rollup to >=4.59.0 to resolve CVE (Arbitrary File Write via Path Traversal)

## 1.13.1

### Patch Changes

- 5b588c2: Sync provider model registries with current docs by adding missing OpenAI, Google/Vertex, Anthropic/Bedrock, and Groq model IDs plus pricing updates.

## 1.13.0

### Minor Changes

- ba6ea54: Implement retry with delay (response based) + jitter in case of 429 errors

### Patch Changes

- Updated dependencies [ba6ea54]
  - @adaline/provider@1.10.0

## 1.12.1

### Patch Changes

- c574f01: Add Claude Opus 4.6 model support to Anthropic and Bedrock providers

## 1.12.0

### Minor Changes

- f50ecbb: add thoughtsignature

### Patch Changes

- Updated dependencies [f50ecbb]
  - @adaline/provider@1.9.0
  - @adaline/types@1.12.0

## 1.11.0

### Minor Changes

- 283793f: Handle output only modalities in multi turn chats

## 1.10.1

### Patch Changes

- Updated dependencies [8ffe29e]
  - @adaline/provider@1.8.0
  - @adaline/types@1.11.0

## 1.10.0

### Minor Changes

- 14d8a3d: bump minor version

### Patch Changes

- Updated dependencies [14d8a3d]
  - @adaline/provider@1.7.0
  - @adaline/types@1.10.0

## 1.9.1

### Patch Changes

- Updated dependencies [ac10b6b]
  - @adaline/provider@1.6.0

## 1.9.0

### Minor Changes

- 15f7267: add Claude Opus 4.5 model (claude-opus-4-5-20251101)

## 1.8.0

### Minor Changes

- e4be96c: Add Claude Sonnet 4.5

## 1.7.1

### Patch Changes

- aa2f870: gpt5 config
- Updated dependencies [aa2f870]
  - @adaline/provider@1.5.1
  - @adaline/types@1.9.1

## 1.7.0

### Minor Changes

- fix
- 762415a: add mcp

### Patch Changes

- Updated dependencies
- Updated dependencies [762415a]
  - @adaline/provider@1.5.0
  - @adaline/types@1.9.0

## 1.6.0

### Minor Changes

- ce81194: Add file name in PDF modality

### Patch Changes

- Updated dependencies [ce81194]
  - @adaline/types@1.8.0
  - @adaline/provider@1.4.0

## 1.5.1

### Patch Changes

- Updated dependencies [349b6d6]
  - @adaline/types@1.7.0
  - @adaline/provider@1.3.0

## 1.5.0

### Minor Changes

- 7732146: Support PDF modality content, add Google provider support

### Patch Changes

- Updated dependencies [7732146]
  - @adaline/types@1.6.0
  - @adaline/provider@1.2.4

## 1.4.3

### Patch Changes

- Updated dependencies [c7af267]
  - @adaline/types@1.5.0
  - @adaline/provider@1.2.3

## 1.4.2

### Patch Changes

- Updated dependencies [239ebe7]
  - @adaline/types@1.4.0
  - @adaline/provider@1.2.2

## 1.4.1

### Patch Changes

- Updated dependencies [84a5ff4]
  - @adaline/types@1.3.0
  - @adaline/provider@1.2.1

## 1.4.0

### Minor Changes

- 4aabd6c: Fix anthropic media_type request field

## 1.3.0

### Minor Changes

- bfa8adf: Add Claude 4 models, new docs

### Patch Changes

- Updated dependencies [bfa8adf]
  - @adaline/types@1.2.0
  - @adaline/provider@1.2.0

## 1.2.0

### Minor Changes

- 07e196a: Fix openai o-series models stream complete chat

## 1.1.0

### Minor Changes

- fe8d747: Rename image modality media_type to mediaType

### Patch Changes

- Updated dependencies [fe8d747]
  - @adaline/provider@1.1.0
  - @adaline/types@1.1.0

## 1.0.0

### Major Changes

- e74908d: first stable, major release

### Patch Changes

- Updated dependencies [e74908d]
  - @adaline/provider@1.0.0
  - @adaline/types@1.0.0

## 0.28.0

### Minor Changes

- 4d02433: Add model pricing to all providers

### Patch Changes

- Updated dependencies [4d02433]
  - @adaline/provider@0.25.0
  - @adaline/types@0.23.0

## 0.27.0

### Minor Changes

- a17494d: Add unit tests, claude sonnet 3.7 extended thinking

### Patch Changes

- Updated dependencies [a17494d]
  - @adaline/provider@0.24.0
  - @adaline/types@0.22.0

## 0.26.0

### Minor Changes

- c0e688e: fixes

### Patch Changes

- Updated dependencies [c0e688e]
  - @adaline/provider@0.23.0
  - @adaline/types@0.21.0

## 0.25.0

### Minor Changes

- c3ac896: fixes

### Patch Changes

- Updated dependencies [c3ac896]
  - @adaline/provider@0.22.0
  - @adaline/types@0.20.0

## 0.24.0

### Minor Changes

- 1936d9b: First release for custom provider, abortSignal in stream

### Patch Changes

- Updated dependencies [1936d9b]
  - @adaline/provider@0.21.0
  - @adaline/types@0.19.0

## 0.23.0

### Minor Changes

- ab5b072: fixes

### Patch Changes

- Updated dependencies [ab5b072]
  - @adaline/provider@0.20.0
  - @adaline/types@0.18.0

## 0.22.0

### Minor Changes

- 749462f: minor changes

### Patch Changes

- Updated dependencies [749462f]
  - @adaline/provider@0.19.0
  - @adaline/types@0.17.0

## 0.21.0

### Minor Changes

- 2b8b3a0: Pre-release for Gateway Proxy Service

### Patch Changes

- Updated dependencies [2b8b3a0]
  - @adaline/provider@0.18.0
  - @adaline/types@0.16.0

## 0.20.0

### Minor Changes

- 06a8f0e: Add support for more models and fixes for openai

## 0.19.0

### Minor Changes

- 5dbc462: fix anthropic embedding base url
