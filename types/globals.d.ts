// Extend the NodeJS namespace to include custom environment variables
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      readonly WEBHOOK_PROXY_URL: string;
      readonly APP_ID: string;
      readonly PORT: number;
      readonly PRIVATE_KEY: string;
      readonly WEBHOOK_SECRET: string;
      readonly GITHUB_CLIENT_ID: string;
      readonly GITHUB_CLIENT_SECRET: string;
      readonly OPEN_AI_KEY: string;
      readonly HASH_KEY: string;
    }
  }
}

// Ensure the file is treated as a module
export {};
