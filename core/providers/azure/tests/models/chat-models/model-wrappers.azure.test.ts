import { describe, expect, it } from "vitest";

import {
  OpenAI,
  GPT_4_1_MiniSchema as OpenAI_GPT_4_1_MiniSchema,
  GPT_4_1Schema as OpenAI_GPT_4_1Schema,
  GPT_4o_2024_08_06Schema as OpenAI_GPT_4o_2024_08_06Schema,
  GPT_4o_Mini_2024_07_18Schema as OpenAI_GPT_4o_Mini_2024_07_18Schema,
  GPT_4o_MiniSchema as OpenAI_GPT_4o_MiniSchema,
  GPT_4oSchema as OpenAI_GPT_4oSchema,
  GPT_5_MiniSchema as OpenAI_GPT_5_MiniSchema,
  GPT_5_NanoSchema as OpenAI_GPT_5_NanoSchema,
  GPT_5_ProSchema as OpenAI_GPT_5_ProSchema,
  GPT_5Schema as OpenAI_GPT_5Schema,
  GPT_6_1_SolSchema as OpenAI_GPT_6_1_SolSchema,
  GPT_6_1_TerraSchema as OpenAI_GPT_6_1_TerraSchema,
  GPT_6_2_AstraSchema as OpenAI_GPT_6_2_AstraSchema,
  GPT_6_2_SolSchema as OpenAI_GPT_6_2_SolSchema,
  GPT_6_AstraSchema as OpenAI_GPT_6_AstraSchema,
  GPT_6_LunaSchema as OpenAI_GPT_6_LunaSchema,
  GPT_6_SolSchema as OpenAI_GPT_6_SolSchema,
} from "@adaline/openai";
import { ChatModelSchemaType } from "@adaline/provider";
import { MessageType } from "@adaline/types";

import * as AzureModels from "../../../src/models";

const options = { apiKey: "test-api-key", deploymentId: "my-deployment", resourceName: "test-resource" };

type WrapperCase = [
  literal: string,
  ctor: new (opts: typeof options) => AzureModels.BaseChatModelOpenAI,
  schema: ChatModelSchemaType,
  azureLiteral: string,
  openaiSchema: ChatModelSchemaType,
];

const gpt6Wrappers: WrapperCase[] = [
  ["gpt-6-astra", AzureModels.GPT_6_Astra, AzureModels.GPT_6_AstraSchema, AzureModels.GPT_6_AstraLiteral, OpenAI_GPT_6_AstraSchema],
  ["gpt-6-sol", AzureModels.GPT_6_Sol, AzureModels.GPT_6_SolSchema, AzureModels.GPT_6_SolLiteral, OpenAI_GPT_6_SolSchema],
  ["gpt-6-luna", AzureModels.GPT_6_Luna, AzureModels.GPT_6_LunaSchema, AzureModels.GPT_6_LunaLiteral, OpenAI_GPT_6_LunaSchema],
  ["gpt-6.1-sol", AzureModels.GPT_6_1_Sol, AzureModels.GPT_6_1_SolSchema, AzureModels.GPT_6_1_SolLiteral, OpenAI_GPT_6_1_SolSchema],
  [
    "gpt-6.1-terra",
    AzureModels.GPT_6_1_Terra,
    AzureModels.GPT_6_1_TerraSchema,
    AzureModels.GPT_6_1_TerraLiteral,
    OpenAI_GPT_6_1_TerraSchema,
  ],
  [
    "gpt-6.2-astra",
    AzureModels.GPT_6_2_Astra,
    AzureModels.GPT_6_2_AstraSchema,
    AzureModels.GPT_6_2_AstraLiteral,
    OpenAI_GPT_6_2_AstraSchema,
  ],
  ["gpt-6.2-sol", AzureModels.GPT_6_2_Sol, AzureModels.GPT_6_2_SolSchema, AzureModels.GPT_6_2_SolLiteral, OpenAI_GPT_6_2_SolSchema],
];

