import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Astro parses unquoted YAML timestamps as Dates. Keep the written clock time for sorting and display.
const blogTimestamp = z.union([
  z.string(),
  z.date().transform(date => date.toISOString().slice(0, 19).replace("T", " ")),
]);

export const collections = {
  blog: defineCollection({
    loader: glob({ base: "./blog", pattern: "*.md" }),
    schema: z.object({
      category: z.string(),
      cover: z.string().regex(/^\/(?!\/)[^?#]+$/).optional(),
      created: blogTimestamp,
      is_publish: z.boolean().default(true),
      modified: blogTimestamp.optional(),
      password: z.object({
        pass: z.string().min(1),
        hint: z.string().optional(),
      }).strict().optional(),
      preferred_style: z.object({
        font: z.enum(["sans", "serif"]).optional(),
      }).optional(),
      tags: z.array(z.string()),
      title: z.string(),
    }),
  }),
};
