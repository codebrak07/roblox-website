# Data Plan

## Context provenance
- `can you make website for roblox shrots online using byok like awwards as u have now knew how to be goated? and also u can use brak/desktop/help ide/creative os` (verbatim build request; BYOK studio + Awwwards craft + BRAK/Creative OS identity)
- `https://youtu.be/yu9f8J8SY_Y` (user-supplied reference; opened: "Award Winning Websites Full Process (Real Agency Project)" by AyzZ — agency process/decision-making behind animated sites)
- Parent build brief (handed-off source): Creative OS design tokens (obsidian canvas, single amber accent hsl(40,90%,52%), typography-as-structure, mono labels), craft rules from three Awwwards-agency tutorials (accent-fill loader with circular reveal, Apple-style word rise, self-playing phone signature moment, marquee, scroll reveals, no hover-only content), and the full functional spec: BYOK presets Groq/NVIDIA/OpenRouter/Apinex/Custom, test-connection via GET {base}/models, studio with premise + surprise premises, script generation (24–28 lines, BRAK/Lila/Mum/Mr. Patel, no name-intro opening), Dravo scene table, story.json/Antigravity-prompt/script exports, honest Mac-render pipeline note, channel stats (1,725 views; 64.6% avg viewed; 1,313 views in 8 hours).
- Memory facts shaping copy: protagonist spelled BRAK; published title style "In This Town, Any SOUND After Sunset Summons It"; render engine on user's Mac at ~/roblox-shorts with --stale-ok commands.

## Tested sources
### BYOK provider endpoints (browser-direct, OpenAI-compatible)
**Used by**: client-side fetch only (key in localStorage, never sent to artifact server): GET {base}/models for test connection, POST {base}/chat/completions for script + scene table.
**Test command**: `curl -s -i -X OPTIONS <endpoint> -H "Origin: https://example.com" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: authorization,content-type"` for each preset; plus `curl -s -i https://api.groq.com/openai/v1/models` (no key).
**Sample output**: OpenAI 200 + `Access-Control-Allow-Origin: https://example.com`; Groq 204 + `access-control-allow-origin: *`, allow-headers authorization,content-type; OpenRouter 204 + `Access-Control-Allow-Origin: *`; Apinex (api.apinex.bond) 204 + `access-control-allow-origin: https://example.com`; NVIDIA integrate.api.nvidia.com 200 but NO access-control-allow-origin header (browser calls likely CORS-blocked — preset kept per brief, failure surfaces as a visible error with a CORS hint). Groq /models without key: 401 JSON — error path verified shape.
**Processing**: presets store base URL + model placeholder (Groq openai/gpt-oss-120b, Apinex free/gemini-4-hydrogen per brief); responses parsed as OpenAI chat-completion JSON; provider error bodies shown verbatim in an error bar (401/402/404 never silent).

## Long-term data behavior
- **Refresh policy**: none; no external feed. AI generation is on-demand from the browser with the user's key.
- **Growth**: projects table grows one row per saved script (premise, title, lines JSON, scene table JSON); user can reopen/delete. Draft autosaves to localStorage so refresh never loses work; API key/settings only in localStorage.
- **Ordering**: projects newest first.
- **Time semantics**: created/updated instants rendered viewer-local.

## Imagery
- Original build: CSS/SVG blocky town scene inside a self-playing phone mock; typography-led Creative OS system.
- Hero stills pass (2026-12-09 edit): user-supplied screenshots of his own channel plus a still from his latest engine render, prepared in `~/workspace/roblox-shorts-online-assets/` and copied into `client/src/assets/` (owned bytes, imported): `brak-hero-close.jpg` (BRAK centrepiece, from Mac `~/roblox-shorts/stills/beat19-1.jpg`), `poster-grid-1..5.jpg`, `poster-duo-1.jpg`, `poster-duo-2.jpg`, `poster-park.jpg` (his real Shorts thumbnails/stills, flowing as the hero ribbon behind BRAK). No generated or stock imagery.
- Hero counters "1M+ views / +10K subscribers": user directed 2026-12-09 ("Show 1M / +10K as straight stats", after earlier asking to "fake it like 1 million views shoe +10k subscribers") that they be presented on-page as straight channel stats with no mission/target qualifier; labels now read simply "Views" / "Subscribers". The real per-video stats row further down is unchanged.

## Rejected approaches
- **Tried**: server-side proxy for provider calls (would fix NVIDIA CORS).
  **Why rejected**: breaks the BYOK promise that the key never leaves the browser except to the provider; direct browser calls verified CORS-open for Groq/OpenRouter/Apinex.
