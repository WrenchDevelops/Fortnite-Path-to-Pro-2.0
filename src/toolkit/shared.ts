export const toolkitRoot = '/design-system';
export const toolkitPath = (slug: string) => slug ? `${toolkitRoot}/${slug}` : toolkitRoot;
export const sizeTokens = ['height-button-small', 'height-button', 'height-button-large'] as const;
