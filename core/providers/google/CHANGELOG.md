# @adaline/google

## 1.21.0

### Minor Changes

- da5d4a6: Parity sync 2026-12-18 for Google. Removed gemini-2.5-pro and gemini-2.5-flash (shut down on the Gemini API on 2026-12-01). gemini-4-argon is no longer registered with the Google provider: it is deprecated and has been routed to gemini-4-carbon since 2026-12-15. Its schema is kept for Vertex AI, which still serves it.

## 1.20.0

### Minor Changes

- 7797ec4: Google + Vertex parity sync (verified against official Google pages, 2026-11-20).

  BREAKING (Vertex — for consumers pinning these literals or importing their classes):

  - Vertex: removed `gemini-2.5-pro`, `gemini-2.5-flash`, `gemini-2.5-flash-lite` (retired on Vertex 2026-10-20) and `gemini-3.6-flash` (retired on Vertex 2026-11-19; replacement `gemini-3.8-flash`). The Google-side models are kept because the Gemini API still serves them.

  Added:

  - Google: `gemini-4-carbon`, `gemini-4-argon`, `gemini-4-neon`, `gemini-4-hydrogen`, `gemini-3.8-flash` (1M input / 65,536 output, text output, `thinking_level`-only reasoning).
  - Vertex: wrappers for the same five models at Global Standard PayGo list prices.
  - Google: new `GoogleChatModelConfigs.thinkingLevel(maxOutputTokens, maxSequences, levels, defaultLevel)` builder for Gemini 3.6+ models — no temperature/topP/topK, no thinking budget, per-model thinking-level choices and default. Its schema is strict, so removed keys are rejected instead of being silently dropped. `gemini-3.6-flash` and `gemini-3.5-flash-lite` now use it.
  - Google: `XHIGH` added to the `thinkingLevel` request enum (Gemini 4 Neon / Hydrogen).

  Fixed:

  - Google: `gemini-2.5-pro` / `gemini-2.5-flash` descriptions wrongly said "shutdown 2026-10-16"; from 2026-12-01 their requests route to `gemini-3.8-flash` / `gemini-3.5-flash-lite`, billed at that model's rates. `gemini-2.5-flash-lite` is not deprecated (access limited to prior users since 2026-09-18).
  - Google: per-model thinking-level UI defaults (`gemini-3.1-flash-lite` minimal, `gemini-3-flash-preview` high, `gemini-3.1-pro-preview`(+customtools) high with MINIMAL removed — also applied to the Vertex inline schemas).
  - Google/Vertex: >200K pricing tiers were non-contiguous (`maxTokens: 200000` → `minTokens: 200001`), failing `ChatModelPrice` validation and leaving a 200,000-token prompt unpriced; the first tier now ends at 200001.
  - Google/Vertex: thinking tokens (`usageMetadata.thoughtsTokenCount`) are now counted in `completionTokens`, as Google bills them as output.
  - Vertex: `gemini-embedding-2` text price $0.15 → $0.20 per 1M; `text-multilingual-embedding-002` gets a real description.
  - Annotations: Google `gemini-3.5-flash` auto-routes to `gemini-3.6-flash`; Vertex retirement dates for `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `text-embedding-005`, `text-multilingual-embedding-002` (2027-04-01) and `gemini-embedding-001`.

### Patch Changes

- Updated dependencies [7797ec4]
- Updated dependencies [7797ec4]
  - @adaline/types@1.16.0
  - @adaline/provider@1.11.0

## 1.19.0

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

- 173dbff: Remove models the providers no longer serve, per official deprecation/retirement pages (retrieved 2026-07-29).

  BREAKING (for consumers pinning these literals or importing their classes):

  - OpenAI: `gpt-5-chat-latest`, `gpt-4o-search-preview`(+2025-03-11), `gpt-4o-mini-search-preview`(+2025-03-11) — shut down 2026-07-23; `chatgpt-4o-latest`, `gpt-4-0125-preview`, `gpt-4-turbo-preview` — already shut down earlier in 2026. `gpt-5.2-codex` is unregistered from openai routing (shut down on the OpenAI API) but its schema remains exported for `@adaline/azure`, where it stays GA until 2027-01-14.
  - Groq: `qwen/qwen3-32b`, `meta-llama/llama-4-scout-17b-16e-instruct` — shut down 2026-07-17.
  - Google & Vertex: the dated Gemini previews (`gemini-2.5-flash-preview-04-17`, `gemini-2.5-flash-lite-preview-09-2025`, `gemini-2.5-pro-preview-03-25`, `gemini-3-pro-preview`) — retirement now confirmed on both platforms; the schemas previously retained for Vertex are fully deleted.
  - Bedrock: `anthropic.claude-3-sonnet-20240229-v1:0`, `anthropic.claude-3-5-sonnet-20240620-v1:0`, `anthropic.claude-3-5-sonnet-20241022-v2:0`, `anthropic.claude-3-7-sonnet-20250219-v1:0` — AWS EOL 2026-07-30.

  Note: `gemini-embedding-001` is NOT removed — the previously annotated 2026-07-14 shutdown was a misreading of its release date; Google's deprecations table gives 2028-05-14 (annotation corrected in the follow-up release).

### Patch Changes

- Updated dependencies [173dbff]
  - @adaline/provider@1.10.6

## 1.18.1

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

## 1.18.0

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

## 1.17.13

### Patch Changes

- 28355f9: Add latest provider chat models with pricing and configs:

  - OpenAI: `gpt-5.5-pro`, `gpt-5.4-nano`, `gpt-5-pro`, `o3-pro`, and register the previously-unexposed `gpt-5.5` base model.
  - Anthropic: `claude-opus-4-8`, `claude-fable-5`.
  - Google: `gemini-3.5-flash`, `gemini-3.1-flash-lite`.

## 1.17.12

### Patch Changes

- ba89b82:

## 1.17.11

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

## 1.17.10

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

## 1.17.9

### Patch Changes

- Updated dependencies [4f55295]
  - @adaline/types@1.15.0
  - @adaline/provider@1.10.4

## 1.17.8

### Patch Changes

- 05d0d28: handle 'tool_config.include_server_side_tool_invocations' set to true for Google provider and models

## 1.17.7

### Patch Changes

- 579f9fb: fix(google): enable tool_config.include_server_side_tool_invocations when combining googleSearchTool with function tools

  Gemini rejects requests that mix the built-in google_search tool with user-provided function_declarations unless tool_config.include_server_side_tool_invocations is set to true. The provider now emits that flag automatically whenever googleSearchTool is enabled alongside function tools, preventing the 400 INVALID_ARGUMENT response.

## 1.17.6

### Patch Changes

- 48702e8: Fix top dependabot vulnerabilities
- Updated dependencies [48702e8]
  - @adaline/provider@1.10.3
  - @adaline/types@1.14.1

## 1.17.5

### Patch Changes

- 5b21690: Remove the redundant 'type' union on 'search-result' modality, not a discriminanted union anynmore
- Updated dependencies [5b21690]
  - @adaline/types@1.14.0
  - @adaline/provider@1.10.2

## 1.17.4

### Patch Changes

- Updated dependencies [3cab885]
  - @adaline/types@1.13.0
  - @adaline/provider@1.10.1

## 1.17.3

### Patch Changes

- e98e85e: bump rollup to >=4.59.0 to resolve CVE (Arbitrary File Write via Path Traversal)

## 1.17.2

### Patch Changes

- 0285f23: Add Gemini 3.1 Pro Preview models to the Google provider: `gemini-3.1-pro-preview` and `gemini-3.1-pro-preview-customtools`, including provider registration and pricing metadata.

## 1.17.1

### Patch Changes

- 5b588c2: Sync provider model registries with current docs by adding missing OpenAI, Google/Vertex, Anthropic/Bedrock, and Groq model IDs plus pricing updates.
- b4a6dd4: Fix Gemini tool-response message batching so consecutive parallel tool results are emitted in a provider-compatible grouped format.
- f49f783: Fix Gemini response schema transformation by stripping nested `additionalProperties` recursively before calling Google APIs.

## 1.17.0

### Minor Changes

- ba6ea54: Implement retry with delay (response based) + jitter in case of 429 errors

### Patch Changes

- b1b32c9: Fix Gemini response schema transformation by stripping nested `additionalProperties` recursively before calling Google APIs.
- Updated dependencies [ba6ea54]
  - @adaline/provider@1.10.0

## 1.16.0

### Minor Changes

- f50ecbb: add thoughtsignature

### Patch Changes

- Updated dependencies [f50ecbb]
  - @adaline/provider@1.9.0
  - @adaline/types@1.12.0

## 1.15.0

### Minor Changes

- adfdfbe: add reasoning to flash

## 1.14.3

### Patch Changes

- c5904e1: Support thinking config for reasoning Gemini models

## 1.14.2

### Patch Changes

- 693c463: Ignore redacted reasoning blocks for Gemini models

## 1.14.1

### Patch Changes

- 55403a3: Handle reasoning content for multi turn chats

## 1.14.0

### Minor Changes

- 283793f: Handle output only modalities in multi turn chats

## 1.13.0

### Minor Changes

- 8ffe29e: Add support for Google Search Tool across Gemini models

### Patch Changes

- Updated dependencies [8ffe29e]
  - @adaline/provider@1.8.0
  - @adaline/types@1.11.0

## 1.12.2

### Patch Changes

- 3c8f677: Add gemini-3-flash-preview, gpt-5.2-pro

## 1.12.1

### Patch Changes

- 4c45f48: Handle unsupported 'additionalProperties' key for Google models

## 1.12.0

### Minor Changes

- 14d8a3d: bump minor version

### Patch Changes

- Updated dependencies [14d8a3d]
  - @adaline/provider@1.7.0
  - @adaline/types@1.10.0

## 1.11.0

### Minor Changes

- ac10b6b: Add PairedSelectConfigItem for Gemini's safety setting configurations.

### Patch Changes

- Updated dependencies [ac10b6b]
  - @adaline/provider@1.6.0

## 1.10.0

### Minor Changes

- f10fa98: Add gpt-5-1 and gemini-3-pro

## 1.9.0

### Minor Changes

- c2a0bf9: Remove unused package files

## 1.8.1

### Patch Changes

- aa2f870: gpt5 config
- Updated dependencies [aa2f870]
  - @adaline/provider@1.5.1
  - @adaline/types@1.9.1

## 1.8.0

### Minor Changes

- fix
- 762415a: add mcp

### Patch Changes

- Updated dependencies
- Updated dependencies [762415a]
  - @adaline/provider@1.5.0
  - @adaline/types@1.9.0

## 1.7.0

### Minor Changes

- ce81194: Add file name in PDF modality

### Patch Changes

- Updated dependencies [ce81194]
  - @adaline/types@1.8.0
  - @adaline/provider@1.4.0

## 1.6.0

### Minor Changes

- 7b42304: Support isomorphic pdf content fetching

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

## 1.4.0

### Minor Changes

- 3dfe48c: add latest gemini, groq models, remove deprecated ones

## 1.3.3

### Patch Changes

- Updated dependencies [c7af267]
  - @adaline/types@1.5.0
  - @adaline/provider@1.2.3

## 1.3.2

### Patch Changes

- Updated dependencies [239ebe7]
  - @adaline/types@1.4.0
  - @adaline/provider@1.2.2

## 1.3.1

### Patch Changes

- Updated dependencies [84a5ff4]
  - @adaline/types@1.3.0
  - @adaline/provider@1.2.1

## 1.3.0

### Minor Changes

- c885d34: Add response schema support for Gemini models

## 1.2.0

### Minor Changes

- bfa8adf: Add Claude 4 models, new docs

### Patch Changes

- Updated dependencies [bfa8adf]
  - @adaline/types@1.2.0
  - @adaline/provider@1.2.0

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

## 0.17.0

### Minor Changes

- 4d02433: Add model pricing to all providers

### Patch Changes

- Updated dependencies [4d02433]
  - @adaline/provider@0.25.0
  - @adaline/types@0.23.0

## 0.16.0

### Minor Changes

- a17494d: Add unit tests, claude sonnet 3.7 extended thinking

### Patch Changes

- Updated dependencies [a17494d]
  - @adaline/provider@0.24.0
  - @adaline/types@0.22.0

## 0.15.0

### Minor Changes

- c0e688e: fixes

### Patch Changes

- Updated dependencies [c0e688e]
  - @adaline/provider@0.23.0
  - @adaline/types@0.21.0

## 0.14.0

### Minor Changes

- c3ac896: fixes

### Patch Changes

- Updated dependencies [c3ac896]
  - @adaline/provider@0.22.0
  - @adaline/types@0.20.0

## 0.13.0

### Minor Changes

- 1936d9b: First release for custom provider, abortSignal in stream

### Patch Changes

- Updated dependencies [1936d9b]
  - @adaline/provider@0.21.0
  - @adaline/types@0.19.0

## 0.12.0

### Minor Changes

- ab5b072: fixes

### Patch Changes

- Updated dependencies [ab5b072]
  - @adaline/provider@0.20.0
  - @adaline/types@0.18.0

## 0.11.0

### Minor Changes

- 749462f: minor changes

### Patch Changes

- Updated dependencies [749462f]
  - @adaline/provider@0.19.0
  - @adaline/types@0.17.0

## 0.10.0

### Minor Changes

- 2b8b3a0: Pre-release for Gateway Proxy Service

### Patch Changes

- Updated dependencies [2b8b3a0]
  - @adaline/provider@0.18.0
  - @adaline/types@0.16.0

## 0.9.0

### Minor Changes

- e9a64ad: chore: add support for model gemini-2.0-flash-exp

## 0.8.0

### Minor Changes

- 10b4f03: aggregate parallel tool call responses in a single assistant message
