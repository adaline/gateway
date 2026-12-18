import { describe, expect, it } from "vitest";

import { ChatModelV1 } from "@adaline/provider";
import {
  AssistantRoleLiteral,
  ConfigType,
  MessageType,
  SystemRoleLiteral,
  TextModalityLiteral,
  ToolType,
  UserRoleLiteral,
} from "@adaline/types";

import { OpenAI } from "../../../src";

// All HTTP is out of scope here: these tests only exercise the request/response transforms
// with mocked payloads. No network calls are made.

const provider = new OpenAI();
const API_KEY = "test-api-key";

function makeModel(modelName: string): ChatModelV1 {
  return provider.chatModel({ modelName, apiKey: API_KEY });
}

const messages: MessageType[] = [
  { role: SystemRoleLiteral, content: [{ modality: TextModalityLiteral, value: "You are terse." }] },
  { role: UserRoleLiteral, content: [{ modality: TextModalityLiteral, value: "Say hello." }] },
];

async function collect(model: ChatModelV1, chunk: string, buffer = "") {
  const results: { partialResponse: { partialMessages: unknown[]; usage?: unknown }; buffer: string }[] = [];
  for await (const item of model.transformStreamChatResponseChunk(chunk, buffer)) {
    results.push(item as { partialResponse: { partialMessages: unknown[]; usage?: unknown }; buffer: string });
  }
  return results;
}

const sse = (event: object) => `data: ${JSON.stringify(event)}\n\n`;

describe("GPT-6 (forceResponsesApi) — gpt-6.2-sol", () => {
  const model = makeModel("gpt-6.2-sol");

  it("routes complete and stream requests to /v1/responses even without web search or tools", async () => {
    expect(await model.getCompleteChatUrl({})).toBe("https://api.openai.com/v1/responses");
    expect(await model.getStreamChatUrl({})).toBe("https://api.openai.com/v1/responses");
  });

  it("transforms a Chat-Completions-shaped request into a Responses payload with reasoning.effort", async () => {
    const {
      modelName,
      config,
      messages: parsedMessages,
    } = model.transformModelRequest({
      model: "gpt-6.2-sol",
      messages: [
        { role: "system", content: "You are terse." },
        { role: "user", content: "Say hello." },
      ],
      reasoning_effort: "max",
      max_completion_tokens: 2048,
    });
    expect(modelName).toBe("gpt-6.2-sol");
    expect(config.reasoningEffort).toBe("max");

    const body = await model.getCompleteChatData(config, parsedMessages);
    expect(body.model).toBe("gpt-6.2-sol");
    expect(body.reasoning).toEqual({ effort: "max" });
    expect(body.max_output_tokens).toBe(2048);
    expect(body.instructions).toBe("You are terse.");
    expect(body.input).toEqual([{ type: "message", role: "user", content: [{ type: "input_text", text: "Say hello." }] }]);
    expect(body.messages).toBeUndefined();
    expect(body.reasoning_effort).toBeUndefined();
    expect(body.max_completion_tokens).toBeUndefined();
  });

  it("nests reasoning mode next to effort and defaults max_output_tokens to the model max", async () => {
    const body = await model.getCompleteChatData({ reasoningEffort: "high", reasoningMode: "pro", maxTokens: 0 } as ConfigType, messages);
    expect(body.reasoning).toEqual({ effort: "high", mode: "pro" });
    expect(body.max_output_tokens).toBe(128000);
  });

  it("marks the streaming payload with stream: true", async () => {
    const body = await model.getStreamChatData({ reasoningEffort: "low" } as ConfigType, messages);
    expect(body.stream).toBe(true);
    expect(body.reasoning).toEqual({ effort: "low" });
  });

  it("rejects effort 'none' (not in the low..max enum)", async () => {
    await expect(model.getCompleteChatData({ reasoningEffort: "none" } as ConfigType, messages)).rejects.toThrow();
  });

  it("parses a mocked Responses API completion into text and usage", () => {
    const response = {
      id: "resp_gpt62",
      object: "response",
      created_at: 1763600000,
      model: "gpt-6.2-sol",
      status: "completed",
      output: [
        { id: "rs_1", type: "reasoning", summary: [] },
        {
          id: "msg_1",
          type: "message",
          role: "assistant",
          status: "completed",
          content: [{ type: "output_text", text: "Hello.", annotations: [] }],
        },
      ],
      usage: { input_tokens: 21, output_tokens: 9, total_tokens: 30 },
      error: null,
    };
    const result = model.transformCompleteChatResponse(response);
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0].role).toBe(AssistantRoleLiteral);
    expect(result.messages[0].content).toEqual([{ modality: TextModalityLiteral, value: "Hello." }]);
    expect(result.usage).toEqual({ promptTokens: 21, completionTokens: 9, totalTokens: 30 });
  });

  it("parses mocked Responses SSE events into partial text and final usage", async () => {
    const chunk =
      sse({
        type: "response.created",
        sequence_number: 0,
        response: { id: "resp_1", object: "response", status: "in_progress", output: [] },
      }) +
      sse({ type: "response.output_text.delta", sequence_number: 1, item_id: "msg_1", output_index: 0, content_index: 0, delta: "Hel" }) +
      sse({ type: "response.output_text.delta", sequence_number: 2, item_id: "msg_1", output_index: 0, content_index: 0, delta: "lo." }) +
      sse({
        type: "response.completed",
        sequence_number: 3,
        response: {
          id: "resp_1",
          object: "response",
          status: "completed",
          output: [],
          usage: { input_tokens: 21, output_tokens: 9, total_tokens: 30 },
        },
      });

    const results = await collect(model, chunk);
    const partials = results.flatMap((r) => r.partialResponse.partialMessages) as {
      role: string;
      partialContent: { modality: string; value: string };
    }[];
    const text = partials.filter((p) => p.partialContent.modality === "partial-text").map((p) => p.partialContent.value);
    expect(text.join("")).toBe("Hello.");
    expect(partials.every((p) => p.role === AssistantRoleLiteral)).toBe(true);
    const usage = results.find((r) => r.partialResponse.usage !== undefined)?.partialResponse.usage;
    expect(usage).toEqual({ promptTokens: 21, completionTokens: 9, totalTokens: 30 });
  });
});

