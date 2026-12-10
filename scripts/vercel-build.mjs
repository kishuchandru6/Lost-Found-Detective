import { execSync } from 'node:child_process';

const resolvedDatabaseUrl =
  process.env.DATABASE_URL?.trim() ||
  process.env.POSTGRES_PRISMA_URL?.trim() ||
  process.env.PRISMA_DATABASE_URL?.trim() ||
  process.env.POSTGRES_URL?.trim() ||
  process.env.NEON_DATABASE_URL?.trim() ||
  '';

const env = {
  ...process.env,
  ...(resolvedDatabaseUrl ? { DATABASE_URL: resolvedDatabaseUrl } : {}),
};

console.log('[vercel-build] Generating Prisma Client...');
execSync('npx prisma generate', { stdio: 'inherit', env });

if (resolvedDatabaseUrl) {
  console.log('[vercel-build] Database URL detected. Pushing Prisma schema...');
  execSync('npx prisma db push --skip-generate', { stdio: 'inherit', env });
} else {
  console.warn(
    '[vercel-build] Warning: DATABASE_URL is not set. Skipping "prisma db push" during build. Configure DATABASE_URL (PostgreSQL) in Vercel Environment Variables so the app can connect at runtime.'
  );
}

console.log('[vercel-build] Running Next.js production build...');
execSync('npx next build', { stdio: 'inherit', env });
