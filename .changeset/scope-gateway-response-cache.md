---
"@adaline/gateway": patch
---

Scope `completeChat` and `getEmbeddings` cache keys to the full effective provider request, including provider URL, body, headers, and `options.customHeaders`, with canonical key ordering and case-insensitive header merging. Cache hits now return isolated clones with each call's own `metadataForCallbacks`, and `provider.request` omits request headers as well as URL credentials, query parameters, and fragments.
