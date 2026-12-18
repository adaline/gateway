import { z } from "zod";

import { GPT_6_2_AstraSchema as OpenAI_GPT_6_2_AstraSchema } from "@adaline/openai";

import { BaseChatModelOptions } from "../chat-model-options.azure";
import { BaseChatModelOpenAI } from "./base-chat-model.openai.azure";

// Specs reference: https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure
// Retirement schedule: https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/model-retirement-schedule
// Azure GA: 2026-11-17. Azure retirement: no date published yet (checked 2026-12-18).
// Pricing: Azure Retail Prices API, product "Azure OpenAI GPT6" (effective 2026-11-01). Global Standard is
// $8 / $40 per 1M tokens, $16 / $60 long-context — equal to OpenAI's.
// Like the existing gpt-5.4-pro / gpt-5-pro wrappers, this wrapper does not set forceResponsesApi: the shared
// Azure base routes to the deployment's chat/completions URL.
const GPT_6_2_AstraLiteral = "gpt-6.2-astra" as const;
const GPT_6_2_AstraSchema = OpenAI_GPT_6_2_AstraSchema;
const GPT_6_2_AstraOptions = BaseChatModelOptions;
type GPT_6_2_AstraOptionsType = z.infer<typeof GPT_6_2_AstraOptions>;

class GPT_6_2_Astra extends BaseChatModelOpenAI {
  constructor(options: GPT_6_2_AstraOptionsType) {
    super(GPT_6_2_AstraSchema, options);
  }
}

export { GPT_6_2_Astra, GPT_6_2_AstraOptions, GPT_6_2_AstraSchema, GPT_6_2_AstraLiteral, type GPT_6_2_AstraOptionsType };
