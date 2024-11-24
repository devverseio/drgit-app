// Extend the NodeJS namespace to include custom environment variables
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      readonly WEBHOOK_PROXY_URL: string;
      readonly APP_ID: string;
      readonly PORT: number;
      readonly PRIVATE_KEY: string;
      readonly WEBHOOK_SECRET: string;
      readonly NODE_ENV: 'production' | 'development';
      readonly GITHUB_CLIENT_ID: string;
      readonly GITHUB_CLIENT_SECRET: string;
      readonly OPEN_AI_KEY: string;
      readonly HASH_KEY: string;
      readonly EMAIL_USERNAME: string;
      readonly EMAIL_CLIENT_ID: string;
      readonly EMAIL_CLIENT_SECRET: string;
      readonly EMAIL_REFRESH_TOKEN: string;
      readonly EMAIL_ACCESS_TOKEN: string;
      readonly EMAIL_SMTP_HOST: string;
      readonly EMAIL_SMTP_PORT: number;
      readonly EMAIL_SMTP_SECURE: boolean;
      readonly REDIS_HOST: string;
      readonly REDIS_PORT: number;
      readonly REDIS_PASSWORD: string;
      readonly REDIS_DB: number;
      readonly REDIS_URL: string;
    }
  }
}

// Ensure the file is treated as a module
export {};
