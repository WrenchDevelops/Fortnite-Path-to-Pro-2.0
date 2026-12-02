'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type CatalogBreadcrumbContextValue = {
  pageLabel: string | null;
  setPageLabel: (label: string | null) => void;
};

const CatalogBreadcrumbContext = createContext<CatalogBreadcrumbContextValue>({
  pageLabel: null,
  setPageLabel: () => {},
});

export function CatalogBreadcrumbProvider({ children }: { children: ReactNode }) {
  const [pageLabel, setPageLabel] = useState<string | null>(null);
  return (
    <CatalogBreadcrumbContext.Provider value={{ pageLabel, setPageLabel }}>
      {children}
    </CatalogBreadcrumbContext.Provider>
  );
}

export function useCatalogBreadcrumbPageLabel() {
  return useContext(CatalogBreadcrumbContext).pageLabel;
}

/** Renders nothing; publishes the active page title to the catalog breadcrumb bar. */
export function CatalogBreadcrumbPageLabel({ label }: { label: string }) {
  const { setPageLabel } = useContext(CatalogBreadcrumbContext);
  useEffect(() => {
    setPageLabel(label);
    return () => setPageLabel(null);
  }, [label, setPageLabel]);
  return null;
}