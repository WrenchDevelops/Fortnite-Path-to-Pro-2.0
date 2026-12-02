export const categories = [
  { slug: 'beginner', label: 'Beginner', href: '/beginner', isNew: true },
  { slug: 'intermediate', label: 'Intermediate', href: '/intermediate', isNew: true },
  { slug: 'advanced', label: 'Advanced', href: '/advanced', isNew: true },
  { slug: 'fighting', label: 'Fighting', href: '/fighting', isNew: false },
  { slug: 'coaching', label: 'Coaching', href: '/coaching', isNew: false },
] as const;

export type Category = (typeof categories)[number];
export type CategorySlug = Category['slug'];
