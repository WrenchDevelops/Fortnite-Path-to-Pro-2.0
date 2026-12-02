'use client';

import { useEffect } from 'react';
import { toolkitPath } from './shared';

export function LegacyToolkitHash({ sections }: { sections: string[] }) {
  useEffect(() => {
    const { hash, search } = window.location;
    const slug = hash.slice(1);
    if (sections.includes(slug)) window.location.replace(`${toolkitPath(slug)}${search}`);
  }, [sections]);

  return null;
}