// gpt-6-astra, gpt-6.1-sol, gpt-6.2-astra and gpt-6.2-sol reject temperature, top_p and logprobs
// (verified against the live API on 2026-12-18), so none of them may put those on the wire.
describe("GPT-6 (forceResponsesApi) — always-reasoning models' sampling controls", () => {
  const alwaysReasoning = ["gpt-6-astra", "gpt-6.1-sol", "gpt-6.2-astra", "gpt-6.2-sol"];

  it.each(alwaysReasoning)("%s never emits temperature, top_p or logprobs on the Responses payload", async (literal) => {
    const model = makeModel(literal);
    const body = await model.getCompleteChatData(
      { temperature: 0.2, topP: 0.5, logProbs: true, topLogProbs: 3, reasoningEffort: "xhigh" } as ConfigType,
      messages
    );
    expect(body.temperature).toBeUndefined();
    expect(body.top_p).toBeUndefined();
    expect(body.logprobs).toBeUndefined();
    expect(body.top_logprobs).toBeUndefined();
    expect(body.reasoning).toEqual({ effort: "xhigh" });
  });

  it.each(alwaysReasoning)("%s never emits them on the streaming payload either", async (literal) => {
    const model = makeModel(literal);
    const body = await model.getStreamChatData(
      { temperature: 0.2, topP: 0.5, logProbs: true, topLogProbs: 3, reasoningEffort: "low" } as ConfigType,
      messages
    );
    expect(body.stream).toBe(true);
    expect(body.temperature).toBeUndefined();
    expect(body.top_p).toBeUndefined();
    expect(body.logprobs).toBeUndefined();
    expect(body.top_logprobs).toBeUndefined();
  });

  it.each(alwaysReasoning)("%s still sends reasoning.mode next to the effort", async (literal) => {
    const model = makeModel(literal);
    const body = await model.getCompleteChatData({ reasoningEffort: "high", reasoningMode: "pro" } as ConfigType, messages);
    expect(body.reasoning).toEqual({ effort: "high", mode: "pro" });
  });

  it.each(alwaysReasoning)("%s rejects effort 'none'", async (literal) => {
    await expect(makeModel(literal).getCompleteChatData({ reasoningEffort: "none" } as ConfigType, messages)).rejects.toThrow();
  });
});

