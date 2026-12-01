import { config as loadDotenv } from 'dotenv';
import { resolve } from 'node:path';

export interface ApiEnv {
  databaseUrl: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  accessTokenTtlSec: number;
  refreshTokenTtlDays: number;
  port: number;
  corsOrigins: string[];
  isProduction: boolean;
}

let cached: ApiEnv | null = null;

export function env(): ApiEnv {
  if (cached) {
    return cached;
  }
  loadDotenv();
  loadDotenv({ path: resolve(process.cwd(), 'apps/api/.env') });

  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.includes('change-me'))) {
    throw new Error('JWT_ACCESS_SECRET must be set to a strong value in production');
  }

  cached = {
    databaseUrl: process.env.DATABASE_URL ?? 'postgresql://finance:finance@localhost:5432/finance_dashboard',
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me',
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-me',
    accessTokenTtlSec: Number(process.env.ACCESS_TOKEN_TTL ?? 900),
    refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 14),
    port: Number(process.env.PORT ?? 3000),
    corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:4200').split(',').map((o) => o.trim()),
    isProduction,
  };
  return cached;
}

export function resetEnvCacheForTests(): void {
  cached = null;
}
