// BYOK studio logic: provider presets, prompts, browser-direct AI calls,
// parsing, and exports. The API key lives in localStorage and is only ever
// sent to the provider the user picked — never to this artifact's server.

export interface ProviderPreset {
  id: string;
  name: string;
  baseUrl: string;
  modelPlaceholder: string;
  keyHint: string;
}

export const PRESETS: ProviderPreset[] = [
  {
    id: "groq",
    name: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    modelPlaceholder: "openai/gpt-oss-120b",
    keyHint: "gsk_…",
  },
  {
    id: "nvidia",
    name: "NVIDIA",
    baseUrl: "https://integrate.api.nvidia.com/v1",
    modelPlaceholder: "meta/llama-3.3-70b-instruct",
    keyHint: "nvapi-…",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    modelPlaceholder: "openai/gpt-oss-120b:free",
    keyHint: "sk-or-…",
  },
  {
    id: "apinex",
    name: "Apinex",
    baseUrl: "https://api.apinex.bond/v1",
    modelPlaceholder: "free/gemini-4-hydrogen",
    keyHint: "your Apinex key",
  },
  {
    id: "custom",
    name: "Custom",
    baseUrl: "",
    modelPlaceholder: "model-name",
    keyHint: "your API key",
  },
];

export const SURPRISE_PREMISES: string[] = [
  "In this town, any sound after sunset summons it — and it copies the last sound it hears.",
  "In this town, the population is always 86. If someone new arrives, someone else has to leave.",
  "In this town, the plants turn to watch you walk past. At night, they turn back slower.",
  "In this town, a man appears in every family photo — one step closer every year.",
  "In this town, the streetlights turn off when you lie. They can tell if you believe it.",
];

export interface Settings {
  presetId: string;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export const DEFAULT_SETTINGS: Settings = {
  presetId: "groq",
  baseUrl: "https://api.groq.com/openai/v1",
  apiKey: "",
  model: "",
};

const SETTINGS_KEY = "rso-settings-v1";
const DRAFT_KEY = "rso-draft-v1";

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // storage full/blocked — settings just won't persist
  }
}

export interface SceneRow {
  scene: string;
  lines: string;
  place: string;
  characters: string;
  action: string;
  prop: string;
}

export interface Draft {
  projectId: number | null;
  title: string;
  premise: string;
  lines: string[];
  scenes: SceneRow[];
}

export const EMPTY_DRAFT: Draft = {
  projectId: null,
  title: "",
  premise: "",
  lines: [],
  scenes: [],
};

export function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return EMPTY_DRAFT;
    const parsed = JSON.parse(raw) as Partial<Draft>;
    return {
      projectId: parsed.projectId ?? null,
      title: parsed.title ?? "",
      premise: parsed.premise ?? "",
      lines: Array.isArray(parsed.lines) ? parsed.lines : [],
      scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
    };
  } catch {
    return EMPTY_DRAFT;
  }
}

export function saveDraft(draft: Draft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

function cleanBase(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

async function providerError(res: Response): Promise<string> {
  let detail = "";
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object") {
      const err = (body as { error?: unknown }).error;
      if (typeof err === "string") detail = err;
      else if (err && typeof err === "object") {
        const msg = (err as { message?: unknown }).message;
        if (typeof msg === "string") detail = msg;
      }
      if (!detail) {
        const msg = (body as { message?: unknown }).message;
        if (typeof msg === "string") detail = msg;
      }
    }
  } catch {
    // non-JSON error body
  }
  const hints: Record<number, string> = {
    401: "That key was rejected. Check you pasted the whole thing.",
    402: "Your provider balance is empty — top up, then try again.",
    403: "The provider refused this key or model.",
    404: "Model or endpoint not found. Check the model name spelling.",
    429: "Rate limited. Wait a few seconds and retry.",
  };
  const hint = hints[res.status];
  return [
    `Provider said ${res.status}.`,
    detail,
    hint,
  ]
    .filter(Boolean)
    .join(" ");
}

