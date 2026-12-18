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
// schema retained for @adaline/azure, where gpt-4o-2024-08-06 remains GA until 2027-04-14.
const GPT_4o_2024_08_06Literal = "gpt-4o-2024-08-06";
const GPT_4o_2024_08_06Description =
  "Latest snapshot of gpt-4o that supports Structured Outputs. Training data up to Oct 2023. \
  Deprecated by OpenAI; scheduled shutdown 2027-01-14 (replacement: gpt-6-luna).";

const GPT_4o_2024_08_06Schema = ChatModelSchema(OpenAIChatModelRoles, OpenAIChatModelWithWebSearchModalitiesEnum).parse({
  name: GPT_4o_2024_08_06Literal,
  description: GPT_4o_2024_08_06Description,
  maxInputTokens: 128000,
  maxOutputTokens: 16384,
  roles: OpenAIChatModelRolesMap,
  modalities: OpenAIChatModelWithWebSearchModalities,
  config: {
    def: OpenAIChatModelConfigs.responseSchemaWithWebSearch(16384, 4).def,
    schema: OpenAIChatModelConfigs.responseSchemaWithWebSearch(16384, 4).schema,
  },
  price: pricingData[GPT_4o_2024_08_06Literal],
});

const GPT_4o_2024_08_06Options = BaseChatModelOptions;
type GPT_4o_2024_08_06OptionsType = z.infer<typeof GPT_4o_2024_08_06Options>;

class GPT_4o_2024_08_06 extends BaseChatModel {
  constructor(options: GPT_4o_2024_08_06OptionsType) {
    super(GPT_4o_2024_08_06Schema, options);
  }
}

export {
  GPT_4o_2024_08_06,
  GPT_4o_2024_08_06Literal,
  GPT_4o_2024_08_06Options,
  GPT_4o_2024_08_06Schema,
  type GPT_4o_2024_08_06OptionsType,
};
