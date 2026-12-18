# @adaline/together-ai

## 1.10.9

### Patch Changes

- da5d4a6: Pricing sync 2026-12-18. Groq raised gpt-oss prices: openai/gpt-oss-120b is now 0.33 / 0.71 USD per 1M tokens, and openai/gpt-oss-20b and openai/gpt-oss-safeguard-20b are 0.17 / 0.36. The OpenRouter and Together AI pricing catalogs are regenerated from their public sources.

## 1.10.8

### Patch Changes

- 7797ec4: Regenerate the OpenRouter and Together AI pricing catalogs from their live sources (2026-11-20).

  - OpenRouter: rebuilt from `https://openrouter.ai/api/v1/models` — 469 priced models (412 added, 244 de-listed models dropped, 34 price changes on retained ids). Long-context price tiers are now carried as token ranges. Variable-price routers (`openrouter/auto` and friends) are omitted rather than stored as `-1000000`, which previously produced negative costs.
  - Together AI: rebuilt from the serverless models documentation — 26 current serverless chat models; all 77 previous entries (retired chat models plus image, audio, embedding and rerank models misfiled in the chat catalog) are dropped.
  - Added `scripts/pricing/regenerate-openrouter-together.py` to make future refreshes repeatable.

- Updated dependencies [7797ec4]
- Updated dependencies [7797ec4]
  - @adaline/types@1.16.0
  - @adaline/provider@1.11.0

## 1.10.7

### Patch Changes

- Updated dependencies [173dbff]
  - @adaline/provider@1.10.6

## 1.10.6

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

## 1.10.5

### Patch Changes

- Updated dependencies [4f55295]
  - @adaline/types@1.15.0
  - @adaline/provider@1.10.4

## 1.10.4

### Patch Changes

- 48702e8: Fix top dependabot vulnerabilities
- Updated dependencies [48702e8]
  - @adaline/provider@1.10.3
  - @adaline/types@1.14.1

## 1.10.3

### Patch Changes

- 5b21690: Remove the redundant 'type' union on 'search-result' modality, not a discriminanted union anynmore
- Updated dependencies [5b21690]
  - @adaline/types@1.14.0
  - @adaline/provider@1.10.2

## 1.10.2

### Patch Changes

- Updated dependencies [3cab885]
  - @adaline/types@1.13.0
  - @adaline/provider@1.10.1

## 1.10.1

### Patch Changes

- e98e85e: bump rollup to >=4.59.0 to resolve CVE (Arbitrary File Write via Path Traversal)

## 1.10.0

### Minor Changes

- ba6ea54: Implement retry with delay (response based) + jitter in case of 429 errors

### Patch Changes

- Updated dependencies [ba6ea54]
  - @adaline/provider@1.10.0

## 1.9.0

### Minor Changes

- f50ecbb: add thoughtsignature

### Patch Changes

- Updated dependencies [f50ecbb]
  - @adaline/provider@1.9.0
  - @adaline/types@1.12.0

## 1.8.0

### Minor Changes

- 283793f: Handle output only modalities in multi turn chats

## 1.7.1

### Patch Changes

- Updated dependencies [8ffe29e]
  - @adaline/provider@1.8.0
  - @adaline/types@1.11.0

## 1.7.0

### Minor Changes

- 14d8a3d: bump minor version

### Patch Changes

- Updated dependencies [14d8a3d]
  - @adaline/provider@1.7.0
  - @adaline/types@1.10.0

## 1.6.1

### Patch Changes

- Updated dependencies [ac10b6b]
  - @adaline/provider@1.6.0

## 1.6.0

### Minor Changes

- f10fa98: Add gpt-5-1 and gemini-3-pro

## 1.5.1

### Patch Changes

- aa2f870: gpt5 config
- Updated dependencies [aa2f870]
  - @adaline/provider@1.5.1
  - @adaline/types@1.9.1

## 1.5.0

### Minor Changes

- fix
- 762415a: add mcp

### Patch Changes

- Updated dependencies
- Updated dependencies [762415a]
  - @adaline/provider@1.5.0
  - @adaline/types@1.9.0

## 1.4.0

### Minor Changes

- ce81194: Add file name in PDF modality

### Patch Changes

- Updated dependencies [ce81194]
  - @adaline/types@1.8.0
  - @adaline/provider@1.4.0

## 1.3.1

### Patch Changes

- Updated dependencies [349b6d6]
  - @adaline/types@1.7.0
  - @adaline/provider@1.3.0

## 1.3.0

### Minor Changes

- 7732146: Support PDF modality content, add Google provider support

### Patch Changes

- Updated dependencies [7732146]
  - @adaline/types@1.6.0
  - @adaline/provider@1.2.4

## 1.2.3

### Patch Changes

- Updated dependencies [c7af267]
  - @adaline/types@1.5.0
  - @adaline/provider@1.2.3

## 1.2.2

### Patch Changes

- Updated dependencies [239ebe7]
  - @adaline/types@1.4.0
  - @adaline/provider@1.2.2

## 1.2.1

### Patch Changes

- Updated dependencies [84a5ff4]
  - @adaline/types@1.3.0
  - @adaline/provider@1.2.1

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

## 0.16.0

### Minor Changes

- 4d02433: Add model pricing to all providers

### Patch Changes

- Updated dependencies [4d02433]
  - @adaline/provider@0.25.0
  - @adaline/types@0.23.0

## 0.15.0

### Minor Changes

- a17494d: Add unit tests, claude sonnet 3.7 extended thinking

### Patch Changes

- Updated dependencies [a17494d]
  - @adaline/provider@0.24.0
  - @adaline/types@0.22.0

## 0.14.0

### Minor Changes

- c0e688e: fixes

### Patch Changes

- Updated dependencies [c0e688e]
  - @adaline/provider@0.23.0
  - @adaline/types@0.21.0

## 0.13.0

### Minor Changes

- c3ac896: fixes

### Patch Changes

- Updated dependencies [c3ac896]
  - @adaline/provider@0.22.0
  - @adaline/types@0.20.0

## 0.12.0

### Minor Changes

- 1936d9b: First release for custom provider, abortSignal in stream

### Patch Changes

- Updated dependencies [1936d9b]
  - @adaline/provider@0.21.0
  - @adaline/types@0.19.0

## 0.11.0

### Minor Changes

- ab5b072: fixes

### Patch Changes

- Updated dependencies [ab5b072]
  - @adaline/provider@0.20.0
  - @adaline/types@0.18.0

## 0.10.0

### Minor Changes

- 749462f: minor changes

### Patch Changes

- Updated dependencies [749462f]
  - @adaline/provider@0.19.0
  - @adaline/types@0.17.0

## 0.9.0

### Minor Changes

- 2b8b3a0: Pre-release for Gateway Proxy Service

### Patch Changes

- Updated dependencies [2b8b3a0]
  - @adaline/provider@0.18.0
  - @adaline/types@0.16.0

## 0.8.0

### Minor Changes

- 10b4f03: aggregate parallel tool call responses in a single assistant message
