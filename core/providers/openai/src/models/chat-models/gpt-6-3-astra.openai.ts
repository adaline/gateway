import { z } from "zod";

import { ChatModelSchema } from "@adaline/provider";

import { OpenAIChatModelConfigs } from "../../configs";
import pricingData from "../pricing.json";
import { BaseChatModel, BaseChatModelOptions } from "./base-chat-model.openai";
import {
  OpenAIChatModelRoles,
  OpenAIChatModelRolesMap,
  OpenAIChatModelWithWebSearchModalities,
  OpenAIChatModelWithWebSearchModalitiesEnum,
} from "./types";

// Specs reference: https://developers.openai.com/api/docs/models/gpt-6.3-astra (retrieved 2026-12-18);
// config verified against the live API on 2026-12-18. Released 2026-12-11.
// 1,050,000 context window (922,000 usable input), 128,000 max output. Text + image in, text out, reasoning.
// Two pricing tiers: >272K input bills the whole request at the higher rate ($8/$40, then $16/$60 per 1M tokens).
// Reasoning effort: low/medium/high/xhigh/max ('none' and 'minimal' are rejected). The default is not published,
// so it keeps 'medium' like the other GPT-6 models.
// Rejects `reasoning.mode` ("`reasoning.mode` is not supported with this model"), temperature, top_p and logprobs,
// so reasoningMode, temperature, topP, logProbs and topLogProbs are omitted from its config.
const GPT_6_3_AstraLiteral = "gpt-6.3-astra";
const GPT_6_3_AstraDescription =
  "GPT-6.3 Astra reasoning model with text and image input, tool calling and web search. \
  Knowledge cutoff: May 18, 2026.";

const GPT_6_3_AstraSchema = ChatModelSchema(OpenAIChatModelRoles, OpenAIChatModelWithWebSearchModalitiesEnum).parse({
  name: GPT_6_3_AstraLiteral,
  description: GPT_6_3_AstraDescription,
  maxInputTokens: 922000,
  maxOutputTokens: 128000,
  roles: OpenAIChatModelRolesMap,
  modalities: OpenAIChatModelWithWebSearchModalities,
  config: {
    def: OpenAIChatModelConfigs.gpt6_3AstraWithWebSearch(128000, 4).def,
    schema: OpenAIChatModelConfigs.gpt6_3AstraWithWebSearch(128000, 4).schema,
  },
  price: pricingData[GPT_6_3_AstraLiteral],
});

const GPT_6_3_AstraOptions = BaseChatModelOptions;
type GPT_6_3_AstraOptionsType = z.infer<typeof GPT_6_3_AstraOptions>;

/**
 * GPT-6.3 Astra Model
 *
 * Function tools on gpt-6.3-astra only work through the Responses API (Chat Completions answers 400
 * "Function tools with reasoning_effort are not supported for gpt-6.3-astra in /v1/chat/completions"),
 * so this model is always routed to /v1/responses.
 */
class GPT_6_3_Astra extends BaseChatModel {
  constructor(options: GPT_6_3_AstraOptionsType) {
    super(GPT_6_3_AstraSchema, { ...options, forceResponsesApi: true });
  }
}

export { GPT_6_3_Astra, GPT_6_3_AstraLiteral, GPT_6_3_AstraOptions, GPT_6_3_AstraSchema, type GPT_6_3_AstraOptionsType };
