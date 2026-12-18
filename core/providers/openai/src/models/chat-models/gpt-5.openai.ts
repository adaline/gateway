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

// Retired on the OpenAI API 2026-12-11 (no longer registered with the openai provider);
// schema retained for @adaline/azure, where gpt-5 remains GA until 2027-02-09.
const GPT_5Literal = "gpt-5";
const GPT_5Description =
  "Most advanced GPT-5 model for complex reasoning and problem-solving tasks. \
  Knowledge cutoff: September 30, 2024. Deprecated by OpenAI; scheduled shutdown 2026-12-11 (replacement: gpt-6.1-sol).";

const GPT_5Schema = ChatModelSchema(OpenAIChatModelRoles, OpenAIChatModelWithWebSearchModalitiesEnum).parse({
  name: GPT_5Literal,
  description: GPT_5Description,
  maxInputTokens: 272000,
  maxOutputTokens: 128000,
  roles: OpenAIChatModelRolesMap,
  modalities: OpenAIChatModelWithWebSearchModalities,
  config: {
    def: OpenAIChatModelConfigs.gpt5WithWebSearch(128000, 4).def,
    schema: OpenAIChatModelConfigs.gpt5WithWebSearch(128000, 4).schema,
  },
  price: pricingData[GPT_5Literal],
});

const GPT_5Options = BaseChatModelOptions;
type GPT_5OptionsType = z.infer<typeof GPT_5Options>;

class GPT_5 extends BaseChatModel {
  constructor(options: GPT_5OptionsType) {
    super(GPT_5Schema, options);
  }
}

export { GPT_5, GPT_5Literal, GPT_5Options, GPT_5Schema, type GPT_5OptionsType };
