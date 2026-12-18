import { describe, expect, it } from "vitest";

import { ChatModelSchemaType } from "@adaline/provider";
import { ChatModelPrice } from "@adaline/types";

import * as OpenAIExports from "../../../src";
import { OpenAI, OpenAIChatModelConfigs } from "../../../src";
import pricingData from "../../../src/models/pricing.json";

// Unregistered in the 2026-12-18 sync: gpt-5, gpt-5-mini, gpt-5-nano and gpt-5-pro were shut down by OpenAI on
// 2026-12-11; gpt-4o, gpt-4o-2024-08-06, gpt-4o-mini, gpt-4o-mini-2024-07-18, gpt-4.1 and gpt-4.1-mini shut down on
// 2027-01-14. Azure still serves all ten, so their schemas, classes and pricing stay exported for @adaline/azure.
const UNREGISTERED_2026_12_18: [literal: string, exportPrefix: string][] = [
  ["gpt-5", "GPT_5"],
  ["gpt-5-mini", "GPT_5_Mini"],
  ["gpt-5-nano", "GPT_5_Nano"],
  ["gpt-5-pro", "GPT_5_Pro"],
  ["gpt-4o", "GPT_4o"],
  ["gpt-4o-2024-08-06", "GPT_4o_2024_08_06"],
  ["gpt-4o-mini", "GPT_4o_Mini"],
  ["gpt-4o-mini-2024-07-18", "GPT_4o_Mini_2024_07_18"],
  ["gpt-4.1", "GPT_4_1"],
  ["gpt-4.1-mini", "GPT_4_1_Mini"],
];

// Schemas retired on the OpenAI API (unregistered) but still exported because @adaline/azure
// wraps them. Their pricing keys are intentionally retained.
const AZURE_RETAINED_LITERALS = [
  "gpt-5.2-codex",
  "gpt-4.1-nano",
  "gpt-4o-2024-05-13",
  ...UNREGISTERED_2026_12_18.map(([literal]) => literal),
];

// Deleted outright in the 2026-12-18 sync (model file, pricing entry, exports and registration): o3, o3-2025-04-16
// and o3-pro were shut down by OpenAI on 2026-12-11 and Azure has no wrappers for them; chatgpt-5.2 is no longer
// returned by the OpenAI models API.
const DELETED_2026_12_18: [literal: string, exportPrefix: string][] = [
  ["o3", "O3"],
  ["o3-2025-04-16", "O3_2025_04_16"],
  ["o3-pro", "O3Pro"],
  ["chatgpt-5.2", "ChatGPT_5_2"],
];

const REMOVED_LITERALS = [
  "gpt-3.5-turbo",
  "gpt-3.5-turbo-0125",
  "gpt-3.5-turbo-1106",
  "gpt-4",
  "gpt-4-0613",
  "gpt-4-1106-preview",
  "gpt-4-turbo",
  "gpt-4-turbo-2024-04-09",
  "gpt-4.1-nano",
  "gpt-4o-2024-05-13",
  "o1",
  "o1-2024-12-17",
  "o3-mini",
  "o3-mini-2025-01-31",
  "o4-mini",
  "o4-mini-2025-04-16",
  "gpt-5.2-chat-latest",
  ...DELETED_2026_12_18.map(([literal]) => literal),
  ...UNREGISTERED_2026_12_18.map(([literal]) => literal),
];

const ADDED_LITERALS = [
  "gpt-6-astra",
  "gpt-6-sol",
  "gpt-6-luna",
  "gpt-6.1-sol",
  "gpt-6.1-terra",
  "gpt-6.2-astra",
  "gpt-6.2-sol",
  "gpt-6.3-astra",
];

// The full catalog the openai provider registers after the 2026-12-18 sync.
const REGISTERED_LITERALS = [
  "gpt-5-search-api",
  "gpt-5.1",
  "gpt-5.2",
  "gpt-5.2-pro",
  "gpt-5.3-codex",
  "gpt-5.4",
  "gpt-5.4-mini",
  "gpt-5.4-nano",
  "gpt-5.4-pro",
  "gpt-5.5",
  "gpt-5.5-pro",
  "gpt-5.6-luna",
  "gpt-5.6-sol",
  "gpt-5.6-terra",
  "gpt-6-astra",
  "gpt-6-luna",
  "gpt-6-sol",
  "gpt-6.1-sol",
  "gpt-6.1-terra",
  "gpt-6.2-astra",
  "gpt-6.2-sol",
  "gpt-6.3-astra",
];

