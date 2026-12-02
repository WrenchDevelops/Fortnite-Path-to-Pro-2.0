import { categories, type CategorySlug } from './categories';

export type MasterclassSlug = Exclude<CategorySlug, 'coaching'>;
export type Lesson = {
  id: string;
  title: string;
  type: 'video' | 'text';
  section?: string;
  summary?: string;
  duration?: string;
  durationSeconds?: number;
  thumbnail?: string;
  preview?: boolean;
};
export type Masterclass = { slug: MasterclassSlug; title: string; difficulty: string; description?: string; artwork?: string; lessons: Lesson[] };

/** Stable in-page target for a catalog lesson. Playback stays on the course page until access exists. */
export function lessonAnchor(id: string) {
  const safe = id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
  return safe ? `lesson-${safe}` : '';
}

// Only public presentation metadata belongs here; playback access must be verified on the server.
export const masterclasses: Masterclass[] = categories
  .filter((category): category is typeof categories[number] & { slug: MasterclassSlug } => category.slug !== 'coaching')
  .map((category) => ({ slug: category.slug, title: `${category.label} masterclass`, difficulty: category.label, lessons: [] }));


