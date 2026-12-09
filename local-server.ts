import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import path from "node:path";
import { Actions } from "./server/dist/actions.js";

const ROOT_DIR = import.meta.dir;
const CLIENT_DIST_DIR = path.resolve(ROOT_DIR, "client/dist");
const INDEX_HTML_PATH = path.join(CLIENT_DIST_DIR, "index.html");
const PORT = 3000;

const sqlite = new Database(path.join(ROOT_DIR, "app.db"));
const db = drizzle(sqlite);

type ActionEntry = {
  request?: {
    safeParse: (input: unknown) =>
      | { success: true; data: unknown }
      | { success: false; error: { issues: unknown[] } };
  };
  response?: {
    safeParse: (input: unknown) =>
      | { success: true; data: unknown }
      | { success: false; error: { issues: unknown[] } };
  };
  handler: (ctx: unknown, args: unknown) => Promise<unknown>;
};

const actionsMap = Actions as Record<string, ActionEntry>;

async function handleActionRequest(req: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("action" in body) ||
    typeof body.action !== "string"
  ) {
    return Response.json(
      { error: "Missing required string field: action" },
      { status: 400 }
    );
  }

  const actionName = body.action;
  const rawArgs = "args" in body ? body.args : {};
  const actionCallId =
    "actionCallId" in body && typeof body.actionCallId === "string"
      ? body.actionCallId
      : crypto.randomUUID();

  const entry = Object.prototype.hasOwnProperty.call(actionsMap, actionName)
    ? actionsMap[actionName]
    : undefined;

  if (!entry || typeof entry.handler !== "function") {
    return Response.json(
      { error: `Unknown action: ${actionName}` },
      { status: 404 }
    );
  }

  let validatedArgs = rawArgs ?? {};
  if (entry.request) {
    const parsed = entry.request.safeParse(validatedArgs);
    if (!parsed.success) {
      return Response.json(
        {
          error: "Invalid action arguments",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }
    validatedArgs = parsed.data;
  }

  const ctx = {
    slug: "roblox-shorts-online",
    invocationId: actionCallId,
    spaceDir: ROOT_DIR,
    db: () => db,
    invalidateQueries: () => {},
  };

  try {
    const result = await entry.handler(ctx, validatedArgs);
    if (entry.response) {
      const parsedRes = entry.response.safeParse(result);
      if (!parsedRes.success) {
        return Response.json(
          { error: "response validation failed" },
          { status: 500 }
        );
      }
      return Response.json({ data: parsedRes.data });
    }
    return Response.json({ data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 500 });
  }
}

async function serveStatic(pathname: string): Promise<Response> {
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const resolved = path.resolve(CLIENT_DIST_DIR, relative);

  if (resolved.startsWith(CLIENT_DIST_DIR + path.sep)) {
    const file = Bun.file(resolved);
    if (await file.exists()) {
      return new Response(file);
    }
  }

  return new Response(Bun.file(INDEX_HTML_PATH));
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    if (req.method === "POST" && url.pathname === "/actions") {
      return handleActionRequest(req);
    }

    return serveStatic(url.pathname);
  },
});

console.log(`Roblox Shorts Online listening on http://localhost:${server.port}`);