describe("OpenAI catalog parity", () => {
  const provider = new OpenAI();
  const schemas = provider.chatModelSchemas();
  const registered = provider.chatModelLiterals();
  const pricing = pricingData as Record<string, unknown>;
  const pricingKeys = Object.keys(pricing);
  const exported = OpenAIExports as Record<string, unknown>;

  it("factory literals match chatModelSchemas() keys and schema names", () => {
    expect([...registered].sort()).toEqual(Object.keys(schemas).sort());
    for (const literal of registered) {
      expect(schemas[literal].name, `schema name for ${literal}`).toBe(literal);
    }
  });

  it("registers exactly the 2026-12-18 catalog", () => {
    expect([...registered].sort()).toEqual([...REGISTERED_LITERALS].sort());
  });

  it("every registered literal has a pricing entry", () => {
    const missing = registered.filter((literal) => !(literal in pricing));
    expect(missing).toEqual([]);
  });

  it("every pricing key is registered or an explicitly allowlisted Azure-retained schema", () => {
    const orphaned = pricingKeys.filter((key) => !registered.includes(key) && !AZURE_RETAINED_LITERALS.includes(key));
    expect(orphaned).toEqual([]);
  });

  it("Azure-retained schemas are priced but not registered", () => {
    for (const literal of AZURE_RETAINED_LITERALS) {
      expect(pricingKeys, `pricing key for ${literal}`).toContain(literal);
      expect(registered, `registered literal ${literal}`).not.toContain(literal);
    }
  });

  it.each(pricingKeys)("pricing entry '%s' validates against ChatModelPrice and names itself", (key) => {
    const parsed = ChatModelPrice.safeParse(pricing[key]);
    expect(parsed.success, parsed.success ? "" : parsed.error.message).toBe(true);
    if (parsed.success) expect(parsed.data.modelName).toBe(key);
  });

  it("every registered schema carries the price from pricing.json", () => {
    for (const literal of registered) {
      expect(schemas[literal].price, `price for ${literal}`).toEqual(ChatModelPrice.parse(pricing[literal]));
    }
  });

  it("removed literals are absent from chatModelSchemas()", () => {
    for (const literal of REMOVED_LITERALS) {
      expect(schemas[literal], `${literal} should not be registered`).toBeUndefined();
    }
  });

  it("removed literals other than the Azure-retained ones have no pricing entry", () => {
    for (const literal of REMOVED_LITERALS.filter((l) => !AZURE_RETAINED_LITERALS.includes(l))) {
      expect(pricing[literal], `${literal} pricing should be deleted`).toBeUndefined();
    }
  });

  it("removed literals cannot be instantiated", () => {
    for (const literal of REMOVED_LITERALS) {
      expect(() => provider.chatModel({ modelName: literal, apiKey: "test-api-key" })).toThrow();
    }
  });

  it("new GPT-6 literals are registered", () => {
    for (const literal of ADDED_LITERALS) {
      expect(registered).toContain(literal);
    }
  });

  describe("models deleted on 2026-12-18", () => {
    it.each(DELETED_2026_12_18)("%s is not registered, not priced and not exported", (literal, exportPrefix) => {
      expect(registered).not.toContain(literal);
      expect(schemas[literal]).toBeUndefined();
      expect(pricing[literal]).toBeUndefined();
      expect(() => provider.chatModel({ modelName: literal, apiKey: "test-api-key" })).toThrow(`OpenAI chat model: ${literal} not found`);
      for (const suffix of ["", "Literal", "Options", "Schema"]) {
        expect(exported[`${exportPrefix}${suffix}`], `export ${exportPrefix}${suffix}`).toBeUndefined();
      }
    });

    it("the config builders only those models used are gone", () => {
      const builders = OpenAIChatModelConfigs as Record<string, unknown>;
      expect(builders.oSeries).toBeUndefined();
      expect(builders.oSeriesWithWebSearch).toBeUndefined();
      expect(exported.ChatModelOSeriesConfigDef).toBeUndefined();
      expect(exported.ChatModelOSeriesConfigSchema).toBeUndefined();
      expect(exported.ChatModelOSeriesWithWebSearchConfigDef).toBeUndefined();
      expect(exported.ChatModelOSeriesWithWebSearchConfigSchema).toBeUndefined();
    });
  });

  describe("models unregistered on 2026-12-18 but retained for @adaline/azure", () => {
    it.each(UNREGISTERED_2026_12_18)("%s is not registered and cannot be created through the provider", (literal) => {
      expect(registered).not.toContain(literal);
      expect(schemas[literal]).toBeUndefined();
      expect(() => provider.chatModel({ modelName: literal, apiKey: "test-api-key" })).toThrow(`OpenAI chat model: ${literal} not found`);
    });

    it.each(UNREGISTERED_2026_12_18)("%s still exports its literal, options, schema and class", (literal, exportPrefix) => {
      expect(exported[`${exportPrefix}Literal`]).toBe(literal);
      expect(exported[`${exportPrefix}Options`]).toBeDefined();
      expect(exported[exportPrefix]).toBeTypeOf("function");
      const schema = exported[`${exportPrefix}Schema`] as ChatModelSchemaType;
      expect(schema.name).toBe(literal);
    });

    it.each(UNREGISTERED_2026_12_18)("%s is still priced, and its schema carries that price", (literal, exportPrefix) => {
      expect(pricingKeys).toContain(literal);
      const schema = exported[`${exportPrefix}Schema`] as ChatModelSchemaType;
      expect(schema.price).toEqual(ChatModelPrice.parse(pricing[literal]));
    });
  });
});
