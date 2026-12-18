import { describe, expect, it } from "vitest";

import { MessageType } from "@adaline/types";

import { Bedrock } from "../../../src";

// Claude models from the 4.6 generation onward reject a conversation that ends with an assistant message:
//   400 invalid_request_error: "This model does not support assistant message prefill. The conversation must
//   end with a user message."
// The request is rejected locally for those models instead of being sent. Bedrock relays the model's own refusal as a
// ValidationException, so the same models are rejected here. Not probed against Bedrock directly.

// Reject prefill. The same models as on the Anthropic API, where this was confirmed on 2026-12-18; on Bedrock it is
// reproduced in aws-samples/generative-ai-use-cases#1705 (Opus 5, Sonnet 4.6) and anomalyco/opencode#29760 (Opus 4.6).
const WITHOUT_PREFILL = [
  "anthropic.claude-sonnet-4-6",
  "anthropic.claude-opus-4-6-v1",
  "anthropic.claude-opus-4-7",
  "anthropic.claude-opus-4-8",
  "anthropic.claude-fable-5",
  "anthropic.claude-sonnet-5",
  "anthropic.claude-opus-5",
  "anthropic.claude-fable-5-1",
  "anthropic.claude-fable-5-2",
  "anthropic.claude-opus-5-5",
  "anthropic.claude-sonnet-5-5",
  "anthropic.claude-haiku-5-5",
];
// Accept prefill on the Anthropic API (confirmed 2026-12-18); left passing through on Bedrock.
const WITH_PREFILL = ["anthropic.claude-haiku-4-5-20251001-v1:0", "anthropic.claude-opus-4-5-20251101-v1:0"];
// Not verified, so left passing through: retired on the Anthropic API on 2026-11-30, still listed by Bedrock.
const UNVERIFIED = ["anthropic.claude-sonnet-4-5-20250929-v1:0"];

const provider = new Bedrock();
const createModel = (modelName: string) =>
  provider.chatModel({ modelName, awsAccessKeyId: "test-access-key", awsSecretAccessKey: "test-secret-key" });

const user = (value: string): MessageType => ({ role: "user", content: [{ modality: "text", value }] });
const assistant = (value: string): MessageType => ({ role: "assistant", content: [{ modality: "text", value }] });
const assistantToolCall: MessageType = {
  role: "assistant",
  content: [{ modality: "tool-call", index: 0, id: "toolu_1", name: "get_weather", arguments: JSON.stringify({ city: "Paris" }) }],
};
const toolResult: MessageType = {
  role: "tool",
  content: [{ modality: "tool-response", index: 0, id: "toolu_1", name: "get_weather", data: "sunny" }],
};

const ENDS_WITH_USER = [user("Hi"), assistant("Hello"), user("How are you?")];
const ENDS_WITH_ASSISTANT = [user("Write a haiku."), assistant("Here is a haiku:")];
const ENDS_WITH_TOOL_RESULT = [user("What is the weather in Paris?"), assistantToolCall, toolResult];

const CONFIG = { maxTokens: 256 };
type Body = { stream?: boolean; messages: { role: string; content: unknown[] }[] };

describe("assistant prefill", () => {
  it("classifies every registered Claude model", () => {
    const registered = provider.chatModelLiterals().filter((literal) => literal.startsWith("anthropic."));

    expect([...registered].sort()).toEqual([...WITHOUT_PREFILL, ...WITH_PREFILL, ...UNVERIFIED].sort());
  });

  describe.each(WITHOUT_PREFILL)("%s does not support prefill", (modelName) => {
    const model = createModel(modelName);

    it("rejects a conversation that ends with an assistant message, for complete and stream", async () => {
      for (const build of [model.getCompleteChatData.bind(model), model.getStreamChatData.bind(model)]) {
        const error = await build(CONFIG, ENDS_WITH_ASSISTANT).then(
          () => undefined,
          (e: unknown) => e
        );

        // The error class comes from the built @adaline/anthropic package, so it is matched by name rather than identity.
        expect((error as Error).name).toBe("InvalidMessagesError");
        const cause = String((error as { cause?: unknown }).cause);
        expect(cause).toContain(`model : '${modelName}' does not support assistant message prefill`);
        expect(cause).toContain("the conversation must end with a user or tool-result message");
      }
    });

    it("accepts a conversation that ends with a tool result, which is sent with the user role", async () => {
      const complete = (await model.getCompleteChatData(CONFIG, ENDS_WITH_TOOL_RESULT)) as Body;
      const stream = (await model.getStreamChatData(CONFIG, ENDS_WITH_TOOL_RESULT)) as Body;

      for (const body of [complete, stream]) {
        expect(body.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
        expect(body.messages[2].content).toEqual([{ type: "tool_result", tool_use_id: "toolu_1", content: "sunny" }]);
      }
    });

    it("accepts a conversation that ends with a user message and keeps earlier assistant turns", async () => {
      const complete = (await model.getCompleteChatData(CONFIG, ENDS_WITH_USER)) as Body;
      const stream = (await model.getStreamChatData(CONFIG, ENDS_WITH_USER)) as Body;

      // Bedrock streams through a separate endpoint, so its request body carries no `stream` flag.
      expect(stream.stream).toBeUndefined();
      for (const body of [complete, stream]) {
        expect(body.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
        expect(body.messages[1].content).toEqual([{ type: "text", text: "Hello" }]);
      }
    });
  });

  describe.each([...WITH_PREFILL, ...UNVERIFIED])("%s passes prefill through", (modelName) => {
    const model = createModel(modelName);

    it("sends a conversation that ends with an assistant message unchanged, for complete and stream", async () => {
      const complete = (await model.getCompleteChatData(CONFIG, ENDS_WITH_ASSISTANT)) as Body;
      const stream = (await model.getStreamChatData(CONFIG, ENDS_WITH_ASSISTANT)) as Body;

      for (const body of [complete, stream]) {
        expect(body.messages).toEqual([
          { role: "user", content: [{ type: "text", text: "Write a haiku." }] },
          { role: "assistant", content: [{ type: "text", text: "Here is a haiku:" }] },
        ]);
      }
    });

    it("accepts conversations that end with a user message or a tool result", async () => {
      const endsWithUser = (await model.getCompleteChatData(CONFIG, ENDS_WITH_USER)) as Body;
      const endsWithToolResult = (await model.getCompleteChatData(CONFIG, ENDS_WITH_TOOL_RESULT)) as Body;

      expect(endsWithUser.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
      expect(endsWithToolResult.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    });
  });

  it("never rewrites the caller's messages", async () => {
    const messages = [user("Write a haiku."), assistant("Here is a haiku:")];
    const snapshot = JSON.parse(JSON.stringify(messages));

    await createModel(WITHOUT_PREFILL[0])
      .getCompleteChatData(CONFIG, messages)
      .catch(() => undefined);
    await createModel(WITH_PREFILL[0]).getCompleteChatData(CONFIG, messages);

    expect(messages).toEqual(snapshot);
  });
});
