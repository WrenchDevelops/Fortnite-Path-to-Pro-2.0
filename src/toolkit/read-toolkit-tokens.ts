import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function readToolkitTokens() {
  const css = await readFile(join(process.cwd(), 'src/styles/tokens.css'), 'utf8');
  const root = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? '';
  return Object.fromEntries(
    Array.from(root.matchAll(/--([\w-]+):\s*([^;]+);/g), ([, name, value]) => [name, value.trim()]),
  );
}
