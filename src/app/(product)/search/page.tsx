import type { Metadata } from 'next';
import { SearchPage } from '../../../components/search/SearchPage';

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search players and masterclasses on Path to Pro.',
};

export default async function Page({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const { category } = await searchParams;
  return <SearchPage initialCategory={category === 'players' ? 'players' : 'all'} />;
}