function networkError(err: unknown, baseUrl: string): string {
  const msg = err instanceof Error ? err.message : String(err);
  return `Could not reach ${cleanBase(baseUrl)} from your browser (${msg}). Some providers block browser calls (CORS) — NVIDIA is known for this. Groq, OpenRouter and Apinex allow them.`;
}

export async function testConnection(
  settings: Settings,
): Promise<{ ok: true; modelCount: number } | { ok: false; error: string }> {
  const base = cleanBase(settings.baseUrl);
  if (!base) return { ok: false, error: "Add a base URL first." };
  if (!settings.apiKey.trim())
    return { ok: false, error: "Paste your API key first." };
  let res: Response;
  try {
    res = await fetch(`${base}/models`, {
      headers: { Authorization: `Bearer ${settings.apiKey.trim()}` },
    });
  } catch (err) {
    return { ok: false, error: networkError(err, base) };
  }
  if (!res.ok) return { ok: false, error: await providerError(res) };
  try {
    const body = (await res.json()) as { data?: unknown[] };
    return {
      ok: true,
      modelCount: Array.isArray(body.data) ? body.data.length : 0,
    };
  } catch {
    return { ok: true, modelCount: 0 };
  }
}

export async function chat(
  settings: Settings,
  system: string,
  user: string,
): Promise<string> {
  const base = cleanBase(settings.baseUrl);
  const preset = PRESETS.find((p) => p.id === settings.presetId);
  const model = settings.model.trim() || preset?.modelPlaceholder || "";
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.apiKey.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature: 0.9,
      }),
    });
  } catch (err) {
    throw new Error(networkError(err, base));
  }
  if (!res.ok) throw new Error(await providerError(res));
  const body = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new Error("The provider returned an empty reply. Try again.");
  return content;
}

export const SCRIPT_SYSTEM = `You write scripts for "In This Town" Roblox Shorts — blocky animated story shorts narrated by BRAK, a kid in a town with one strange rule.

Hard rules, no exceptions:
- 24 to 28 numbered lines. One sentence per line. 175 to 215 words total.
- Every line is a hook: it raises a question the next line answers or twists.
- The town rule is shown WORKING in the first 3 lines — never explained in the abstract.
- NEVER open with a name introduction. Never write "Hi, my name is BRAK" or anything like it. Open on the rule working.
- The protagonist is BRAK (always spelled BRAK). Supporting cast: Lila (little sister), Mum, Mr. Patel (neighbour). Use who fits; don't force all of them.
- Plant one small clue mid-story that pays off later.
- Include a twist that reframes an earlier moment.
- Complete ending: calm, warm, or a funny sting. Never a cliffhanger, never a moral.
- Numbers as digits where they land on screen (times, counts, sizes).
- Safe for kids: nobody dies or gets hurt on screen.

Output format, exactly:
TITLE: In This Town, <the rule squeezed to 6-9 words, the visible thing in CAPS>
1. <line>
2. <line>
...and so on. Nothing before the TITLE line, nothing after the last numbered line.`;

export const SCENE_SYSTEM = `You turn an "In This Town" Roblox Short script into a scene-by-scene production table for a blocky 3D render engine. This table is the approval step: table first, scenes later.

Group consecutive script lines into scenes by place. Each scene gets: scene number, which script lines it covers, the place, the characters on screen, the main action (what the camera sees happen), and the key prop.

Reply with ONLY a JSON array, no markdown fences, no commentary. Each element:
{"scene":"1","lines":"1-3","place":"the street at dusk","characters":"BRAK","action":"Drone shot over the town pushing in to BRAK's house as the streetlights flicker on","prop":"streetlights"}
Keep actions filmable and specific: a person, a thing, or a movement in every row. 8 to 14 scenes.`;

