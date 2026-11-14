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

type EmailConfig = {
  resendApiKey: string | undefined;
  resendFromAddress: string | undefined;
  appBaseUrl: string | undefined;
};

type AdminConfig = {
  emails: string[];
};

export class Config {
  api: APIConfig;
  dbConfig: DBConfig;
  session: SessionConfig;
  email: EmailConfig;
  admin: AdminConfig;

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

    this.email = {
      resendApiKey: process.env.RESEND_API_KEY,
      resendFromAddress: process.env.RESEND_FROM_ADDRESS,
      appBaseUrl:
        process.env.APP_BASE_URL ??
        (this.api.platform === "prod"
          ? undefined
          : `http://localhost:${this.api.port}`),
    };

    this.admin = {
      emails: (process.env.ADMIN_EMAILS ?? "")
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    };
  }
}

export const config = new Config();