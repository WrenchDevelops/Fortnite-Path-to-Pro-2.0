'use client';

import { createContext, useContext, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';

const InitialTokens = createContext<Record<string, string>>({});
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function ToolkitTokens({ initial, children }: { initial: Record<string, string>; children: ReactNode }) {
  return <InitialTokens.Provider value={initial}>{children}</InitialTokens.Provider>;
}

export function useToolkitTokens() {
  const initial = useContext(InitialTokens);
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const styles = hydrated ? getComputedStyle(document.documentElement) : null;

  function token(name: string) {
    const authored = initial[name] ?? '';
    const value = styles?.getPropertyValue(`--${name}`).trim() ?? authored;

    // CSS compilation can normalize the spelling of an equivalent color or duration.
    if (authored.startsWith('#') && value.toLowerCase() === authored.toLowerCase()) return authored;
    if (authored.endsWith('ms') && value.endsWith('s') && !value.endsWith('ms')) {
      return `${Math.round(parseFloat(value) * 1000)}ms`;
    }
    return value;
  }

  function pixels(name: string) {
    const value = token(name);
    if (!value.endsWith('rem')) return value;
    const rootSize = styles ? parseFloat(styles.fontSize) : 16;
    return `${parseFloat(value) * rootSize}px`;
  }

  return { token, pixels };
}

export function TokenValues({ names, pixels = false }: { names: readonly string[]; pixels?: boolean }) {
  const read = useToolkitTokens();
  return names.map(pixels ? read.pixels : read.token).join(' / ');
}