// gpt-6.3-astra (released 2026-12-11): function tools only work through the Responses API, and the model rejects
// reasoning.mode, temperature, top_p and logprobs. Verified against the live API on 2026-12-18.
describe("GPT-6 (forceResponsesApi) — gpt-6.3-astra", () => {
  const model = makeModel("gpt-6.3-astra");
  const weatherTool: ToolType = {
    type: "function",
    definition: {
      schema: {
        name: "get_weather",
        description: "Get the weather for a city",
        parameters: { type: "object", properties: { city: { type: "string" } }, required: ["city"] },
      },
    },
  };

  it("routes complete and stream requests to /v1/responses with no config at all", async () => {
    expect(await model.getCompleteChatUrl({})).toBe("https://api.openai.com/v1/responses");
    expect(await model.getStreamChatUrl({})).toBe("https://api.openai.com/v1/responses");
  });

  it.each([
    { reasoningEffort: "low" },
    { reasoningEffort: "max" },
    { webSearchTool: true },
    { webSearchTool: false },
    { toolChoice: "auto" },
    { reasoningMode: "pro" },
  ])("stays on /v1/responses with config %o", async (config) => {
    expect(await model.getCompleteChatUrl(config as ConfigType, messages, [weatherTool])).toBe("https://api.openai.com/v1/responses");
    expect(await model.getStreamChatUrl(config as ConfigType, messages, [weatherTool])).toBe("https://api.openai.com/v1/responses");
  });

  it("sends function tools in the Responses shape with reasoning.effort", async () => {
    const body = await model.getCompleteChatData({ reasoningEffort: "high", toolChoice: "auto" } as ConfigType, messages, [weatherTool]);
    expect(body.model).toBe("gpt-6.3-astra");
    expect(body.reasoning).toEqual({ effort: "high" });
    expect(body.tools).toEqual([
      {
        type: "function",
        name: "get_weather",
        description: "Get the weather for a city",
        parameters: { type: "object", properties: { city: { type: "string" } }, required: ["city"] },
      },
    ]);
    expect(body.tool_choice).toBe("auto");
    expect(body.input).toBeDefined();
    expect(body.messages).toBeUndefined();
    expect(body.reasoning_effort).toBeUndefined();
  });

  it("transforms a Chat-Completions-shaped request into a Responses payload", async () => {
    const {
      modelName,
      config,
      messages: parsedMessages,
    } = model.transformModelRequest({
      model: "gpt-6.3-astra",
      messages: [
        { role: "system", content: "You are terse." },
        { role: "user", content: "Say hello." },
      ],
      reasoning_effort: "max",
      max_completion_tokens: 2048,
    });
    expect(modelName).toBe("gpt-6.3-astra");
    expect(config.reasoningEffort).toBe("max");

    const body = await model.getCompleteChatData(config, parsedMessages);
    expect(body.reasoning).toEqual({ effort: "max" });
    expect(body.max_output_tokens).toBe(2048);
    expect(body.instructions).toBe("You are terse.");
    expect(body.input).toEqual([{ type: "message", role: "user", content: [{ type: "input_text", text: "Say hello." }] }]);
  });

  it("defaults max_output_tokens to the 128000 model max", async () => {
    const body = await model.getCompleteChatData({ reasoningEffort: "low", maxTokens: 0 } as ConfigType, messages);
    expect(body.max_output_tokens).toBe(128000);
  });

  it("never sends reasoning.mode, on complete or stream payloads", async () => {
    const config = { reasoningEffort: "high", reasoningMode: "pro" } as ConfigType;
    const complete = await model.getCompleteChatData(config, messages);
    const stream = await model.getStreamChatData(config, messages);
    expect(complete.reasoning).toEqual({ effort: "high" });
    expect(stream.reasoning).toEqual({ effort: "high" });
    expect(stream.stream).toBe(true);
    expect(JSON.stringify(complete)).not.toMatch(/"mode"/);
    expect(JSON.stringify(stream)).not.toMatch(/"mode"/);
  });

  it("sends no reasoning.mode when only reasoningMode is configured", async () => {
    const body = await model.getCompleteChatData({ reasoningMode: "pro" } as ConfigType, messages);
    expect(body.reasoning).toBeUndefined();
    expect(JSON.stringify(body)).not.toMatch(/"mode"/);
  });

  it("never emits temperature, top_p or logprobs", async () => {
    const config = { temperature: 0.2, topP: 0.5, logProbs: true, topLogProbs: 3, reasoningEffort: "xhigh" } as ConfigType;
    for (const body of [await model.getCompleteChatData(config, messages), await model.getStreamChatData(config, messages)]) {
      expect(body.temperature).toBeUndefined();
      expect(body.top_p).toBeUndefined();
      expect(body.logprobs).toBeUndefined();
      expect(body.top_logprobs).toBeUndefined();
      expect(body.reasoning).toEqual({ effort: "xhigh" });
    }
  });

  it.each(["low", "medium", "high", "xhigh", "max"])("accepts effort '%s'", async (effort) => {
    const body = await model.getCompleteChatData({ reasoningEffort: effort } as ConfigType, messages);
    expect(body.reasoning).toEqual({ effort });
  });

  it.each(["none", "minimal"])("rejects effort '%s'", async (effort) => {
    await expect(model.getCompleteChatData({ reasoningEffort: effort } as ConfigType, messages)).rejects.toThrow();
    await expect(model.getStreamChatData({ reasoningEffort: effort } as ConfigType, messages)).rejects.toThrow();
  });

  it("parses a mocked Responses API completion with a function call", () => {
    const parisArguments = JSON.stringify({ city: "Paris" });
    const result = model.transformCompleteChatResponse({
      id: "resp_gpt63",
      object: "response",
      created_at: 1765400000,
      model: "gpt-6.3-astra",
      status: "completed",
      output: [
        { id: "rs_1", type: "reasoning", summary: [] },
        { id: "fc_1", type: "function_call", call_id: "call_1", name: "get_weather", arguments: parisArguments, status: "completed" },
      ],
      usage: { input_tokens: 30, output_tokens: 12, total_tokens: 42 },
      error: null,
    });
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0].role).toBe(AssistantRoleLiteral);
    expect(result.messages[0].content).toEqual([
      expect.objectContaining({ modality: "tool-call", id: "call_1", name: "get_weather", arguments: parisArguments }),
    ]);
    expect(result.usage).toEqual({ promptTokens: 30, completionTokens: 12, totalTokens: 42 });
  });
});

