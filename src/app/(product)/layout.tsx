import type { ReactNode } from 'react';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/sora/wght.css';
import '../../styles/tokens.css';
import '../../styles/globals.css';
import '../../styles/components.css';
import { ProductShell } from '../../components/shell/ProductShell';
import '../onboarding/onboarding-page.css';
import './settings/settings.css';
import './app-shell.css';
import './trio/trio.css';

export default function ProductLayout({ children }: { children: ReactNode }) {
  return <ProductShell>{children}</ProductShell>;
}

