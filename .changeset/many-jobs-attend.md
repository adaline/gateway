---
"@adaline/anthropic": patch
"@adaline/bedrock": patch
---

Reject assistant prefill locally for Claude models that do not support it. Models from the Claude 4.6 generation onward answer a conversation that ends with an assistant message with a 400 ("This model does not support assistant message prefill. The conversation must end with a user message."), which reached callers as a raw HTTP error. For those models (claude-sonnet-4-6, claude-opus-4-6, claude-opus-4-7, claude-opus-4-8, claude-fable-5, claude-sonnet-5, claude-opus-5, claude-fable-5-1, claude-fable-5-2, claude-opus-5-5, claude-sonnet-5-5, claude-haiku-5-5, and the same models on Bedrock) the request is now refused before it is sent, with an `InvalidMessagesError` that names the model and says the conversation must end with a user or tool-result message. Messages are never rewritten. Models that accept prefill (claude-haiku-4-5, claude-opus-4-5) and models that have not been verified behave exactly as before.