describe("GPT-6 none..max models are also forced onto Responses", () => {
  it.each(["gpt-6-luna", "gpt-6-sol", "gpt-6.1-terra"])("%s routes to /v1/responses and accepts effort 'none'", async (literal) => {
    const model = makeModel(literal);
    expect(await model.getCompleteChatUrl({})).toBe("https://api.openai.com/v1/responses");
    const body = await model.getCompleteChatData({ reasoningEffort: "none" } as ConfigType, messages);
    expect(body.reasoning).toEqual({ effort: "none" });
  });
});

describe("Chat Completions path — gpt-5.4-mini", () => {
  const model = makeModel("gpt-5.4-mini");

  it("routes to /v1/chat/completions", async () => {
    expect(await model.getCompleteChatUrl({})).toBe("https://api.openai.com/v1/chat/completions");
    expect(await model.getStreamChatUrl({})).toBe("https://api.openai.com/v1/chat/completions");
  });

  it("transforms a request into a Chat Completions payload with top-level reasoning_effort", async () => {
    const { config, messages: parsedMessages } = model.transformModelRequest({
      model: "gpt-5.4-mini",
      messages: [{ role: "user", content: "Say hello." }],
      reasoning_effort: "xhigh",
      max_completion_tokens: 512,
    });
    const body = await model.getCompleteChatData(config, parsedMessages);
    expect(body.model).toBe("gpt-5.4-mini");
    expect(body.reasoning_effort).toBe("xhigh");
    expect(body.max_completion_tokens).toBe(512);
    expect(body.messages).toEqual([{ role: "user", content: [{ type: "text", text: "Say hello." }] }]);
    expect(body.reasoning).toBeUndefined();
    expect(body.input).toBeUndefined();
  });

  it("parses a mocked Chat Completions response into text and usage", () => {
    const response = {
      id: "chatcmpl-1",
      object: "chat.completion",
      created: 1763600000,
      model: "gpt-5.4-mini",
      system_fingerprint: "fp_test",
      choices: [{ index: 0, message: { role: "assistant", content: "Hello." }, logprobs: null, finish_reason: "stop" }],
      usage: { prompt_tokens: 12, completion_tokens: 3, total_tokens: 15 },
    };
    const result = model.transformCompleteChatResponse(response);
    expect(result.messages).toEqual([{ role: AssistantRoleLiteral, content: [{ modality: TextModalityLiteral, value: "Hello." }] }]);
    expect(result.usage).toEqual({ promptTokens: 12, completionTokens: 3, totalTokens: 15 });
  });

  it("parses mocked Chat Completions SSE chunks into partial text and usage", async () => {
    const chunk =
      sse({
        id: "chatcmpl-1",
        object: "chat.completion.chunk",
        created: 1763600000,
        model: "gpt-5.4-mini",
        choices: [{ index: 0, delta: { role: "assistant", content: "Hello." }, logprobs: null, finish_reason: null }],
      }) +
      sse({
        id: "chatcmpl-1",
        object: "chat.completion.chunk",
        created: 1763600000,
        model: "gpt-5.4-mini",
        choices: [{ index: 0, delta: {}, logprobs: null, finish_reason: "stop" }],
        usage: { prompt_tokens: 12, completion_tokens: 3, total_tokens: 15 },
      });
    const results = await collect(model, chunk);
    const partials = results.flatMap((r) => r.partialResponse.partialMessages) as { partialContent: { modality: string; value: string } }[];
    expect(partials.map((p) => p.partialContent.value).join("")).toBe("Hello.");
    const usage = results.find((r) => r.partialResponse.usage !== undefined)?.partialResponse.usage;
    expect(usage).toEqual({ promptTokens: 12, completionTokens: 3, totalTokens: 15 });
    for (const r of results) expect(r.buffer.startsWith("__RESP_STATE__")).toBe(false);
  });
});
