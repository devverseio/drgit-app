export const envs = {
  openAiKey: process.env.OPEN_AI_KEY,
  hashKey: process.env.HASH_KEY,
  nodeEnv: process.env.NODE_ENV,
  mail: {
    username: process.env.EMAIL_USERNAME,
    clientId: process.env.EMAIL_CLIENT_ID,
    clientSecret: process.env.EMAIL_CLIENT_SECRET,
    refreshToken: process.env.EMAIL_REFRESH_TOKEN,
    accessToken: process.env.EMAIL_ACCESS_TOKEN,
    smtp: {
      host: process.env.EMAIL_SMTP_HOST,
      port: process.env.EMAIL_SMTP_PORT,
      secure: process.env.EMAIL_SMTP_SECURE
    }
  }
};
