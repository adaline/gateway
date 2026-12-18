import { describe, expect, it } from "vitest";

import { InvalidMessagesError } from "@adaline/provider";
import { MessageType } from "@adaline/types";

import { Anthropic } from "../../../src";

// Claude models from the 4.6 generation onward reject a conversation that ends with an assistant message:
//   400 invalid_request_error: "This model does not support assistant message prefill. The conversation must
//   end with a user message."
// The request is rejected locally for those models instead of being sent. Models that accept prefill, and models that have not been verified, behave exactly as before.

// Reject prefill. Confirmed against api.anthropic.com on 2026-12-18 and by Anthropic's "What's new in Claude 4.6".
const WITHOUT_PREFILL = [
  "claude-sonnet-4-6",
  "claude-opus-4-6",
  "claude-opus-4-7",
  "claude-opus-4-8",
  "claude-fable-5",
  "claude-sonnet-5",
  "claude-opus-5",
  "claude-fable-5-1",
  "claude-fable-5-2",
  "claude-opus-5-5",
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
];
// Accept prefill. Confirmed against api.anthropic.com on 2026-12-18.
const WITH_PREFILL = ["claude-haiku-4-5-20251001", "claude-opus-4-5-20251101"];
// Nothing unverified is registered: claude-sonnet-4-5-20250929 was retired on 2026-11-30 and has been removed.
const UNVERIFIED: string[] = [];

const provider = new Anthropic();
const createModel = (modelName: string) => provider.chatModel({ modelName, apiKey: "test-api-key" });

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
    const registered = provider.chatModelLiterals();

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

        expect(error).toBeInstanceOf(InvalidMessagesError);
        const cause = String((error as InvalidMessagesError).cause);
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

      expect(stream.stream).toBe(true);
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