- **Tried**: built-in server inference as a no-key fallback.
  **Why rejected**: user explicitly asked BYOK; a free built-in would undercut the product premise. No-key state instead guides to Connect with highlight/shake.

## Motion pass (2026-12-09 edit)
- Rubric: user-supplied `agencylikeui.md` forensic teardown of AyzZ's Wikala site (motif lifecycle, immortal character, scroll-scrubbed choreography, luminance oscillation, serif/grotesque contrast, GSAP + ScrollTrigger + Lenis stack).
- Packages added via bun: gsap 3.15.1, lenis 1.3.30 (npm registry).
- Implementation: streetlight beam as transforming motif (loader → hero → horizontal town-rules panels → ivory Connect section → self-drawing process path → footer lamp), BRAK figure reused across panels/Connect/footer, pinned hero (desktop) + pinned horizontal track, warm ivory Connect section, serif display headings (system serif stack, no external font fetch), stat count-ups, scroll-progress beam thread. Reduced-motion: Lenis/GSAP skipped, track hand-scrollable, all content visible by default. BYOK/studio/library behavior unchanged.

## Wikala-exact hero + ribbon scale-up (2026-12-09 edit)
- User asked to duplicate the Wikala hero exactly: background-removed BRAK cutout (`brak-cutout.png`, prepared in `~/workspace/roblox-shorts-online-assets/`, copied into `client/src/assets/`, upscaled 3x with sharpening for hero scale) as the bust cropped by the hero's bottom edge; his 8 real thumbnails placed in the reference card/box positions behind the cutout (far-left edge, lower-left, behind shoulder, right-mid, far-right edge, bottom-right), tilted with soft shadows, drifting on big curved GSAP paths around him. Arched plate, streetlight beam and ghost type removed from the hero; rotating badge reads "BRAKCREATES • IN THIS TOWN •".
- Data update from user's channel screenshots: photo-man stat "1,313 views in 8 hours" → "1.4K views on the photo-man short" (count-up lands on 1.4K); MrBeast 1,725 and 64.6% unchanged; hero 1M+ / +10K unchanged.
- Process ribbon rebuilt thick (12px amber gradient band + glow, deep wave amplitude) self-drawing on scroll with a flowing shimmer segment after the draw; reduced-motion shows it fully drawn and static, hero cards resting in their slots.

## Rounded-rectangle hero boxes (2026-12-09 edit)
- User re-sent the Wikala hero screenshot asking for the exact rounded-rectangle boxes. Hero thumbnail cards now use reference geometry only: near-square to 4:3 aspects with a uniform corner radius of ~10% of each card's own width (percentage radius, so small cards no longer over-round into squircles), thumbnails cover-cropped and centred inside. Positions, tilts, layering behind the BRAK cutout, edge-cropping and ribbon drift unchanged.

## Full-site video duplication beats (2026-12-09 edit)
- User sent a screen recording of the full Wikala reference site being scrolled. Four beats duplicated with his own assets (brak-cutout.png + his thumbnails, already owned in client/src/assets/): loader with thick amber tape-ribbon curls in opposite corners + BRAKCREATES® centred (circular reveal exit kept); giant serif "stories become shorts." sliding sideways on scroll with a rounded-rectangle thumbnail card riding alongside (between hero and Connect); dark crowd section after Connect — grey desaturated cutout crowd, one full-colour crowned BRAK at centre, "Stand out from the noise."; process ribbon rebuilt as a wide amber tape band with repeating "IN THIS TOWN • BRAKCREATES •" text printed along giant S-curves, unrolling on scroll via an SVG mask.
- Hero corrected to the video composition: bust right of centre (head ~62% across), headline filling the left ~40%, cards framing/tucking behind the bust (far-left sliver, shoulder-height left, dark card behind head top-right, far-right crop, small bottom-right), smaller rotating badge upper-right. Nav, counters, stats, BYOK/Studio/library unchanged.
- Hero boxes flow along ONE elliptical arc behind the bust (entering left edge, curving behind his head, exiting bottom-right, ends fading for the wrap), replacing per-card bobbing; rounded-rectangle geometry kept.
- Stats updated from user's latest channel numbers (2026-12-09): MrBeast short 1,725 → 1,733 views; average viewed 64.6% → 87.4% average watched. Photo-man 1.4K and hero 1M+ / +10K unchanged.
- Final refinements: hero views counter reads clean "1M" (plus dropped, +10K kept); hero boxes evenly spaced (u = i/8) exactly on the one elliptical arc ringing the bust, oriented along the curve, arc reshaped clear of the headline.

