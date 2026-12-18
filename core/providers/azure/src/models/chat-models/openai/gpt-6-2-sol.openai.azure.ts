import { z } from "zod";

import { GPT_6_2_SolSchema as OpenAI_GPT_6_2_SolSchema } from "@adaline/openai";

import { BaseChatModelOptions } from "../chat-model-options.azure";
import { BaseChatModelOpenAI } from "./base-chat-model.openai.azure";

// Specs reference: https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure
// Retirement schedule: https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/model-retirement-schedule
// Azure GA: 2026-11-17. Azure retirement: no date published yet (checked 2026-12-18).
// Pricing: Azure Retail Prices API, product "Azure OpenAI GPT6" (effective 2026-11-01). Global Standard is
// $2 / $10 per 1M tokens, $4 / $15 long-context — equal to OpenAI's.
// Like the existing gpt-5.4-pro / gpt-5-pro wrappers, this wrapper does not set forceResponsesApi: the shared
// Azure base routes to the deployment's chat/completions URL.
const GPT_6_2_SolLiteral = "gpt-6.2-sol" as const;
const GPT_6_2_SolSchema = OpenAI_GPT_6_2_SolSchema;
const GPT_6_2_SolOptions = BaseChatModelOptions;
type GPT_6_2_SolOptionsType = z.infer<typeof GPT_6_2_SolOptions>;

class GPT_6_2_Sol extends BaseChatModelOpenAI {
  constructor(options: GPT_6_2_SolOptionsType) {
    super(GPT_6_2_SolSchema, options);
  }
}

export { GPT_6_2_Sol, GPT_6_2_SolOptions, GPT_6_2_SolSchema, GPT_6_2_SolLiteral, type GPT_6_2_SolOptionsType };
