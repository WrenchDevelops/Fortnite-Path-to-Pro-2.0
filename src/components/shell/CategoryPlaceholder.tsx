import type { CSSProperties } from 'react';
import type { Category } from '../../lib/categories';

export function CategoryPlaceholder({ category }: { category: Category }) {
  return (
    <div className="catalog-placeholder" style={{ '--category-color': `var(--category-${category.slug})` } as CSSProperties}>
      <h1 className="type-page catalog-placeholder__title">
        <span className="catalog-placeholder__mark" aria-hidden="true" />
        {category.label}
      </h1>
      <p className="catalog-placeholder__copy">Masterclasses in this category will show up here.</p>
    </div>
  );
}
