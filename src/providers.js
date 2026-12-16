// Server-side free LLM provider catalogue (verified 2026-12-16, free-llm.com directory + provider pages).
// Secrets live ONLY in Cloudflare (llm-proxy worker); user enters nothing.
// Keep in sync: src/providers.js == llm-proxy/providers.js
export const SERVER_PROVIDERS=[
 {
  "id": "groq",
  "label": "Groq",
  "url": "https://api.groq.com/openai/v1/chat/completions",
  "secret": "GROQ_KEY",
  "keyUrl": "https://console.groq.com/keys",
  "note": "Permanent free, no card, ~30 RPM/1000 RPD",
  "models": [
   "openai/gpt-oss-120b",
   "openai/gpt-oss-20b",
   "llama-3.3-70b-versatile",
   "llama-3.1-8b-instant",
   "qwen/qwen3-32b",
   "moonshotai/kimi-k2-instruct"
  ]
 },
 {
  "id": "openrouter",
  "label": "OpenRouter",
  "url": "https://openrouter.ai/api/v1/chat/completions",
  "secret": "OPENROUTER_KEY",
  "keyUrl": "https://openrouter.ai/keys",
  "note": "All :free models, 20 RPM/50 RPD no card",
  "models": [
   "openrouter/free",
   "meta/muse-ember-1.1:free",
   "nvidia/nemotron-3.5-lightning:free",
   "nvidia/nemotron-3-ultra-550b-a55b:free",
   "nvidia/nemotron-3.5-super-vl:free",
   "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
   "recursive/flint-v1.1:free",
   "~recursive/flint-latest:free",
   "z-ai/glm-5.3:free",
   "~z-ai/glm-latest:free",
   "liquid/lfm-3-1.7b:free",
   "google/gemma-4-26b-a4b-it:free",
   "google/gemma-4-31b-it:free",
   "scaledown/toolcall-fast:free",
   "scaledown/toolcall:free"
  ]
 },
 {
  "id": "gemini",
  "label": "Google Gemini",
  "url": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  "secret": "GEMINI_KEY",
  "keyUrl": "https://aistudio.google.com/apikey",
  "note": "Permanent free Flash/Flash-Lite, no card",
  "models": [
   "gemini-3.5-flash-lite",
   "gemini-3.5-flash",
   "gemini-2.5-flash-lite"
  ]
 },
 {
  "id": "cerebras",
  "label": "Cerebras",
  "url": "https://api.cerebras.ai/v1/chat/completions",
  "secret": "CEREBRAS_KEY",
  "keyUrl": "https://cloud.cerebras.ai",
  "note": "Free tokens/day; card may be required now",
  "models": [
   "gpt-oss-120b",
   "llama-3.3-70b",
   "qwen-3-32b",
   "llama3.1-8b"
  ]
 },
 {
  "id": "sambanova",
  "label": "SambaNova",
  "url": "https://api.sambanova.ai/v1/chat/completions",
  "secret": "SAMBANOVA_KEY",
  "keyUrl": "https://cloud.sambanova.ai",
  "note": "Free tier 20 RPM/20 RPD/200K TPD per model",
  "models": [
   "Meta-Llama-3.3-70B-Instruct",
   "DeepSeek-V3-0324",
   "Qwen3-32B",
   "gpt-oss-120b"
  ]
 },
 {
  "id": "mistral",
  "label": "Mistral",
  "url": "https://api.mistral.ai/v1/chat/completions",
  "secret": "MISTRAL_KEY",
  "keyUrl": "https://console.mistral.ai/api-keys",
  "note": "Free Experiment mode, phone verify",
  "models": [
   "mistral-small-latest",
   "mistral-medium-latest",
   "codestral-latest",
   "ministral-8b-latest"
  ]
 },
 {
  "id": "cohere",
  "label": "Cohere",
  "url": "https://api.cohere.com/compatibility/v1/chat/completions",
  "secret": "COHERE_KEY",
  "keyUrl": "https://dashboard.cohere.com/api-keys",
  "note": "Trial key 1000 calls/month, no card",
  "models": [
   "command-a-03-2025",
   "command-r-plus-08-2024",
   "command-r-08-2024"
  ]
 },
 {
  "id": "together",
  "label": "Together",
  "url": "https://api.together.xyz/v1/chat/completions",
  "secret": "TOGETHER_KEY",
  "keyUrl": "https://api.together.ai/settings/api-keys",
  "note": "Free models listed -Free",
  "models": [
   "meta-llama/Llama-3.3-70B-Instruct-Turbo-Free",
   "deepseek-ai/DeepSeek-R1-Distill-Llama-70B-free"
  ]
 },
 {
  "id": "deepinfra",
  "label": "DeepInfra",
  "url": "https://api.deepinfra.com/v1/openai/chat/completions",
  "secret": "DEEPINFRA_KEY",
  "keyUrl": "https://deepinfra.com/dash/api_keys",
  "note": "Signup credits",
  "models": [
   "meta-llama/Meta-Llama-3.1-70B-Instruct",
   "deepseek-ai/DeepSeek-V3",
   "Qwen/Qwen3-32B"
  ]
 },
 {
  "id": "huggingface",
  "label": "Hugging Face",
  "url": "https://router.huggingface.co/v1/chat/completions",
  "secret": "HF_KEY",
  "keyUrl": "https://huggingface.co/settings/tokens",
  "note": "Monthly inference credits",
  "models": [
   "meta-llama/Llama-3.3-70B-Instruct",
   "Qwen/Qwen3-32B",
   "deepseek-ai/DeepSeek-V3"
  ]
 },
 {
  "id": "github",
  "label": "GitHub Models",
  "url": "https://models.github.ai/inference/chat/completions",
  "secret": "GITHUB_MODELS_KEY",
  "keyUrl": "https://github.com/settings/tokens",
  "note": "Free with GitHub account (verify still live)",
  "models": [
   "openai/gpt-4o-mini",
   "meta/llama-3.3-70b-instruct",
   "deepseek/deepseek-r1"
  ]
 },
 {
  "id": "nvidia",
  "label": "NVIDIA NIM",
  "url": "https://integrate.api.nvidia.com/v1/chat/completions",
  "secret": "NVIDIA_KEY",
  "keyUrl": "https://build.nvidia.com",
  "note": "Free prototyping ~40 RPM, phone check",
  "models": [
   "meta/llama-3.3-70b-instruct",
   "deepseek-ai/deepseek-r1",
   "qwen/qwen3-235b-a22b"
  ]
 },
 {
  "id": "ai21",
  "label": "AI21",
  "url": "https://api.ai21.com/studio/v1/chat/completions",
  "secret": "AI21_KEY",
  "keyUrl": "https://studio.ai21.com/account/api-key",
  "note": "Trial credits",
  "models": [
   "jamba-large",
   "jamba-mini"
  ]
 },
 {
  "id": "hyperbolic",
  "label": "Hyperbolic",
  "url": "https://api.hyperbolic.xyz/v1/chat/completions",
  "secret": "HYPERBOLIC_KEY",
  "keyUrl": "https://app.hyperbolic.xyz/settings",
  "note": "$1 after phone verification",
  "models": [
   "meta-llama/Meta-Llama-3.1-405B-Instruct",
   "deepseek-ai/DeepSeek-V3",
   "Qwen/Qwen3-235B-A22B"
  ]
 },
 {
  "id": "cloudflare",
  "label": "Cloudflare Workers AI",
  "url": "https://api.cloudflare.com/client/v4/accounts/{ACCOUNT}/ai/v1/chat/completions",
  "secret": "CLOUDFLARE_KEY",
  "keyUrl": "https://dash.cloudflare.com/profile/api-tokens",
  "note": "10000 neurons/day; also set CLOUDFLARE_ACCOUNT_ID secret",
  "models": [
   "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
   "@cf/qwen/qwen3-30b-a3b-fp8",
   "@cf/openai/gpt-oss-120b"
  ]
 },
 {
  "id": "zai",
  "label": "Z.AI (GLM)",
  "url": "https://api.z.ai/api/paas/v4/chat/completions",
  "secret": "ZAI_KEY",
  "keyUrl": "https://z.ai",
  "note": "Free Flash tier ~1000 RPD",
  "models": [
   "glm-4.5-flash",
   "glm-4.7-flash",
   "glm-4.6v-flash"
  ]
 },
 {
  "id": "zhipu",
  "label": "Zhipu BigModel",
  "url": "https://open.bigmodel.cn/api/paas/v4/chat/completions",
  "secret": "ZHIPU_KEY",
  "keyUrl": "https://open.bigmodel.cn",
  "note": "Free Flash models, phone check",
  "models": [
   "glm-4.7-flash",
   "glm-4.5-flash",
   "glm-4-flash-250414",
   "glm-4.6v-flash"
  ]
 },
 {
  "id": "modelscope",
  "label": "ModelScope",
  "url": "https://api-inference.modelscope.cn/v1/chat/completions",
  "secret": "MODELSCOPE_KEY",
  "keyUrl": "https://modelscope.cn",
  "note": "Free, 2000 RPD total, phone check",
  "models": [
   "Qwen/Qwen3-32B",
   "deepseek-ai/DeepSeek-V3",
   "ZhipuAI/GLM-4.7-Flash"
  ]
 },
 {
  "id": "siliconflow",
  "label": "SiliconFlow",
  "url": "https://api.siliconflow.com/v1/chat/completions",
  "secret": "SILICONFLOW_KEY",
  "keyUrl": "https://cloud.siliconflow.com/account/ak",
  "note": "Free small models after verification; intl endpoint",
  "models": [
   "Qwen/Qwen3-8B",
   "tencent/Hunyuan-MT-7B",
   "XingChenAGI/Xing4.0-29B",
   "THUDM/GLM-Z1-9B-0414"
  ]
 },
 {
  "id": "novita",
  "label": "Novita AI",
  "url": "https://api.novita.ai/v3/openai/chat/completions",
  "secret": "NOVITA_KEY",
  "keyUrl": "https://novita.ai",
  "note": "Referral/signup credits, email signup",
  "models": [
   "meta-llama/llama-3.3-70b-instruct",
   "deepseek/deepseek-v3-0324",
   "qwen/qwen3-32b"
  ]
 },
 {
  "id": "fireworks",
  "label": "Fireworks AI",
  "url": "https://api.fireworks.ai/inference/v1/chat/completions",
  "secret": "FIREWORKS_KEY",
  "keyUrl": "https://fireworks.ai",
  "note": "Starter credit one-time",
  "models": [
   "accounts/fireworks/models/gpt-oss-120b",
   "accounts/fireworks/models/deepseek-v3p1",
   "accounts/fireworks/models/qwen3-32b"
  ]
 },
 {
  "id": "scaleway",
  "label": "Scaleway Generative APIs",
  "url": "https://api.scaleway.ai/v1/chat/completions",
  "secret": "SCALEWAY_KEY",
  "keyUrl": "https://console.scaleway.com",
  "note": "1M tokens one-time",
  "models": [
   "gpt-oss-120b",
   "deepseek-v4.1-flash",
   "qwen3-32b"
  ]
 },
 {
  "id": "qwen",
  "label": "Qwen (Alibaba DashScope)",
  "url": "https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions",
  "secret": "DASHSCOPE_KEY",
  "keyUrl": "https://bailian.console.alibabacloud.com",
  "note": "~1M tokens/model 90 days",
  "models": [
   "qwen3-flash",
   "qwen-plus",
   "qwen-turbo"
  ]
 },
 {
  "id": "vercel",
  "label": "Vercel AI Gateway",
  "url": "https://ai-gateway.vercel.sh/v1/chat/completions",
  "secret": "VERCEL_KEY",
  "keyUrl": "https://vercel.com",
  "note": "$5/month free",
  "models": [
   "openai/gpt-oss-120b",
   "meta/llama-3.3-70b",
   "zai/glm-4.7-flash"
  ]
 },
 {
  "id": "requesty",
  "label": "Requesty",
  "url": "https://router.requesty.ai/v1/chat/completions",
  "secret": "REQUESTY_KEY",
  "keyUrl": "https://requesty.ai",
  "note": "200 RPD free models, no card",
  "models": [
   "google/gemma-4-31b-it",
   "nvidia/nemotron-3.5-lightning",
   "nvidia/nemotron-3-nano-omni"
  ]
 },
 {
  "id": "freeinference",
  "label": "FreeInference",
  "url": "https://freeinference.org/v1/chat/completions",
  "secret": "FREEINFERENCE_KEY",
  "keyUrl": "https://freeinference.org",
  "note": "Generous quota, email signup",
  "models": [
   "deepseek-v4-flash",
   "qwen3.6-35b-a3b"
  ]
 },
 {
  "id": "grexlabs",
  "label": "GrexLabs",
  "url": "https://www.grexlabs.in/api/v1/chat/completions",
  "secret": "GREXLABS_KEY",
  "keyUrl": "https://www.grexlabs.in",
  "note": "Unlimited fair use claimed, no card",
  "models": [
   "auto",
   "deepseek-v4",
   "nvidia/nemotron-3-ultra-550b-a55b"
  ]
 },
 {
  "id": "aihorde",
  "label": "AI Horde",
  "url": "https://oai.aihorde.net/v1/chat/completions",
  "secret": "AIHORDE_KEY",
  "keyUrl": "https://aihorde.net",
  "note": "Volunteer queue, anonymous lowest priority",
  "models": [
   "koboldcpp/Llama-3.2-1B-Instruct",
   "qwen3-4b"
  ]
 },
 {
  "id": "nlpcloud",
  "label": "NLP Cloud",
  "url": "https://api.nlpcloud.io/v1/chat/completions",
  "secret": "NLPCLOUD_KEY",
  "keyUrl": "https://nlpcloud.com",
  "note": "Free plan $0, limited throughput",
  "models": [
   "gpt-oss-120b",
   "chatdolphin"
  ]
 },
 {
  "id": "plugsky",
  "label": "Plugsky",
  "url": "https://api.plugsky.com/v1/chat/completions",
  "secret": "PLUGSKY_KEY",
  "keyUrl": "https://plugsky.com",
  "note": "500 RPD free, no card",
  "models": [
   "plugsky-micro",
   "plugsky-lite"
  ]
 },
 {
  "id": "llmkiwi",
  "label": "LLM.kiwi",
  "url": "https://api.llm.kiwi/v1/chat/completions",
  "secret": "LLMKIWI_KEY",
  "keyUrl": "https://llm.kiwi",
  "note": "Baseline free limits, email signup",
  "models": [
   "minimax-m3",
   "nemotron-3-ultra",
   "auto"
  ]
 },
 {
  "id": "vaaya",
  "label": "Vaaya",
  "url": "https://vaaya.ai/api/llm/v1/chat/completions",
  "secret": "VAAYA_KEY",
  "keyUrl": "https://vaaya.ai",
  "note": "200K tokens/day free models",
  "models": [
   "gpt-oss-120b",
   "gemma-4-26b",
   "deepseek-v4-flash",
   "gpt-oss-20b"
  ]
 },
 {
  "id": "agnes",
  "label": "Agnes AI",
  "url": "https://apihub.agnes-ai.com/v1/chat/completions",
  "secret": "AGNES_KEY",
  "keyUrl": "https://agnes-ai.com",
  "note": "~30 RPM free",
  "models": [
   "agnes-3.0-flash",
   "agnes-2.5-flash"
  ]
 },
 {
  "id": "kado",
  "label": "Kado",
  "url": "https://api.kado.so/v1/chat/completions",
  "secret": "KADO_KEY",
  "keyUrl": "https://kado.so",
  "note": "1000 RPD free tier",
  "models": [
   "kado-standard",
   "kado-overflow"
  ]
 },
 {
  "id": "opentyphoon",
  "label": "OpenTyphoon",
  "url": "https://api.opentyphoon.ai/v1/chat/completions",
  "secret": "OPENTYPHOON_KEY",
  "keyUrl": "https://opentyphoon.ai",
  "note": "200 RPM, no daily cap published",
  "models": [
   "typhoon-2.5-30b-a3b-instruct"
  ]
 },
 {
  "id": "mixlayer",
  "label": "Mixlayer",
  "url": "https://models.mixlayer.ai/v1/chat/completions",
  "secret": "MIXLAYER_KEY",
  "keyUrl": "https://docs.mixlayer.com",
  "note": "Free Qwen3.5 4B",
  "models": [
   "qwen3.5-4b"
  ]
 },
 {
  "id": "routeway",
  "label": "Routeway",
  "url": "https://api.routeway.ai/v1/chat/completions",
  "secret": "ROUTEWAY_KEY",
  "keyUrl": "https://routeway.ai",
  "note": "200 RPD :free, 5 RPM",
  "models": [
   "minimax/minimax-m3.1-flash:free"
  ]
 },
 {
  "id": "iflytek",
  "label": "iFlytek Spark Lite",
  "url": "https://spark-api-open.xf-yun.com/v1/chat/completions",
  "secret": "IFLYTEK_KEY",
  "keyUrl": "https://www.xfyun.cn",
  "note": "Spark Lite free, phone check",
  "models": [
   "lite"
  ]
 },
 {
  "id": "sensenova",
  "label": "SenseNova",
  "url": "https://token.sensenova.cn/v1/chat/completions",
  "secret": "SENSENOVA_KEY",
  "keyUrl": "https://www.sensenova.cn",
  "note": "Free beta flash lite, phone check",
  "models": [
   "sensenova-6.8-flash-lite"
  ]
 },
 {
  "id": "hanzo",
  "label": "Hanzo AI",
  "url": "https://api.hanzo.ai/v1/chat/completions",
  "secret": "HANZO_KEY",
  "keyUrl": "https://hanzo.ai",
  "note": "50 RPD free, no card",
  "models": [
   "nemotron-3.5-lightning",
   "nemotron-3-ultra",
   "hanzo-zen"
  ]
 },
 {
  "id": "orcarouter",
  "label": "OrcaRouter",
  "url": "https://api.orcarouter.ai/v1/chat/completions",
  "secret": "ORCAROUTER_KEY",
  "keyUrl": "https://www.orcarouter.ai",
  "note": "50 RPD free, no card",
  "models": [
   "glm-5.3-flash-free",
   "deepseek-v4.1-flash-free",
   "deepseek-v4-flash-free"
  ]
 },
 {
  "id": "inferbase",
  "label": "Inferbase",
  "url": "https://api.inferbase.ai/v1/chat/completions",
  "secret": "INFERBASE_KEY",
  "keyUrl": "https://inferbase.ai",
  "note": "$0.50/day, 100 RPD, no card",
  "models": [
   "gpt-oss-120b",
   "gemma-4-31b-it",
   "deepseek-v4-flash",
   "qwen3.6-27b"
  ]
 },
 {
  "id": "runcrate",
  "label": "Runcrate",
  "url": "https://api.runcrate.ai/v1/chat/completions",
  "secret": "RUNCRATE_KEY",
  "keyUrl": "https://www.runcrate.ai",
  "note": "Free inference tier, no card",
  "models": [
   "gpt-oss-120b",
   "qwen3.8-flash"
  ]
 },
 {
  "id": "inola",
  "label": "Inola",
  "url": "https://api.inola.ai/v1/infer/chat/completions",
  "secret": "INOLA_KEY",
  "keyUrl": "https://inola.ai",
  "note": "Free decider mini, no card",
  "models": [
   "inola-decider-mini"
  ]
 },
 {
  "id": "meganova",
  "label": "MegaNova AI",
  "url": "https://api.meganova.ai/v1/chat/completions",
  "secret": "MEGANOVA_KEY",
  "keyUrl": "https://docs.meganova.ai",
  "note": "Tier1 50-500 free RPD",
  "models": [
   "mistral-small-3.2-24b",
   "manta-pro-1.0"
  ]
 },
 {
  "id": "llmtr",
  "label": "LLMTR",
  "url": "https://llmtr.com/v1/chat/completions",
  "secret": "LLMTR_KEY",
  "keyUrl": "https://llmtr.com",
  "note": "Per-model daily allowance",
  "models": [
   "qwen3.8-27b",
   "deepseek-v4.1-flash",
   "gemma-4-31b",
   "glm-5.3"
  ]
 },
 {
  "id": "aihubmix",
  "label": "AIHubMix",
  "url": "https://aihubmix.com/v1/chat/completions",
  "secret": "AIHUBMIX_KEY",
  "keyUrl": "https://aihubmix.com",
  "note": "100 RPD/1M tokens/day free models",
  "models": [
   "gemma-4-31b-it-free",
   "glm-4.7-flash-free",
   "nemotron-3-ultra-free"
  ]
 },
 {
  "id": "aether",
  "label": "AetherComputee",
  "url": "https://api.aethercomputee.com/v1/chat/completions",
  "secret": "AETHER_KEY",
  "keyUrl": "https://aethercomputee.com",
  "note": "5M tokens/day claimed, email signup",
  "models": [
   "glm-5.3-flash",
   "deepseek-v4.1-flash",
   "gpt-6-luna"
  ]
 },
 {
  "id": "inpherio",
  "label": "Inpherio",
  "url": "https://inpherio.co.uk/v1/chat/completions",
  "secret": "INPHERIO_KEY",
  "keyUrl": "https://inpherio.co.uk",
  "note": "100 free calls/day",
  "models": [
   "qwen3.5-2b",
   "granite-3.3-2b"
  ]
 },
 {
  "id": "bazaarlink",
  "label": "BazaarLink",
  "url": "https://api.bazaarlink.ai/v1/chat/completions",
  "secret": "BAZAARLINK_KEY",
  "keyUrl": "https://bazaarlink.ai",
  "note": "60 units/day free",
  "models": [
   "deepseek-v4-flash-free",
   "nemotron-3.5-lightning-free",
   "qwen3.7-flash"
  ]
 },
 {
  "id": "kiosapi",
  "label": "Kiosapi.id",
  "url": "https://api.kiosapi.id/v1/chat/completions",
  "secret": "KIOSAPI_KEY",
  "keyUrl": "https://kiosapi.id",
  "note": "50 RPD free models",
  "models": [
   "gemma-4-26b",
   "glm-4.7-flash",
   "sea-lion-27b"
  ]
 },
 {
  "id": "tokenharbor",
  "label": "Token Harbor",
  "url": "https://tokenharbor.ai/v1/chat/completions",
  "secret": "TOKENHARBOR_KEY",
  "keyUrl": "https://tokenharbor.ai",
  "note": "Free allowance 7-day rolling",
  "models": [
   "deepseek-v4.1-flash",
   "mimo-v2.6-flash"
  ]
 },
 {
  "id": "simplellm",
  "label": "SimpleLLM",
  "url": "https://api.simplellm.eu/v1/chat/completions",
  "secret": "SIMPLELLM_KEY",
  "keyUrl": "https://simplellm.eu",
  "note": "Free model hourly/daily allowance",
  "models": [
   "llama-3.1-8b-free",
   "gemma-e4b-free"
  ]
 },
 {
  "id": "cheapllm",
  "label": "CheapLLM",
  "url": "https://cheapllm.shop/v1/chat/completions",
  "secret": "CHEAPLLM_KEY",
  "keyUrl": "https://cheapllm.shop",
  "note": "Free tier, 1 concurrent",
  "models": [
   "deepseek-v4.1-flash-1017"
  ]
 },
 {
  "id": "zro",
  "label": "Zro (MoonMath)",
  "url": "https://zro.moonmath.ai/v1/chat/completions",
  "secret": "ZRO_KEY",
  "keyUrl": "https://zro.moonmath.ai",
  "note": "Daily free Flash allowance",
  "models": [
   "deepseek-v4.1-flash"
  ]
 },
 {
  "id": "bytez",
  "label": "Bytez",
  "url": "https://api.bytez.com/models/v2/openai/v1/chat/completions",
  "secret": "BYTEZ_KEY",
  "keyUrl": "https://docs.bytez.com",
  "note": "$1 credits refreshed 4-weekly",
  "models": [
   "meta-llama/Llama-3.3-70B-Instruct",
   "Qwen/Qwen3-32B"
  ]
 },
 {
  "id": "moark",
  "label": "Moark (Gitee AI)",
  "url": "https://api.moark.com/v1/chat/completions",
  "secret": "MOARK_KEY",
  "keyUrl": "https://moark.com",
  "note": "100 free calls/day, phone check",
  "models": [
   "glm-5.3-flash",
   "qwen3.8-27b",
   "deepseek-v4-flash"
  ]
 },
 {
  "id": "uncensoredlabs",
  "label": "UncensoredLabs",
  "url": "https://uncensoredlabs.dev/v1/chat/completions",
  "secret": "UNCENSOREDLABS_KEY",
  "keyUrl": "https://uncensoredlabs.dev",
  "note": "Free tier, no card",
  "models": [
   "deepseek-v4.1-flash-1017",
   "minimax-m3.1-flash"
  ]
 },
 {
  "id": "baseten",
  "label": "Baseten",
  "url": "https://inference.baseten.co/v1/chat/completions",
  "secret": "BASETEN_KEY",
  "keyUrl": "https://www.baseten.co",
  "note": "Free credits, no card",
  "models": [
   "gpt-oss-120b",
   "glm-5.3-flash",
   "deepseek-v4.1-flash"
  ]
 },
 {
  "id": "bf16",
  "label": "BF16",
  "url": "https://api.bf16.ai/v1/chat/completions",
  "secret": "BF16_KEY",
  "keyUrl": "https://bf16.ai",
  "note": "Free tier, no card",
  "models": [
   "deepseek-v4.1-flash",
   "glm-5.3",
   "kimi-k3.1-pro"
  ]
 },
 {
  "id": "vlmrun",
  "label": "VLM Run Gateway",
  "url": "https://gateway.vlm.run/v1/openai/chat/completions",
  "secret": "VLMRUN_KEY",
  "keyUrl": "https://docs.vlm.run",
  "note": "100 free credits signup",
  "models": [
   "qwen3.8-27b",
   "gemma-4-26b-a4b-it",
   "qwen3.5-0.8b"
  ]
 },
 {
  "id": "amdtokenlab",
  "label": "AMD Token Lab",
  "url": "https://api.tokenlab.amd.com/v1/chat/completions",
  "secret": "AMDTOKENLAB_KEY",
  "keyUrl": "https://developer.amd.com",
  "note": "Free tier, email signup",
  "models": [
   "deepseek-v4.1-flash",
   "qwen3.8-27b",
   "gemma-4-31b-it"
  ]
 },
 {
  "id": "regolo",
  "label": "Regolo.ai",
  "url": "https://api.regolo.ai/v1/chat/completions",
  "secret": "REGOLO_KEY",
  "keyUrl": "https://regolo.ai",
  "note": "30-day trial 1M tokens/day no card",
  "models": [
   "gpt-oss-120b",
   "qwen3.8-27b",
   "gemma-4-31b",
   "glm-5.2"
  ]
 },
 {
  "id": "architect",
  "label": "Architect Inference",
  "url": "https://router.inference.ai.exchange/v1/chat/completions",
  "secret": "ARCHITECT_KEY",
  "keyUrl": "https://architect.co",
  "note": "Free tier, email signup",
  "models": [
   "gpt-oss-120b",
   "glm-5.3-flash",
   "deepseek-v4.1-flash"
  ]
 },
 {
  "id": "dahl",
  "label": "Dahl Inference",
  "url": "https://inference.dahl.global/v1/chat/completions",
  "secret": "DAHL_KEY",
  "keyUrl": "https://inference.dahl.global",
  "note": "Free tier, email signup",
  "models": [
   "glm-5.3-flash",
   "deepseek-v4-flash",
   "minimax-m2.7"
  ]
 },
 {
  "id": "friendli",
  "label": "Friendli AI",
  "url": "https://inference.friendli.ai/v1/chat/completions",
  "secret": "FRIENDLI_KEY",
  "keyUrl": "https://friendli.ai",
  "note": "Trial credits onboarding",
  "models": [
   "glm-5.3-flash",
   "gemma-4-31b",
   "glm-5.1"
  ]
 },
 {
  "id": "inception",
  "label": "Inception Labs",
  "url": "https://api.inceptionlabs.ai/v1/chat/completions",
  "secret": "INCEPTION_KEY",
  "keyUrl": "https://www.inceptionlabs.ai",
  "note": "100M tokens one-time new accounts",
  "models": [
   "mercury-3",
   "mercury-2.5",
   "mercury-2"
  ]
 },
 {
  "id": "hpcai",
  "label": "HPC-AI",
  "url": "https://api.hpc-ai.com/inference/v1/chat/completions",
  "secret": "HPCAI_KEY",
  "keyUrl": "https://www.hpc-ai.com",
  "note": "$2 voucher signup",
  "models": [
   "kimi-k2.7-code"
  ]
 },
 {
  "id": "upstage",
  "label": "Upstage",
  "url": "https://api.upstage.ai/v1/chat/completions",
  "secret": "UPSTAGE_KEY",
  "keyUrl": "https://console.upstage.ai",
  "note": "$10 signup credit (verify)",
  "models": [
   "solar-pro3",
   "solar-mini"
  ]
 },
 {
  "id": "amdradeon",
  "label": "AMD Radeon Cloud",
  "url": "https://developer.amd.com.cn/radeon/api/v1/chat/completions",
  "secret": "AMDRADEON_KEY",
  "keyUrl": "https://developer.amd.com.cn",
  "note": "Daily points cap, phone check",
  "models": [
   "glm-5.3-flash",
   "deepseek-v4.1-flash",
   "qwen3.8-27b",
   "gemma-4-31b-it"
  ]
 },
 {
  "id": "gonka",
  "label": "Gonka Broker",
  "url": "https://proxy.gonkabroker.com/v1/chat/completions",
  "secret": "GONKA_KEY",
  "keyUrl": "https://gonkabroker.com",
  "note": "Monthly free tokens after SMS",
  "models": [
   "glm-5.3-flash",
   "deepseek-v4-flash",
   "minimax-m2.7"
  ]
 },
 {
  "id": "volcengine",
  "label": "Volcengine Ark",
  "url": "https://ark.cn-beijing.volces.com/api/v3/chat/completions",
  "secret": "VOLCENGINE_KEY",
  "keyUrl": "https://www.volcengine.com",
  "note": "Free quota Doubao, phone check",
  "models": [
   "doubao-seed-2.1-pro",
   "doubao-seed-2.1-turbo"
  ]
 },
 {
  "id": "sarvam",
  "label": "Sarvam AI",
  "url": "https://api.sarvam.ai/v1/chat/completions",
  "secret": "SARVAM_KEY",
  "keyUrl": "https://www.sarvam.ai",
  "note": "INR100 signup credits, phone check",
  "models": [
   "sarvam-105b"
  ]
 },
 {
  "id": "llm7",
  "label": "LLM7.io",
  "url": "https://api.llm7.io/v1/chat/completions",
  "secret": "LLM7_KEY",
  "keyUrl": "https://token.llm7.io",
  "note": "Free token; few models free, limits unpublished",
  "models": [
   "codestral-latest",
   "gpt-oss:20b",
   "mistral-Nemo-Instruct-2407"
  ]
 },
 {
  "id": "stepfun",
  "label": "StepFun",
  "url": "https://api.stepfun.ai/v1/chat/completions",
  "secret": "STEPFUN_KEY",
  "keyUrl": "https://platform.stepfun.com",
  "note": "~500K free tokens/model new users",
  "models": [
   "step-3.7-flash",
   "step-3.5-flash"
  ]
 },
 {
  "id": "deepseek",
  "label": "DeepSeek",
  "url": "https://api.deepseek.com/chat/completions",
  "secret": "DEEPSEEK_KEY",
  "keyUrl": "https://platform.deepseek.com",
  "note": "Granted balance varies; not permanent free",
  "models": [
   "deepseek-chat",
   "deepseek-reasoner"
  ]
 },
 {
  "id": "pollinationskey",
  "label": "Pollinations (key)",
  "url": "https://gen.pollinations.ai/v1/chat/completions",
  "secret": "POLLINATIONS_KEY",
  "keyUrl": "https://enter.pollinations.ai",
  "note": "Quest Pollen free usage, no card",
  "models": [
   "openai",
   "deepseek-v4-flash",
   "glm-5.3-flash"
  ]
 },
 {
  "id": "sealion",
  "label": "SEA-LION API",
  "url": "https://api.sea-lion.ai/v1/chat/completions",
  "secret": "SEALION_KEY",
  "keyUrl": "https://docs.sea-lion.ai",
  "note": "10 RPM free, email signup",
  "models": [
   "aisingapore/Qwen-SEA-LION-v4.5-27B-IT",
   "aisingapore/Llama-SEA-LION-v3.5-70B-R"
  ]
 },
 {
  "id": "sail",
  "label": "Sail Research",
  "url": "https://api.sailresearch.com/v1/chat/completions",
  "secret": "SAIL_KEY",
  "keyUrl": "https://docs.sailresearch.com",
  "note": "$5/month, card required",
  "models": [
   "glm-5.3-flash",
   "gemma-4-31b-it",
   "deepseek-v4.1-flash"
  ]
 },
 {
  "id": "axforge",
  "label": "AxForge",
  "url": "https://api.axforge.ai/v1/chat/completions",
  "secret": "AXFORGE_KEY",
  "keyUrl": "https://axforge.ai",
  "note": "Free account, card required",
  "models": [
   "glm-5.3-flash",
   "qwen3.8-27b",
   "mimo-v2.6-flash"
  ]
 },
 {
  "id": "nous",
  "label": "Nous Portal",
  "url": "https://inference-api.nousresearch.com/v1/chat/completions",
  "secret": "NOUS_KEY",
  "keyUrl": "https://portal.nousresearch.com",
  "note": "Free models, card required",
  "models": [
   "stepfun/step-3.7-flash",
   "upstage/solar-mini-4"
  ]
 },
 {
  "id": "aion",
  "label": "Aion Labs",
  "url": "https://api.aionlabs.ai/v1/chat/completions",
  "secret": "AION_KEY",
  "keyUrl": "https://www.aionlabs.ai",
  "note": "Daily free credit, card required",
  "models": [
   "aion-2.0",
   "aion-3.0-mini",
   "aion-3.5-mini"
  ]
 },
 {
  "id": "tencent",
  "label": "Tencent TokenHub",
  "url": "https://tokenhub-intl.tencentcloudmaas.com/v1/chat/completions",
  "secret": "TENCENT_KEY",
  "keyUrl": "https://www.tencentcloud.com",
  "note": "1M tokens/model promo, card required",
  "models": [
   "deepseek-v4-flash",
   "hunyuan-turbo"
  ]
 }
];
