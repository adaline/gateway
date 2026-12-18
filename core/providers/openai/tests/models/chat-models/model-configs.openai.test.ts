import { describe, expect, it } from "vitest";

import { ChatModelSchemaType } from "@adaline/provider";

import { OpenAI } from "../../../src";
import { OpenAIChatModelConfigs } from "../../../src/configs";
import {
  GPT_4o_2024_08_06Schema,
  GPT_4o_Mini_2024_07_18Schema,
  GPT_4o_MiniSchema,
  GPT_4oSchema,
  GPT_5_MiniSchema,
  GPT_5_NanoSchema,
  GPT_5_ProSchema,
  GPT_5Schema,
} from "../../../src/models";

type SelectStringDef = { type: "select-string"; default: string | null; choices: string[] };

function effortDef(schema: ChatModelSchemaType): SelectStringDef {
  const def = schema.config.def.reasoningEffort;
  if (!def || def.type !== "select-string") throw new Error(`expected select-string reasoningEffort for ${schema.name}`);
  return def as SelectStringDef;
}

// Unregistered from the openai provider on 2026-12-18 (shut down, or shutting down, on the OpenAI API) but still
// exported for @adaline/azure. Their specs did not change, so the spec assertions below read the exported schemas.
const azureRetainedSchemas: Record<string, ChatModelSchemaType> = {
  "gpt-5": GPT_5Schema,
  "gpt-5-mini": GPT_5_MiniSchema,
  "gpt-5-nano": GPT_5_NanoSchema,
  "gpt-5-pro": GPT_5_ProSchema,
  "gpt-4o": GPT_4oSchema,
  "gpt-4o-2024-08-06": GPT_4o_2024_08_06Schema,
  "gpt-4o-mini": GPT_4o_MiniSchema,
  "gpt-4o-mini-2024-07-18": GPT_4o_Mini_2024_07_18Schema,
};

