import { CategoryRoute, categoryMetadata } from '../category-route';

export const metadata = categoryMetadata('beginner');
export const dynamic = 'force-dynamic';

export default function BeginnerPage() {
  return <CategoryRoute slug="beginner" />;
}

