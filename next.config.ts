import type { NextConfig } from 'next';

const defaultR2PublicUrl = 'https://pub-12e63c93dbd64b34bd295ff3bf7b338d.r2.dev';
const r2ImageHosts = new Set(['pub-12e63c93dbd64b34bd295ff3bf7b338d.r2.dev']);
try {
  r2ImageHosts.add(new URL(process.env.NEXT_PUBLIC_R2_PUBLIC_URL || defaultR2PublicUrl).hostname);
} catch {
  // Invalid public asset URLs should not prevent the application from starting.
}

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
    remotePatterns: [
      { protocol: 'https', hostname: 'assets.fortnitepathtopro.com' },
      ...Array.from(r2ImageHosts, hostname => ({ protocol: 'https' as const, hostname })),
    ],
  },
  async headers() {
    const contentSecurityPolicy = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'self'",
      "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''} https://js.stripe.com https://www.youtube.com https://www.youtube-nocookie.com`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://assets.fortnitepathtopro.com https://*.r2.dev https://cdn.discordapp.com https://img.youtube.com https://www.google.com https://*.googleusercontent.com https://img.metafy.gg",
      "font-src 'self' data:",
      "media-src 'self' blob: https://assets.fortnitepathtopro.com https://*.r2.dev https://*.stripe.com https://www.youtube.com https://www.youtube-nocookie.com",
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.stripe.com https://*.stripe.com https://assets.fortnitepathtopro.com https://*.r2.dev",
      "frame-src https://js.stripe.com https://hooks.stripe.com https://www.youtube.com https://www.youtube-nocookie.com https://*.firebaseapp.com https://accounts.google.com https://www.google.com https://gapless.gg",
      "upgrade-insecure-requests",
    ].join('; ');
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
      ],
    }];
  },
};

export default config;

