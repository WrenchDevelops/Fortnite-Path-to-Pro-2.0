import { CategoryRoute, categoryMetadata } from '../category-route';

export const metadata = categoryMetadata('intermediate');
export const dynamic = 'force-dynamic';

export default function IntermediatePage() {
  return <CategoryRoute slug="intermediate" />;
}

