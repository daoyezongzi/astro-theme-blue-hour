import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    uid: z.string().regex(/^[a-z0-9-]+$/),
    permalink: z.string().startsWith('/').endsWith('/'),
    section: z.enum(['writing', 'lab']),
    kind: z.enum(['article', 'spark']).default('article'),
    draft: z.boolean().default(false),
    description: z.string(),
    attribution: z.string().optional(),
    title: z.string(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
    updated: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/).optional(),
    categories: z.array(z.enum(['文学', '哲学', '诗歌', '研究', '技术', '开发'])).length(1),
    tags: z.array(z.string()),
  }),
});

const topics = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/topics' }),
  schema: z.object({
    uid: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string(),
    description: z.string(),
    date: z.string(),
    draft: z.boolean().default(false),
    questions: z.array(z.string()),
    members: z.array(z.object({ post: z.string(), reason: z.string() })),
  }),
});

export const collections = { posts, topics };
