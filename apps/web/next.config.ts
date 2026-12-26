import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from 'next/constants';
import identity from '../../packages/shared/src/identity.json';
import { identityProblems } from '../../packages/shared/src/identityCheck';

const config: NextConfig = {
  transpilePackages: ['@aura/shared'],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

/** A real site must neither build nor start with a made-up support address. Local work and CI say so on purpose. */
export function checkIdentity(phase: string, env: Record<string, string | undefined>, who = identity) {
  const problems = identityProblems(who);
  if ((phase === PHASE_PRODUCTION_BUILD || phase === PHASE_PRODUCTION_SERVER) && problems.length && env.ALLOW_PLACEHOLDER_IDENTITY !== '1') {
    throw new Error(
      `Fill in packages/shared/src/identity.json before building: ${problems.join(', ')}. For local work set ALLOW_PLACEHOLDER_IDENTITY=1.`,
    );
  }
}

export default (phase: string) => {
  // `next typegen` reads this file too, and only writes types.
  if (!process.argv.includes('typegen')) checkIdentity(phase, process.env);
  return config;
};
