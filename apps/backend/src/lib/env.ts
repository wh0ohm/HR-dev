export const env = {
  DATABASE_URL: process.env.DATABASE_URL!,
  REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
  JWT_SECRET: process.env.JWT_SECRET!,
  MICROSOFT_CLIENT_ID: process.env.MICROSOFT_CLIENT_ID!,
  MICROSOFT_CLIENT_SECRET: process.env.MICROSOFT_CLIENT_SECRET!,
  MICROSOFT_TENANT_ID: process.env.MICROSOFT_TENANT_ID ?? 'common',
  APP_URL: process.env.APP_URL ?? 'http://localhost:5200',
  API_URL: process.env.API_URL ?? 'http://localhost:3000',
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  RESEND_API_KEY: process.env.RESEND_API_KEY ?? '',
  FROM_EMAIL: process.env.FROM_EMAIL ?? 'no-reply@company.co.th',
  COMPANY_DOMAIN: '@company.co.th',
  JWT_TTL: 60 * 60, // 60 minutes in seconds
  MAX_FAILED_ATTEMPTS: 5,
}
