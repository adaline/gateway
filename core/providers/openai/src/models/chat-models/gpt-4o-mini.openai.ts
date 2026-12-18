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

// Shuts down on the OpenAI API 2027-01-14 (no longer registered with the openai provider);
// schema retained for @adaline/azure, where gpt-4o-mini remains GA until 2027-04-14.
const GPT_4o_MiniLiteral = "gpt-4o-mini";
const GPT_4o_MiniDescription =
  "Small, affordable multimodal model for fast, lightweight tasks; cheaper and more capable than GPT-3.5 Turbo. \
  Currently points to gpt-4o-mini-2024-07-18. Training data up to Oct 2023. Default snapshot deprecated by OpenAI; scheduled shutdown 2027-01-14 (replacement: gpt-6-luna).";

const GPT_4o_MiniSchema = ChatModelSchema(OpenAIChatModelRoles, OpenAIChatModelWithWebSearchModalitiesEnum).parse({
  name: GPT_4o_MiniLiteral,
  description: GPT_4o_MiniDescription,
  maxInputTokens: 128000,
  maxOutputTokens: 16384,
  roles: OpenAIChatModelRolesMap,
  modalities: OpenAIChatModelWithWebSearchModalities,
  config: {
    def: OpenAIChatModelConfigs.responseSchemaWithWebSearch(16384, 4).def,
    schema: OpenAIChatModelConfigs.responseSchemaWithWebSearch(16384, 4).schema,
  },
  price: pricingData[GPT_4o_MiniLiteral],
});

const GPT_4o_MiniOptions = BaseChatModelOptions;
type GPT_4o_MiniOptionsType = z.infer<typeof GPT_4o_MiniOptions>;

class GPT_4o_Mini extends BaseChatModel {
  constructor(options: GPT_4o_MiniOptionsType) {
    super(GPT_4o_MiniSchema, options);
  }
}

export { GPT_4o_Mini, GPT_4o_MiniLiteral, GPT_4o_MiniOptions, GPT_4o_MiniSchema, type GPT_4o_MiniOptionsType };
