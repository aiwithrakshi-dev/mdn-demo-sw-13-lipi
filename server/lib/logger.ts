import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      "password",
      "passwordHash",
      "name",
      "phone",
      "address",
      "abhaNumber",
      "allergies",
      "transcript",
      "text",
      "sections",
      "items",
    ],
    censor: "[REDACTED]",
  },
});
