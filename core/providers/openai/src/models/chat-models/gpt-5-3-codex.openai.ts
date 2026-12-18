import { z } from "zod";

import { ChatModelSchema } from "@adaline/provider";

import { OpenAIChatModelConfigs } from "../../configs";
import pricingData from "../pricing.json";
import { BaseChatModel, BaseChatModelOptions } from "./base-chat-model.openai";
import { OpenAIChatModelModalities, OpenAIChatModelModalitiesEnum, OpenAIChatModelRoles, OpenAIChatModelRolesMap } from "./types";

// Specs reference: https://platform.openai.com/docs/models/gpt-5.3-codex (retrieved 2026-02-25)
// Deprecated by OpenAI, shutting down 2027-04-01 (still registered until then). OpenAI's deprecations page
// names gpt-6.2-sol as the replacement (checked 2026-12-18).
const GPT_5_3_CodexLiteral = "gpt-5.3-codex";
const GPT_5_3_CodexDescription =
  "Latest coding-optimized GPT-5.3 Codex model for high-reliability code generation, edits, and agentic software tasks. \
  Available via the OpenAI Responses API only. Deprecated by OpenAI; scheduled shutdown 2027-04-01 (replacement: gpt-6.2-sol).";

const GPT_5_3_CodexSchema = ChatModelSchema(OpenAIChatModelRoles, OpenAIChatModelModalitiesEnum).parse({
  name: GPT_5_3_CodexLiteral,
  description: GPT_5_3_CodexDescription,
  maxInputTokens: 272000,
  maxOutputTokens: 128000,
  roles: OpenAIChatModelRolesMap,
  modalities: OpenAIChatModelModalities,
  config: {
    def: OpenAIChatModelConfigs.gpt5Codex(128000, 4).def,
    schema: OpenAIChatModelConfigs.gpt5Codex(128000, 4).schema,
  },
  price: pricingData[GPT_5_3_CodexLiteral],
});

const GPT_5_3_CodexOptions = BaseChatModelOptions;
type GPT_5_3_CodexOptionsType = z.infer<typeof GPT_5_3_CodexOptions>;

/**
 * GPT-5.3 Codex Model
 *
 * This model uses the OpenAI Responses API (/v1/responses)
 */
class GPT_5_3_Codex extends BaseChatModel {
  constructor(options: GPT_5_3_CodexOptionsType) {
    super(GPT_5_3_CodexSchema, { ...options, forceResponsesApi: true });
  }
}

export { GPT_5_3_Codex, GPT_5_3_CodexLiteral, GPT_5_3_CodexOptions, GPT_5_3_CodexSchema, type GPT_5_3_CodexOptionsType };
