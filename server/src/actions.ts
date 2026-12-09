// Roblox Shorts Online — project storage only.
//
// The BYOK AI calls happen in the browser, directly to the user's provider;
// the API key never reaches this server. These actions only persist the
// user's own scripts and scene tables so a refresh (or a new device) never
// loses a generated short.

import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const sceneRow = z.object({
  scene: z.string().max(40),
  lines: z.string().max(120),
  place: z.string().max(200),
  characters: z.string().max(200),
  action: z.string().max(500),
  prop: z.string().max(200),
});

const projectShape = z.object({
  id: z.number(),
  title: z.string(),
  premise: z.string(),
  lines: z.array(z.string()),
  scenes: z.array(sceneRow),
  updated_at: z.string(),
});

function parseLines(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((v): v is string => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

function parseScenes(raw: string): z.infer<typeof sceneRow>[] {
  try {
    const value: unknown = JSON.parse(raw);
    const parsed = z.array(sceneRow).safeParse(value);
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export const Actions = {
  listProjects: defineAction({
    description:
      "Lists the user's saved Roblox Shorts projects (premise, script lines, scene table), newest first.",
    request: z.object({
      limit: z.number().int().positive().max(100).default(50),
    }),
    response: z.object({ projects: z.array(projectShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.projects)
        .orderBy(desc(schema.projects.updatedAt))
        .limit(args.limit);
      return {
        projects: rows.map((row) => ({
          id: row.id,
          title: row.title,
          premise: row.premise,
          lines: parseLines(row.lines),
          scenes: parseScenes(row.scenes),
          updated_at: row.updatedAt.toISOString(),
        })),
      };
    },
  }),

  saveProject: defineAction({
    description:
      "Saves a Roblox Shorts project (title, premise, script lines, scene table); pass id to update an existing one.",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      title: z.string().trim().min(1).max(200),
      premise: z.string().max(2000).default(""),
      lines: z.array(z.string().max(600)).max(80).default([]),
      scenes: z.array(sceneRow).max(60).default([]),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        title: args.title,
        premise: args.premise,
        lines: JSON.stringify(args.lines),
        scenes: JSON.stringify(args.scenes),
        updatedAt: new Date(),
      };
      if (args.id != null) {
        const updated = await db
          .update(schema.projects)
          .set(values)
          .where(eq(schema.projects.id, args.id))
          .returning({ id: schema.projects.id });
        const row = updated[0];
        if (row) {
          ctx.invalidateQueries();
          return { id: row.id };
        }
      }
      const inserted = await db
        .insert(schema.projects)
        .values(values)
        .returning({ id: schema.projects.id });
      const row = inserted[0];
      if (!row) throw new Error("Could not save the project. Try again.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteProject: defineAction({
    description: "Deletes one saved Roblox Shorts project by id.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.projects)
        .where(eq(schema.projects.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
