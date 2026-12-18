---
"@adaline/openai": minor
"@adaline/azure": minor
---

Parity sync 2026-12-18 for OpenAI and Azure, verified against the live OpenAI API. Added gpt-6.3-astra (Responses API only for tools; effort low to max; no reasoning mode, temperature or top_p). Removed o3, o3-2025-04-16 and o3-pro (shut down 2026-12-11) and chatgpt-5.2 (no longer served). Unregistered from the OpenAI provider, with schemas kept for Azure: gpt-5, gpt-5-mini, gpt-5-nano and gpt-5-pro (shut down 2026-12-11), and gpt-4o, gpt-4o-2024-08-06, gpt-4o-mini, gpt-4o-mini-2024-07-18, gpt-4.1 and gpt-4.1-mini (shut down 2027-01-14). gpt-6.1-sol, gpt-6.2-astra and gpt-6.2-sol no longer offer temperature, topP, logProbs or topLogProbs, which the API rejects for them; the gpt6LowToMaxWithWebSearch and o-series config builders are removed. Azure gains wrappers for gpt-6.2-astra and gpt-6.2-sol.
