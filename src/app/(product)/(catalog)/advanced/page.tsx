import { CategoryRoute, categoryMetadata } from '../category-route';

export const metadata = categoryMetadata('advanced');
export const dynamic = 'force-dynamic';

export default function AdvancedPage() {
  return <CategoryRoute slug="advanced" />;
}