describe("OpenAI model config definitions", () => {
  const provider = new OpenAI();
  const schemas = provider.chatModelSchemas();

  // o3, o3-2025-04-16 and o3-pro were shut down by OpenAI on 2026-12-11 and deleted, and the o-series config
  // (decimal temperature 0..2) had no other user, so it was removed with them.
  it("no longer registers o3 or exports the o-series config", () => {
    expect(schemas.o3).toBeUndefined();
    expect(schemas["o3-2025-04-16"]).toBeUndefined();
    expect(schemas["o3-pro"]).toBeUndefined();
    const builders = OpenAIChatModelConfigs as Record<string, unknown>;
    expect(builders.oSeries).toBeUndefined();
    expect(builders.oSeriesWithWebSearch).toBeUndefined();
  });

  // No registered model uses the o1-series config any more (o1 was retired 2026-10-23), but the
  // config is still exported, so keep its fixed-temperature contract covered.
  it("keeps the o1-series config temperature fixed at 1.0", () => {
    const o1Config = OpenAIChatModelConfigs.o1Series(100000, 4);
    const temperatureDef = o1Config.def.temperature;

    if (temperatureDef.type !== "range") throw new Error("expected range config for temperature");
    expect(temperatureDef.min).toBe(1);
    expect(temperatureDef.max).toBe(1);
    expect(o1Config.schema.safeParse({ temperature: 0.7 }).success).toBe(false);
  });

  // chatgpt-5.2 is no longer returned by the OpenAI models API and was deleted on 2026-12-18. gpt-5.2 uses the
  // same config builder, so the response format controls stay covered there.
  it("no longer registers chatgpt-5.2; gpt-5.2 exposes the response format controls", () => {
    expect(schemas["chatgpt-5.2"]).toBeUndefined();

    const gpt52Schema = schemas["gpt-5.2"];
    const responseFormatDef = gpt52Schema.config.def.responseFormat;

    expect(gpt52Schema.name).toBe("gpt-5.2");
    expect(responseFormatDef.type).toBe("select-string");
    if (responseFormatDef.type !== "select-string") throw new Error("expected select-string config for responseFormat");
    expect(responseFormatDef.choices).toEqual(expect.arrayContaining(["text", "json_object", "json_schema"]));
  });

  describe("reasoning effort enums and defaults", () => {
    const noneToMax = ["none", "low", "medium", "high", "xhigh", "max"];
    const lowToMax = ["low", "medium", "high", "xhigh", "max"];

    it.each(["gpt-6-astra", "gpt-6.1-sol", "gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.3-astra"])(
      "%s: low..max (no none), default medium",
      (literal) => {
        const def = effortDef(schemas[literal]);
        expect(def.choices).toEqual(lowToMax);
        expect(def.default).toBe("medium");
        expect(schemas[literal].config.schema.safeParse({ reasoningEffort: "none" }).success).toBe(false);
        expect(schemas[literal].config.schema.safeParse({ reasoningEffort: "max" }).success).toBe(true);
      }
    );

    it("gpt-6.3-astra rejects 'minimal' as well as 'none'", () => {
      const schema = schemas["gpt-6.3-astra"].config.schema;
      expect(schema.safeParse({ reasoningEffort: "minimal" }).success).toBe(false);
      expect(schema.safeParse({ reasoningEffort: "none" }).success).toBe(false);
      for (const effort of lowToMax) {
        expect(schema.safeParse({ reasoningEffort: effort }).success, `effort ${effort}`).toBe(true);
      }
    });

    it.each(["gpt-6-luna", "gpt-6-sol", "gpt-6.1-terra"])("%s: none..max, default medium", (literal) => {
      const def = effortDef(schemas[literal]);
      expect(def.choices).toEqual(noneToMax);
      expect(def.default).toBe("medium");
      expect(schemas[literal].config.schema.safeParse({ reasoningEffort: "minimal" }).success).toBe(false);
    });

    it.each(["gpt-5.6-sol", "gpt-5.6-terra", "gpt-5.6-luna"])("%s: none..max without minimal, default medium", (literal) => {
      const def = effortDef(schemas[literal]);
      expect(def.choices).toEqual(noneToMax);
      expect(def.choices).not.toContain("minimal");
      expect(def.default).toBe("medium");
      expect(schemas[literal].config.schema.safeParse({ reasoningEffort: "minimal" }).success).toBe(false);
    });

    it("gpt-5.5: none..xhigh, default medium", () => {
      const def = effortDef(schemas["gpt-5.5"]);
      expect(def.choices).toEqual(["none", "low", "medium", "high", "xhigh"]);
      expect(def.default).toBe("medium");
    });

    it("gpt-5.2 and gpt-5.4 keep the 'none' default", () => {
      expect(effortDef(schemas["gpt-5.2"]).default).toBe("none");
      expect(effortDef(schemas["gpt-5.4"]).default).toBe("none");
    });

    it("gpt-5.5-pro: medium/high/xhigh, default high", () => {
      const def = effortDef(schemas["gpt-5.5-pro"]);
      expect(def.choices).toEqual(["medium", "high", "xhigh"]);
      expect(def.default).toBe("high");
    });

    it("gpt-5-pro (unregistered, schema retained for Azure): high only", () => {
      expect(schemas["gpt-5-pro"]).toBeUndefined();
      const def = effortDef(azureRetainedSchemas["gpt-5-pro"]);
      expect(def.choices).toEqual(["high"]);
      expect(def.default).toBe("high");
      expect(azureRetainedSchemas["gpt-5-pro"].config.schema.safeParse({ reasoningEffort: "medium" }).success).toBe(false);
    });
  });

  describe("1.05M-context GPT-5.x family", () => {
    it.each(["gpt-5.4", "gpt-5.4-pro", "gpt-5.5", "gpt-5.5-pro"])("%s reports the same 922000 usable input as gpt-5.6", (literal) => {
      expect(schemas[literal].maxInputTokens).toBe(922000);
      expect(schemas[literal].maxOutputTokens).toBe(128000);
    });
  });

  describe("GPT-6 family", () => {
    const gpt6WithReasoningMode = [
      "gpt-6-astra",
      "gpt-6-sol",
      "gpt-6-luna",
      "gpt-6.1-sol",
      "gpt-6.1-terra",
      "gpt-6.2-astra",
      "gpt-6.2-sol",
    ];
    const gpt6 = [...gpt6WithReasoningMode, "gpt-6.3-astra"];
    // Verified against the live API on 2026-12-18: these reject temperature, top_p and logprobs.
    const gpt6WithoutSampling = ["gpt-6-astra", "gpt-6.1-sol", "gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.3-astra"];
    // These accept sampling parameters when effort is 'none'.
    const gpt6WithSampling = ["gpt-6-sol", "gpt-6-luna", "gpt-6.1-terra"];
    const samplingKeys = ["temperature", "topP", "logProbs", "topLogProbs"];

    it.each(gpt6)("%s: 922000 max input, 128000 max output", (literal) => {
      const schema = schemas[literal];
      expect(schema.maxInputTokens).toBe(922000);
      expect(schema.maxOutputTokens).toBe(128000);
      const maxTokensDef = schema.config.def.maxTokens;
      if (maxTokensDef.type !== "range") throw new Error("expected range config for maxTokens");
      expect(maxTokensDef.max).toBe(128000);
    });

    it.each(gpt6WithReasoningMode)("%s: reasoning mode", (literal) => {
      const schema = schemas[literal];
      expect(schema.config.def.reasoningMode).toBeDefined();
      expect(schema.config.schema.parse({ reasoningMode: "pro" })).toMatchObject({ reasoningMode: "pro" });
    });

    it.each(gpt6WithoutSampling)("%s has no temperature, topP, logProbs or topLogProbs config", (literal) => {
      const def = schemas[literal].config.def as Record<string, unknown>;
      expect(def.temperature).toBeUndefined();
      expect(def.topP).toBeUndefined();
      expect(def.logProbs).toBeUndefined();
      expect(def.topLogProbs).toBeUndefined();
      // The Zod schema drops them too, so they can never reach the request.
      const parsed = schemas[literal].config.schema.parse({ temperature: 0.2, topP: 0.5, logProbs: true, topLogProbs: 3 });
      for (const key of samplingKeys) expect(parsed, `parsed ${key}`).not.toHaveProperty(key);
    });

    it.each(gpt6WithSampling)("%s keeps the sampling controls", (literal) => {
      const def = schemas[literal].config.def as Record<string, unknown>;
      for (const key of samplingKeys) expect(def[key], `${literal} ${key}`).toBeDefined();
    });

    it.each(["gpt-6.1-sol", "gpt-6.2-astra", "gpt-6.2-sol"])("%s uses exactly the gpt-6-astra config keys", (literal) => {
      expect(Object.keys(schemas[literal].config.def)).toEqual(Object.keys(schemas["gpt-6-astra"].config.def));
      expect(Object.keys(schemas[literal].config.def)).toContain("reasoningMode");
    });

    it("the low-to-max GPT-6 config that offered sampling controls is gone", () => {
      expect((OpenAIChatModelConfigs as Record<string, unknown>).gpt6LowToMaxWithWebSearch).toBeUndefined();
    });

    it("gpt-6.2-astra has two pricing tiers split at 272K input tokens", () => {
      const price = schemas["gpt-6.2-astra"].price;
      if (!price) throw new Error("expected price for gpt-6.2-astra");
      expect(price.tokenRanges).toEqual([
        { minTokens: 0, maxTokens: 272000, prices: { base: { inputPricePerMillion: 8, outputPricePerMillion: 40 } } },
        { minTokens: 272000, maxTokens: null, prices: { base: { inputPricePerMillion: 16, outputPricePerMillion: 60 } } },
      ]);
    });

    describe("gpt-6.3-astra", () => {
      const schema = schemas["gpt-6.3-astra"];

      it("is registered with its own name and text + image + tool + web search modalities", () => {
        expect(provider.chatModelLiterals()).toContain("gpt-6.3-astra");
        expect(schema.name).toBe("gpt-6.3-astra");
        expect(schema.modalities).toEqual(schemas["gpt-6.2-astra"].modalities);
        expect(schema.roles).toEqual(schemas["gpt-6.2-astra"].roles);
      });

      it("has a 1,050,000 context window: 922000 max input, 128000 max output", () => {
        expect(schema.maxInputTokens).toBe(922000);
        expect(schema.maxOutputTokens).toBe(128000);
        expect(schema.maxInputTokens + schema.maxOutputTokens).toBe(1050000);
      });

      it("has two pricing tiers split at 272K input tokens: $8/$40, then $16/$60", () => {
        const price = schema.price;
        if (!price) throw new Error("expected price for gpt-6.3-astra");
        expect(price.modelName).toBe("gpt-6.3-astra");
        expect(price.currency).toBe("USD");
        expect(price.tokenRanges).toEqual([
          { minTokens: 0, maxTokens: 272000, prices: { base: { inputPricePerMillion: 8, outputPricePerMillion: 40 } } },
          { minTokens: 272000, maxTokens: null, prices: { base: { inputPricePerMillion: 16, outputPricePerMillion: 60 } } },
        ]);
      });

      it("exposes the gpt-6-astra config keys minus reasoningMode", () => {
        const keys = Object.keys(schema.config.def);
        expect(keys).toEqual([
          "maxTokens",
          "stop",
          "frequencyPenalty",
          "presencePenalty",
          "seed",
          "toolChoice",
          "reasoningEffort",
          "verbosity",
          "responseFormat",
          "responseSchema",
          "webSearchTool",
          "webSearchAllowedDomains",
          "webSearchExternalAccess",
        ]);
        expect(keys).toEqual(Object.keys(schemas["gpt-6-astra"].config.def).filter((key) => key !== "reasoningMode"));
        for (const key of [...samplingKeys, "reasoningMode"]) expect(keys, `config key ${key}`).not.toContain(key);
      });

      it("drops reasoningMode when parsing a config, since the model rejects reasoning.mode", () => {
        const parsed = schema.config.schema.parse({ reasoningMode: "pro", reasoningEffort: "high" });
        expect(parsed).not.toHaveProperty("reasoningMode");
        expect(parsed).toMatchObject({ reasoningEffort: "high" });
      });

      it("effort choices are low..max with the family default 'medium'", () => {
        const def = effortDef(schema);
        expect(def.choices).toEqual(["low", "medium", "high", "xhigh", "max"]);
        expect(def.default).toBe("medium");
      });

      it("is default-deny on live web access like the rest of GPT-6", () => {
        const def = schema.config.def as Record<string, { default?: unknown }>;
        expect(def.webSearchTool.default).toBe(false);
        expect(def.webSearchExternalAccess.default).toBe(false);
      });
    });
  });

  // gpt-5, gpt-5-mini, gpt-5-nano, gpt-5-pro and the gpt-4o models are no longer registered (see
  // azureRetainedSchemas above); their specs are unchanged and still served through @adaline/azure.
  describe("spec corrections", () => {
    it.each(["gpt-5", "gpt-5-mini", "gpt-5-nano"])("%s: 272000 max input, 128000 max output", (literal) => {
      expect(azureRetainedSchemas[literal].maxInputTokens).toBe(272000);
      expect(azureRetainedSchemas[literal].maxOutputTokens).toBe(128000);
    });

    it("gpt-5-pro: 272000 max output tokens", () => {
      expect(azureRetainedSchemas["gpt-5-pro"].maxOutputTokens).toBe(272000);
      const maxTokensDef = azureRetainedSchemas["gpt-5-pro"].config.def.maxTokens;
      if (maxTokensDef.type !== "range") throw new Error("expected range config for maxTokens");
      expect(maxTokensDef.max).toBe(272000);
    });

    it.each(["gpt-4o", "gpt-4o-2024-08-06", "gpt-4o-mini", "gpt-4o-mini-2024-07-18"])("%s: 16384 max output tokens", (literal) => {
      expect(azureRetainedSchemas[literal].maxOutputTokens).toBe(16384);
      const maxTokensDef = azureRetainedSchemas[literal].config.def.maxTokens;
      if (maxTokensDef.type !== "range") throw new Error("expected range config for maxTokens");
      expect(maxTokensDef.max).toBe(16384);
    });

    it("gpt-5.3-codex: 272000 max input, 128000 max output", () => {
      expect(schemas["gpt-5.3-codex"].maxInputTokens).toBe(272000);
      expect(schemas["gpt-5.3-codex"].maxOutputTokens).toBe(128000);
    });

    it("gpt-5.3-codex is routed to the Responses API", async () => {
      const model = provider.chatModel({ modelName: "gpt-5.3-codex", apiKey: "test-api-key" });
      expect(await model.getCompleteChatUrl({})).toBe("https://api.openai.com/v1/responses");
    });
  });
});
