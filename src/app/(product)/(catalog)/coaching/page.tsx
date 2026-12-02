import { CategoryRoute, categoryMetadata } from '../category-route';

export const metadata = categoryMetadata('coaching');

export default function CoachingPage() {
  return <CategoryRoute slug="coaching" />;
}