export function parseScript(raw: string): { title: string; lines: string[] } {
  const text = raw.replace(/```[a-z]*\n?/g, "").trim();
  let title = "";
  const lines: string[] = [];
  for (const row of text.split("\n")) {
    const trimmed = row.trim();
    if (!trimmed) continue;
    const titleMatch = /^title\s*:\s*(.+)$/i.exec(trimmed);
    if (titleMatch?.[1] && !title) {
      title = titleMatch[1].replace(/\*\*/g, "").trim();
      continue;
    }
    const numbered = /^\d+\s*[.)]\s*(.+)$/.exec(trimmed);
    if (numbered?.[1]) {
      lines.push(numbered[1].replace(/\*\*/g, "").trim());
    }
  }
  if (lines.length === 0) {
    // Fallback: treat non-empty lines as script lines.
    for (const row of text.split("\n")) {
      const trimmed = row.trim().replace(/^\d+\s*[.)]\s*/, "");
      if (trimmed && !/^title\s*:/i.test(trimmed)) lines.push(trimmed);
    }
  }
  return { title, lines };
}

export function parseScenes(raw: string): SceneRow[] {
  const text = raw.replace(/```(?:json)?\n?/g, "").trim();
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end <= start) return [];
  try {
    const value: unknown = JSON.parse(text.slice(start, end + 1));
    if (!Array.isArray(value)) return [];
    return value
      .filter(
        (v): v is Record<string, unknown> =>
          typeof v === "object" && v !== null,
      )
      .map((v, i) => ({
        scene: String(v.scene ?? i + 1),
        lines: String(v.lines ?? ""),
        place: String(v.place ?? ""),
        characters: String(v.characters ?? ""),
        action: String(v.action ?? ""),
        prop: String(v.prop ?? ""),
      }));
  } catch {
    return [];
  }
}

export function countWords(lines: string[]): number {
  return lines
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
}

export function estSeconds(words: number): number {
  return Math.round(words / 3.6);
}

export function buildStoryJson(draft: Draft): string {
  const words = countWords(draft.lines);
  return JSON.stringify(
    {
      title: draft.title || "In This Town, …",
      premise: draft.premise,
      lines: draft.lines,
      words,
      est_duration_seconds: estSeconds(words),
      scenes: draft.scenes,
    },
    null,
    2,
  );
}

export function buildScriptText(draft: Draft): string {
  const head = draft.title ? `${draft.title}\n\n` : "";
  return (
    head + draft.lines.map((line, i) => `${i + 1}. ${line}`).join("\n") + "\n"
  );
}

export function buildAntigravityPrompt(draft: Draft): string {
  const words = countWords(draft.lines);
  const sceneTable =
    draft.scenes.length > 0
      ? draft.scenes
          .map(
            (s) =>
              `| ${s.scene} | ${s.lines} | ${s.place} | ${s.characters} | ${s.action} | ${s.prop} |`,
          )
          .join("\n")
      : "(No scene table yet — build one from the script first and show it to me before generating scenes.)";
  return `Build this Roblox Short with the roblox-shorts-4 skill (Dravo handoff rules).

Title: ${draft.title || "In This Town, …"}
Premise: ${draft.premise}
Script: ${draft.lines.length} lines, ${words} words, ~${estSeconds(words)}s at narration speed.

${buildScriptText(draft)}
Scene table (already approved — build scene by scene in this order):
| Scene | Lines | Place | Characters | Main action | Key prop |
|---|---|---|---|---|---|
${sceneTable}

Hard rules:
- BRAK is spelled BRAK in captions (voice says "BREK"). No name-introduction opening — open on the rule working, whole-town drone shot first.
- Everything animated, no frozen shots; camera angle or place changes at least every 3 seconds.
- Narrator's mouth stays still during voiceover; expressions carry the beat.
- Captions with warm-yellow active-word highlight.
- Verify stills first: node render.mjs stills --stale-ok — show me the frames and wait for approval before video.
- Then: node render.mjs video --stale-ok`;
}