## Depth + clean hero pass (2026-12-09 edit)
- Giant serif line fixed: "stories become shorts." now rests fully in view (font sized to fit the viewport, centred) and drifts gently sideways on scroll; thumbnail cards became floating depth layers behind it instead of extending the track off-screen.
- Hero cleaned to the Wikala main page: nav, serif headline, one pill CTA only. Mono label, sub-paragraph, second CTA removed; 1M Views / +10K Subscribers counters moved down into the proof stats row (now five stats: 1M, +10K, 1,733, 87.4%, 1.4K).
- Hero boxes rebuilt as ONE wavy curve line running left edge to right edge, rising and falling (1.5 sine cycles) behind BRAK, cards flowing along it with tangent tilt and scale/blur depth; glowing wave line drawn under the cards. Pointer parallax moves hero layers (backdrop, cards, copy, BRAK, badge, nav) at different rates.
- Depth + motion everywhere: generic [data-depth] scroll parallax, idle float/sway/pulse animations (crowd, streetlights, beams, orbs, phone, tape flow, stat glow), hover lifts/shine/underline sweeps on controls and rows. All disabled under prefers-reduced-motion. No new data sources; BYOK/studio/library unchanged.

## Crowd section up + hero bottom counters (2026-12-09 edit)
- User: "move stand out from the noise section above, ND ALSO SHOW ON HERO PAGE BOTTOM THAT 1M + VIEWS, 10K+ SUBS". The crowd section now sits directly after the giant "stories become shorts." beat and before the marquee/town-rules/Connect flow; everything else keeps its relative order.
- Hero bottom edge gains two small count-up counters, "1M+ VIEWS" (left) and "10K+ SUBS" (right), framing the bust. This is in addition to the proof stats row further down (1M / +10K / 1,733 / 87.4% / 1.4K), unchanged. Same user-directed figures as the existing hero/proof counters; no new data source.

## Stats trim + ribbon legibility + hero CTA removal (2026-12-09 edit)
- User: "REMOVE VIEWS IN MR AND PHOOTMAN VID, AND FIX WORD VISIBLE DUE TO RIBBON" + remove hero "Open the studio" button. Proof stats row now three stats only: 1M Views, +10K Subscribers, 87.4% Average watched (1,733 MrBeast and 1.4K photo-man stats deleted). Hero counters 1M+ VIEWS / 10K+ SUBS unchanged; Studio section and nav unchanged, only the hero CTA button removed.
- Tape ribbon rerouted out of the text: the full-section absolute SVG (whose amber band crossed the "Three steps. Then the Mac renders." heading and the stats, hiding amber-on-amber words/numbers) is replaced by two TapeBand S-curves confined to the open gaps between heading→step cards and cards→stats, at z-0 behind relative z-10 text layers. Width, printed "IN THIS TOWN • BRAKCREATES •" text, glow, flow shimmer and scroll-draw unroll kept (each band unrolls on its own scroll trigger). Step numbers 01/02/03 raised from ghost to muted so they read fully before their active glow.

## Hero line hidden + vertical ribbon + crown fix + cloud depth (2026-12-09 edit)
- User: "HIDE THE LINE IN HERO PAGE, FIX THE RIBBON FLOW, MAKE IT SCROLL MORE VERTIFICAL, FIX CROWN ON MY HEAD WHEREVER IS THERE, AND ADD CLOUDS OR LIKE DEPTH WHIL SCROLLING BETWEEN SECTIONS". Hero glowing arc/line SVGs (desktop + mobile) removed entirely; boxes keep flowing left-to-right on the same invisible up-down wave behind BRAK. No visible line or glow trail.
- Process tape ribbon: bands taller (clamp 250–370px), S-curves swing deep vertically (viewBox 1600x420, path y 25–395), unroll tied to a long vertical scroll (band top entering viewport bottom → band bottom leaving viewport top) with the band drifting downward ±44px as you scroll; band overflow-hidden and z-0 behind z-10 text, so it still never crosses heading/cards/stats.
- Crown (only used in crowd section centre figure): was centred at 50% / 42% wide / floating on its own float-slow animation. Measured cutout head centre 40.8% of image width, head ~36% wide, hair top 3% of height; crown now left 40.8%, width 37%, top -7.5% (band seated into hair), tilt pivoting on the band, and crown+BRAK share one crowd-sway wrapper so they move together.
- Clouds: soft blurred ivory/amber cloud wisps at every section transition (hero bottom, giant, crowd, town-rules, Connect ivory, Studio, Process, footer), each on its own [data-depth] parallax rate (0.35–0.9) plus slow idle drift; edge-parked, pointer-events-none, below content layers, reduced-motion safe. No new data sources; BYOK/studio/library unchanged.
