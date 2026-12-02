import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/sora/wght.css';
import '../../styles/tokens.css';
import '../../styles/globals.css';
import '../../styles/components.css';
import '../../toolkit/design-kit.css';
import '../../toolkit/container-specimens.css';
import { readToolkitTokens } from '../../toolkit/read-toolkit-tokens';

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: (await readToolkitTokens())['color-background'] };
}

export default function ToolkitLayout({ children }: { children: ReactNode }) {
  return children;
}
