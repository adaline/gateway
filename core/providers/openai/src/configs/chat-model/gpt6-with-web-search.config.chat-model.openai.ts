import { z } from "zod";

import {
  frequencyPenalty,
  maxTokens,
  presencePenalty,
  reasoningEffort5_6,
  reasoningEffortLowToMax,
  reasoningMode,
  seed,
  stop,
  toolChoice,
  verbosity,
  webSearchAllowedDomains,
  webSearchExternalAccessDefaultOff,
  webSearchTool,
} from "./common.config.chat-model.openai";
import {
  ChatModelGPT5_6WithWebSearchConfigDef,
  ChatModelGPT5_6WithWebSearchConfigSchema,
} from "./gpt5-6-with-web-search.config.chat-model.openai";
import { ChatModelResponseSchemaConfigDef, ChatModelResponseSchemaConfigSchema } from "./response-schema.config.chat-model.openai";

// Configs for the GPT-6 family (gpt-6, gpt-6.1, gpt-6.2, gpt-6.3). Like GPT-5.6, GPT-6 is default-deny
// on live web access, and every GPT-6 model except gpt-6.3-astra supports the independent reasoning
// mode (standard/pro) on the Responses API.
// See https://developers.openai.com/api/docs/guides/reasoning (retrieved 2026-11-20)
//
// Which model uses which config:
// - gpt6WithWebSearch:        gpt-6-sol, gpt-6-luna, gpt-6.1-terra
// - gpt6AstraWithWebSearch:   gpt-6-astra, gpt-6.1-sol, gpt-6.2-astra, gpt-6.2-sol (verified against the live API on 2026-12-18)
// - gpt6_3AstraWithWebSearch: gpt-6.3-astra (verified against the live API on 2026-12-18)

// GPT-6 models whose effort enum starts at 'none' (gpt-6-sol, gpt-6-luna, gpt-6.1-terra):
// none/low/medium/high/xhigh/max, default 'medium' — the same enum as GPT-5.6. They accept
// sampling parameters when effort is 'none', so the sampling controls stay.
const ChatModelGPT6WithWebSearchConfigDef = (maxOutputTokens: number, maxSequences: number) => ({
  ...ChatModelGPT5_6WithWebSearchConfigDef(maxOutputTokens, maxSequences),
  reasoningEffort: reasoningEffort5_6.def,
});

const ChatModelGPT6WithWebSearchConfigSchema = (maxOutputTokens: number, maxSequences: number) =>
  ChatModelGPT5_6WithWebSearchConfigSchema(maxOutputTokens, maxSequences).extend({
    reasoningEffort: reasoningEffort5_6.schema,
  });

// GPT-6 models that always reason (gpt-6-astra, gpt-6.1-sol, gpt-6.2-astra, gpt-6.2-sol):
// low/medium/high/xhigh/max effort, default 'medium'. They reject temperature and top_p
// ("Unsupported parameter") and reject logprobs — so temperature, topP, logProbs and topLogProbs
// are omitted. Verified against the live API on 2026-12-18 for all four models.
const ChatModelGPT6AstraWithWebSearchConfigDef = (maxOutputTokens: number, maxSequences: number) => ({
  maxTokens: maxTokens(maxOutputTokens).def,
  stop: stop(maxSequences).def,
  frequencyPenalty: frequencyPenalty.def,
  presencePenalty: presencePenalty.def,
  seed: seed.def,
  toolChoice: toolChoice.def,
  reasoningEffort: reasoningEffortLowToMax.def,
  reasoningMode: reasoningMode.def,
  verbosity: verbosity.def,
  responseFormat: ChatModelResponseSchemaConfigDef(maxOutputTokens, maxSequences).responseFormat,
  responseSchema: ChatModelResponseSchemaConfigDef(maxOutputTokens, maxSequences).responseSchema,
  webSearchTool: webSearchTool.def,
  webSearchAllowedDomains: webSearchAllowedDomains.def,
  webSearchExternalAccess: webSearchExternalAccessDefaultOff.def,
});

const ChatModelGPT6AstraWithWebSearchConfigSchema = (maxOutputTokens: number, maxSequences: number) =>
  z.object({
    maxTokens: maxTokens(maxOutputTokens).schema,
    stop: stop(maxSequences).schema,
    frequencyPenalty: frequencyPenalty.schema,
    presencePenalty: presencePenalty.schema,
    seed: seed.schema.transform((value) => (value === 0 ? undefined : value)),
    toolChoice: toolChoice.schema,
    reasoningEffort: reasoningEffortLowToMax.schema,
    reasoningMode: reasoningMode.schema,
    verbosity: verbosity.schema,
    responseFormat: ChatModelResponseSchemaConfigSchema(maxOutputTokens, maxSequences).shape.responseFormat,
    responseSchema: ChatModelResponseSchemaConfigSchema(maxOutputTokens, maxSequences).shape.responseSchema,
    webSearchTool: webSearchTool.schema,
    webSearchAllowedDomains: webSearchAllowedDomains.schema,
    webSearchExternalAccess: webSearchExternalAccessDefaultOff.schema,
  });

// gpt-6.3-astra: the Astra config without reasoningMode. The model rejects `reasoning.mode`
// ("`reasoning.mode` is not supported with this model") as well as temperature, top_p and logprobs.
// Same low..max effort enum ('none' and 'minimal' are rejected). Verified against the live API on 2026-12-18.
const ChatModelGPT6_3AstraWithWebSearchConfigDef = (maxOutputTokens: number, maxSequences: number) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { reasoningMode: _reasoningMode, ...def } = ChatModelGPT6AstraWithWebSearchConfigDef(maxOutputTokens, maxSequences);
  return def;
};

const ChatModelGPT6_3AstraWithWebSearchConfigSchema = (maxOutputTokens: number, maxSequences: number) =>
  ChatModelGPT6AstraWithWebSearchConfigSchema(maxOutputTokens, maxSequences).omit({ reasoningMode: true });

export {
  ChatModelGPT6_3AstraWithWebSearchConfigDef,
  ChatModelGPT6_3AstraWithWebSearchConfigSchema,
  ChatModelGPT6AstraWithWebSearchConfigDef,
  ChatModelGPT6AstraWithWebSearchConfigSchema,
  ChatModelGPT6WithWebSearchConfigDef,
  ChatModelGPT6WithWebSearchConfigSchema,
};
