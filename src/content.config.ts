import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    /* Article corrigé après publication : nouvelle vignette sous une nouvelle URL. */
    vignetteVersion: z.number().int().min(2).optional(),
    heroImage: z.string().optional(),
    category: z.enum([
      'pokemon',
      'magic',
      'one-piece',
      'yugioh',
      'lorcana',
      'dragon-ball',
      'star-wars',
      'guide',
      'actualite',
      'strategie',
    ]),
    tags: z.array(z.string()).default([]),
    author: z.string().default('Cards Trading'),
    draft: z.boolean().default(false),
    /* Force l'encart de fin d'article quand le classement automatique
       (scripts/lib/appel-waitlist.mjs) se trompe de type. */
    appel: z.enum(['debutant', 'valeur', 'joueur', 'sortie', 'general']).optional(),
  }),
});

export const collections = { blog };
