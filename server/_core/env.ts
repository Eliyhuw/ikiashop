export const ENV = {
  cookieSecret: process.env.SESSION_SECRET ?? process.env.LEGACY_SESSION_SECRET ?? "",
  isProduction: process.env.NODE_ENV === "production",
};
