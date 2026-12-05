import type { NextConfig } from 'next';

const config: NextConfig = {
  ...(process.env.NEXT_TEST_DIST_DIR ? { distDir: process.env.NEXT_TEST_DIST_DIR } : {}),
  serverExternalPackages: ['@huggingface/transformers', 'onnxruntime-node', 'firebase-admin'],
  devIndicators: false,
  agentRules: false,
  outputFileTracingIncludes: {
    '/': ['./src/styles/tokens.css'],
    '/api/search': ['./models/Xenova/all-MiniLM-L6-v2/**/*', './node_modules/onnxruntime-node/package.json', './node_modules/onnxruntime-node/dist/**/*', './node_modules/onnxruntime-node/bin/napi-v6/linux/x64/**/*', './node_modules/onnxruntime-common/**/*'],
    '/design-system': ['./src/styles/tokens.css'],
    '/design-system/[[...slug]]': ['./src/styles/tokens.css'],
    '/profile/[username]': ['./src/styles/tokens.css'],
    '/profile/[username]/image': ['./src/assets/fonts/*.ttf', './public/profile-avatar-ring.png'],
    '/profile/[username]/avatar': ['./public/profile-avatar-ring.png'],
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'assets.fortnitepathtopro.com' }],
  },
};

export default config;