describe("Azure GPT-6 wrappers", () => {
  it.each(gpt6Wrappers)("%s constructs and exposes the @adaline/openai schema", (literal, Ctor, schema, azureLiteral, openaiSchema) => {
    expect(azureLiteral).toBe(literal);
    expect(schema).toBe(openaiSchema);
    expect(schema.name).toBe(literal);
    expect(schema.maxInputTokens).toBe(922000);
    expect(schema.maxOutputTokens).toBe(128000);

    const model = new Ctor(options);
    expect(model).toBeInstanceOf(AzureModels.BaseChatModelOpenAI);
    expect(model.modelSchema).toBe(openaiSchema);
    expect(model.deploymentId).toBe("my-deployment");
    expect(model.getDefaultBaseUrl()).toBe("https://test-resource.openai.azure.com/openai/deployments/my-deployment");
  });

  // Mirrors the existing gpt-5.4-pro / gpt-5-pro wrappers: no forceResponsesApi, so requests go to the
  // deployment's chat/completions URL (see PR "Known issues / follow-up" for the Azure transport gap).
  it.each(gpt6Wrappers)("%s routes to the deployment chat/completions URL like the other Azure wrappers", async (_literal, Ctor) => {
    const model = new Ctor(options);
    const expected = "https://test-resource.openai.azure.com/openai/deployments/my-deployment/chat/completions?api-version=2024-06-01";
    expect(await model.getCompleteChatUrl({})).toBe(expected);
    expect(await model.getStreamChatUrl({})).toBe(expected);
    const existing = new AzureModels.GPT_5_4_Pro(options);
    expect(await existing.getCompleteChatUrl({})).toBe(expected);
  });

  // The wrappers reuse the @adaline/openai request builders, so an image must reach Azure in the shape each API
  // accepts: a string `image_url` with a sibling `detail` on the Responses API, the nested object on Chat Completions.
  describe("image inputs", () => {
    const RAW_BASE64 = "iVBORw0KGgoAAAANS==";
    const messages: MessageType[] = [
      {
        role: "user",
        content: [
          { modality: "text", value: "What is in this image?" },
          { modality: "image", detail: "high", value: { type: "base64", base64: RAW_BASE64, mediaType: "png" } },
        ],
      },
    ];

    it.each([{ webSearchTool: true }, { reasoningMode: "standard" }])(
      "gpt-6-astra sends Responses API image parts when routed there by %o",
      async (config) => {
        const model = new AzureModels.GPT_6_Astra(options);

        expect(await model.getCompleteChatUrl(config)).toBe(
          "https://test-resource.openai.azure.com/openai/deployments/my-deployment/responses"
        );
        const complete = (await model.getCompleteChatData(config, messages)) as { input: { content: unknown[] }[] };
        const stream = (await model.getStreamChatData(config, messages)) as { stream: boolean; input: { content: unknown[] }[] };

        const expected = [
          { type: "input_text", text: "What is in this image?" },
          { type: "input_image", image_url: `data:image/png;base64,${RAW_BASE64}`, detail: "high" },
        ];
        expect(complete.input[0].content).toEqual(expected);
        expect(stream.stream).toBe(true);
        expect(stream.input[0].content).toEqual(expected);
      }
    );

    it("gpt-6-astra keeps the Chat Completions image shape on its default route, with a data URL", async () => {
      const model = new AzureModels.GPT_6_Astra(options);
      const body = (await model.getCompleteChatData({}, messages)) as { messages: { content: unknown[] }[] };

      expect(body.messages[0].content).toEqual([
        { type: "text", text: "What is in this image?" },
        { type: "image_url", image_url: { url: `data:image/png;base64,${RAW_BASE64}`, detail: "high" } },
      ]);
    });
  });

  it("does not wrap gpt-6.3-astra yet (Azure lists it but has no price meter)", () => {
    const exported = AzureModels as Record<string, unknown>;
    expect(exported.GPT_6_3_Astra).toBeUndefined();
    expect(exported.GPT_6_3_AstraSchema).toBeUndefined();
    expect(exported.GPT_6_3_AstraLiteral).toBeUndefined();
  });
});

describe("Azure removed wrappers", () => {
  const removedExports = [
    "O1",
    "O1_2024_12_17",
    "O3",
    "O3_2025_04_16",
    "O3Mini",
    "O3Mini2025_01_31",
    "O3Pro",
    "O4_Mini",
    "O4_Mini_2025_04_16",
    "GPT_4_Turbo_2024_04_09",
  ];

  it.each(removedExports)("%s is no longer exported (class, schema, literal)", (name) => {
    const exported = AzureModels as Record<string, unknown>;
    expect(exported[name]).toBeUndefined();
    expect(exported[`${name}Schema`]).toBeUndefined();
    expect(exported[`${name}Literal`]).toBeUndefined();
  });

  it("keeps the wrappers for schemas retired on OpenAI but still served by Azure", () => {
    expect(AzureModels.GPT_4_1_NanoSchema.name).toBe("gpt-4.1-nano");
    expect(AzureModels.GPT_4o_2024_05_13Schema.name).toBe("gpt-4o-2024-05-13");
    expect(AzureModels.GPT_5_2_CodexSchema.name).toBe("gpt-5.2-codex");
    expect(new AzureModels.GPT_4_1_Nano(options)).toBeInstanceOf(AzureModels.BaseChatModelOpenAI);
  });
});

