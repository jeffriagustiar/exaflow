export interface Env {
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_ISSUER: string;
  JWT_AUDIENCE: string;
  FIREBASE_PROJECT_ID: string;
  ENVIRONMENT: string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  CORS_ORIGINS?: string;
  PUBLIC_API_AUTH_ENABLED?: string;
}

export function createEnv(): Env {
  const required = [
    'JWT_SECRET',
    'JWT_ISSUER',
    'JWT_AUDIENCE',
    'FIREBASE_PROJECT_ID',
  ];

  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Environment variable ${key} tidak ditemukan.`);
    }
  }

  const databaseUrl = process.env.DATABASE_URL || '';
  if (!databaseUrl) {
    console.warn('⚠️  DATABASE_URL belum dikonfigurasi. Endpoint database akan error.');
  }

  return {
    DATABASE_URL: databaseUrl,
    JWT_SECRET: process.env.JWT_SECRET!,
    JWT_ISSUER: process.env.JWT_ISSUER ?? 'exaflow-api',
    JWT_AUDIENCE: process.env.JWT_AUDIENCE ?? 'exaflow-clients',
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID!,
    ENVIRONMENT: process.env.ENVIRONMENT ?? 'development',
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    CORS_ORIGINS: process.env.CORS_ORIGINS,
    PUBLIC_API_AUTH_ENABLED: process.env.PUBLIC_API_AUTH_ENABLED ?? 'true',
  };
}
