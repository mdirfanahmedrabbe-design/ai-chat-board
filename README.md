# AI Chat Board

বাংলা AI চ্যাট অ্যাপ — সম্পূর্ণ ফ্রি, কোনো key লাগবে না।

- অনেকগুলো ফ্রি LLM (Kilo Gateway-এর ফ্রি মডেল, OVHcloud, Pollinations) অটো rotation: একটা ব্যস্ত/লিমিট হলে পরেরটা উত্তর দেয়
- ঐচ্ছিক: নিজের ফ্রি Groq/OpenRouter/Gemini key বসালে আরো লিমিট (লাল/সবুজ অবস্থা)
- চ্যাট হিস্ট্রি ফোনেই সেভ থাকে

সৎ সীমা: ফ্রি সেবার rate limit আছে; rotation-এ লিমিট সহজে শেষ হয় না, কিন্তু সত্যিকারের unlimited নয়।

চালানো: `npm install && npm run dev` · বিল্ড: `npm run build`

## v3.0
- 🧠 Long-term memory: all chats/tasks remembered (local extraction + LLM summary on new chat), memory screen search/delete/add, export/import JSON. Relevant memories injected into every chat/agent prompt.
- 📦 APK building: agent tools add_apk_workflow / trigger_build / check_build / wait_build / get_artifact_link using `.github/workflows/build-apk.yml` (GitHub Actions builds WebView APK, debug-signed, artifact `app-apk`, 30 days). Agent can create a new app repo from scratch and deliver its APK in one task.
- GitHub token needs `repo` + `workflow` permissions (token stays on the phone only).

## v3.3
- ☁️ Cloud memory: notes + chats summary + rules + tasks sync to Cloudflare KV (`llm-proxy` `/memory`, binding `MEMORY`). Local+cloud merge (union, dedupe, tombstones). Deleting a chat never deletes memory; app update / reinstall restores from cloud. Separate "সব মেমোরি মুছুন" button (double confirm) clears phone + cloud.
- 🔄 In-app update: checks `version.json` in this repo; newer version shows banner with APK link. Same package (`com.hafijur.aichatboard`) + same signing key => installs over the old app, data kept — never delete to update. GitHub builds use repo secret `KEYSTORE_B64` (base64 of `apk/debug.keystore`) for a stable signature; without it each build gets a new signature and cannot update over.
- 🤖 Self-upgrade: daily self-check (errors/limits/memory), 3 improvement suggestions in Bengali, auto mode (default ON) implements small fixes via agent (code edit + version bump + `version.json` + APK workflow build), log in upgrade screen.
- 👥 100 expert agents: 8 categories (coding 18, data/AI 12, design/media 12, business 12, writing 10, education/science 12, life/society 12, professional 12). Coordinator picks 5-10 experts per task, divides subtasks, experts run in parallel (concurrency 3) on best model type per role, coordinator merges professional final output. Chat auto-routes each question to the right expert and shows who answered. Team screen lists/searches all 100.

## v3.5
- 🔗 Link reader: paste any link in chat — webpage, YouTube, Facebook, TikTok, Instagram, image, direct video/audio, PDF — and the AI opens and sees it (text/title/links/images via llm-proxy `POST /fetch`, SSRF-guarded public http/https only, redirects re-validated, size/time limits; YouTube/TikTok oEmbed + YouTube transcript when public; direct video frames + thumbnails to vision AI; PDF text extracted in-app). Link card in chat with thumbnail/embed/player + original link. Agent tool `open_link`. Login-walled pages (private Facebook/Instagram etc.) return public metadata only with an honest Bengali note — never bypassed; upload a screenshot/file for those. Direct video link + edit/recreate order downloads and uses the studio when the site allows.

- 🎓 Mega feature/training pack: knowledge library with 78 curated professional lessons (character/app/video/voice/design/coding/data/business, 9 each) agents consult before tasks (agent + team + chat, lazy chunk); learn-from-tutorial-link (open_link -> distilled lesson -> cloud memory + training log screen 📚). Tools screen 🧰 with 14 real tools: image editor (crop/filter/text/brightness), PDF text extract + text-to-PDF, QR maker, unit converter (incl. শতক/কাঠা/বিঘা/মণ/ভরি), live currency converter, safe calculator (Bengali digits), notes, to-do, translator (MyMemory + LLM fallback), summarizer, JS sandbox runner (isolated iframe), color palette, password generator, file/text converter (JSON/CSV/Base64/URL/case/count). Chat commands for calc/QR/password/palette/translate/summarize/learn. Superfast: vendor chunk split, Tools/Training/knowledge lazy-loaded, model race + cache already in place. Honest count: 78 lessons + 14 tools + 500 expert agents + 29 key-free models — not crore, real and working.

- 🏡 v3.7 permanent style preset **বাংলা গ্রাম কার্টুন গল্প**: "ভিডিও বানাও" now defaults to a Bengali village family cartoon story (moral/emotional plot, tin-roof house/courtyard, pond, paddy field, kitchen, market backgrounds, original Muslim village 2D characters — hijab women with face+hands visible, panjabi+topi men — warm female Bengali storytelling voiceover + per-speaker dialogue voices + Bengali subtitles, scene by scene). Character/background candidate images are generated in this style for the user's numbered choice. Style traits learned from reference videos the user sent (বাঁশ লাউ / সুন্দর বউয়ের সুন্দর মন / শীতকালে হাঁসের মাংস কষা); characters, art, voice and story are always original/changed, never copied. Another style only when explicitly asked. Preset lives in `src/studio.js` (VILLAGE_STYLE), 6 training lessons in `src/knowledge.js`, and a permanent memory seed in `src/memory.js`.

## v3.7.1
- ✍️ Bengali spelling fix (user complaint: many spelling/word errors): strict standard-Bengali rules (`BENGALI_RULES` in `src/spell.js`) appended to every model/agent/expert system prompt — কি/কী, colloquial→standard verbs (হইছে→হয়েছে, করতেছে→করছে), ণ/ন, ষ/স/শ, ই/ঈ, উ/ঊ, র/ড়, ং/ঙ, যুক্তাক্ষর, য়, ব্যব- forms, punctuation. Post-processing corrector with a 514-entry misspelling dictionary + phrase fixes + broken-word joins + duplicate-word and punctuation-spacing cleanup (code/URLs untouched), applied to chat answers, team/agent output, summaries/translations, video titles, subtitles and narration/dialogue before TTS/render. Long answers (600+ chars) with detected errors get one fast proofread pass (25s cap, length-checked) — short answers stay superfast. Tests: `node tests/spell.test.mjs` (17/17). Training library now 79 lessons.
