import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const row = z.object({
  label: z.string(),
  v: z.number(),
  lo: z.number().optional(),
  hi: z.number().optional(),
  mark: z.boolean().optional(),
});

const work = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/work' }),
  schema: z.object({
    title: z.string(),
    order: z.number(),
    kicker: z.string(),
    summary: z.string(),
    otherWay: z.string(),
    home: z.string(),
    homeOther: z.string(),
    caveat: z.string(),
    kind: z.enum(['project', 'hackathon']).default('project'),
    repo: z.string().url().optional(),
    private: z.boolean().default(false),
    credit: z.string().optional(),
    stack: z.array(z.string()),
    plot: z.object({
      title: z.string(),
      note: z.string(),
      min: z.number(),
      max: z.number(),
      digits: z.number().default(3),
      better: z.enum(['higher', 'lower']).default('higher'),
      rows: z.array(row),
    }),
  }),
});

export const collections = { work };
