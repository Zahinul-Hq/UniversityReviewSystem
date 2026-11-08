import type { MigrationConfig } from "drizzle-orm/migrator";
process.loadEnvFile('./.env');

export function envOrThrow(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

type APIConfig = {
  fileserverHits: number;
  port: number;
  platform: string;
};

type SessionConfig = {
  secret: string;
  name: string;
  maxAge: number;
};

const migrationConfig: MigrationConfig = {
  migrationsFolder: "./src/db/migrations",
};

type DBConfig = {
  dbURL: string;
  migrationConfig: MigrationConfig;
};

export class Config {
  api: APIConfig;
  dbConfig: DBConfig;
  session: SessionConfig;

  constructor() {
    this.api = {
      fileserverHits: 0,
      port: parseInt(envOrThrow("PORT"), 10),
      platform: envOrThrow("PLATFORM"),
    };

    this.dbConfig = {
      dbURL: envOrThrow("DB_URL"),
      migrationConfig,
    };

    this.session = {
      secret: envOrThrow("SESSION_SECRET"),
      name: envOrThrow("SESSION_NAME"),
      maxAge: parseInt(envOrThrow("SESSION_MAX_AGE"), 10),
    };
  }
}

export const config = new Config();