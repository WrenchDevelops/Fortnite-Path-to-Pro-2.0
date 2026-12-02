import type { Metadata } from 'next';
import { MasterclassPage } from '../../../components/masterclass/MasterclassPage';
import { CategoryPlaceholder } from '../../../components/shell/CategoryPlaceholder';
import { categories, type CategorySlug } from '../../../lib/categories';
import { coachingPage } from '../../../lib/masterclass-catalog';
import { masterclasses } from '../../../lib/masterclasses';
import { getCoursePage } from '../../../lib/masterclasses-server';

export function categoryMetadata(slug: CategorySlug): Metadata {
  const category = categories.find((item) => item.slug === slug)!;
  return { title: category.label, description: `${category.label} on Path to Pro.` };
}

export async function CategoryRoute({ slug }: { slug: CategorySlug }) {
  if (slug === 'coaching') return <MasterclassPage course={coachingPage()} />;
  const category = categories.find((item) => item.slug === slug)!;
  const fallback = masterclasses.find((item) => item.slug === slug);
  return fallback ? <MasterclassPage course={await getCoursePage(fallback)} /> : <CategoryPlaceholder category={category} />;
}


