---
"@adaline/openai": patch
---

Fix image inputs on the OpenAI Responses API. Image parts were sent in the Chat Completions shape (`image_url: { url, detail }`), which the Responses API rejects with a 400, so every request with an image failed on Responses-only models (the GPT-6 family, the pro models, gpt-5.3-codex) and on any model when web search or reasoning mode was on. They are now sent as `{ type: "input_image", image_url: "<url or data URL>", detail }`. A base64 image passed without a `data:` prefix is now turned into a data URL on both the Responses and Chat Completions paths, and the gateway's `medium` detail is sent as `auto` on the Responses API, which has no `medium`. `OpenAIResponsesRequestInputImageContent` now describes the real wire shape and still reads the old object shape from previously logged requests.