// Unregistered from the @adaline/openai provider on 2026-12-18: OpenAI shut gpt-5, gpt-5-mini, gpt-5-nano and
// gpt-5-pro down on 2026-12-11 and shuts the gpt-4o / gpt-4.1 models down on 2027-01-14. Azure still serves all
// ten, so their wrappers must keep working on the schemas @adaline/openai still exports.
describe("Azure wrappers for models unregistered from @adaline/openai on 2026-12-18", () => {
  const retained: WrapperCase[] = [
    ["gpt-5", AzureModels.GPT_5, AzureModels.GPT_5Schema, AzureModels.GPT_5Literal, OpenAI_GPT_5Schema],
    ["gpt-5-mini", AzureModels.GPT_5_Mini, AzureModels.GPT_5_MiniSchema, AzureModels.GPT_5_MiniLiteral, OpenAI_GPT_5_MiniSchema],
    ["gpt-5-nano", AzureModels.GPT_5_Nano, AzureModels.GPT_5_NanoSchema, AzureModels.GPT_5_NanoLiteral, OpenAI_GPT_5_NanoSchema],
    ["gpt-5-pro", AzureModels.GPT_5_Pro, AzureModels.GPT_5_ProSchema, AzureModels.GPT_5_ProLiteral, OpenAI_GPT_5_ProSchema],
    ["gpt-4o", AzureModels.GPT_4o, AzureModels.GPT_4oSchema, AzureModels.GPT_4oLiteral, OpenAI_GPT_4oSchema],
    [
      "gpt-4o-2024-08-06",
      AzureModels.GPT_4o_2024_08_06,
      AzureModels.GPT_4o_2024_08_06Schema,
      AzureModels.GPT_4o_2024_08_06Literal,
      OpenAI_GPT_4o_2024_08_06Schema,
    ],
    ["gpt-4o-mini", AzureModels.GPT_4o_Mini, AzureModels.GPT_4o_MiniSchema, AzureModels.GPT_4o_MiniLiteral, OpenAI_GPT_4o_MiniSchema],
    [
      "gpt-4o-mini-2024-07-18",
      AzureModels.GPT_4o_Mini_2024_07_18,
      AzureModels.GPT_4o_Mini_2024_07_18Schema,
      AzureModels.GPT_4o_Mini_2024_07_18Literal,
      OpenAI_GPT_4o_Mini_2024_07_18Schema,
    ],
    ["gpt-4.1", AzureModels.GPT_4_1, AzureModels.GPT_4_1Schema, AzureModels.GPT_4_1Literal, OpenAI_GPT_4_1Schema],
    ["gpt-4.1-mini", AzureModels.GPT_4_1_Mini, AzureModels.GPT_4_1_MiniSchema, AzureModels.GPT_4_1_MiniLiteral, OpenAI_GPT_4_1_MiniSchema],
  ];
  const openaiRegistered = new OpenAI().chatModelLiterals();

  it.each(retained)("%s is not registered with the openai provider", (literal) => {
    expect(openaiRegistered).not.toContain(literal);
  });

  it.each(retained)(
    "%s still constructs on the retained, priced @adaline/openai schema",
    (literal, Ctor, schema, azureLiteral, openaiSchema) => {
      expect(azureLiteral).toBe(literal);
      expect(schema).toBe(openaiSchema);
      expect(schema.name).toBe(literal);
      expect(schema.price?.modelName).toBe(literal);

      const model = new Ctor(options);
      expect(model).toBeInstanceOf(AzureModels.BaseChatModelOpenAI);
      expect(model.modelSchema).toBe(openaiSchema);
      expect(model.getDefaultBaseUrl()).toBe("https://test-resource.openai.azure.com/openai/deployments/my-deployment");
    }
  );

  it.each(retained)("%s still builds a chat/completions request for its deployment", async (_literal, Ctor) => {
    const model = new Ctor(options);
    expect(await model.getCompleteChatUrl({})).toBe(
      "https://test-resource.openai.azure.com/openai/deployments/my-deployment/chat/completions?api-version=2024-06-01"
    );
    const body = (await model.getCompleteChatData({}, [{ role: "user", content: [{ modality: "text", value: "Say hello." }] }])) as {
      messages: unknown[];
    };
    expect(body.messages).toEqual([{ role: "user", content: [{ type: "text", text: "Say hello." }] }]);
  });
});
