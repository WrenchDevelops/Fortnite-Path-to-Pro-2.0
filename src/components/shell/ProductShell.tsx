'use client';
import { usePathname } from 'next/navigation';
import { AppShell } from './AppShell';
import type { ReactNode } from 'react';
export function ProductShell({children}:{children:ReactNode}) { const path = usePathname(); return <AppShell compact={path.startsWith('/settings')}>{children}</AppShell>; }
