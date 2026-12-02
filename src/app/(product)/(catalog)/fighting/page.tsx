import { CategoryRoute, categoryMetadata } from '../category-route';

export const metadata = categoryMetadata('fighting');
export const dynamic = 'force-dynamic';

export default function FightingPage() {
  return <CategoryRoute slug="fighting" />;
}

