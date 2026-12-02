import { redirect } from 'next/navigation';
import { toolkitRoot } from '../toolkit/shared';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(await searchParams)) {
    for (const entry of Array.isArray(value) ? value : [value]) {
      if (entry !== undefined) query.append(name, entry);
    }
  }

  redirect(query.size ? `${toolkitRoot}?${query}` : toolkitRoot);
}
