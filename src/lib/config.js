const rawPort = Number(process.env.PORT || 3000);
const PORT = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 3000;

function cleanUrl(value) {
  return String(value || "").replace(/\/+$/, "");
}

const base = cleanUrl(
  process.env.WEBAPP_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  process.env.PUBLIC_BASE_URL ||
  `http://localhost:${PORT}`
);

export const cfg = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "",
  MONGODB_URI: process.env.MONGODB_URI || "",
  WEBAPP_URL: cleanUrl(process.env.WEBAPP_URL || ""),
  PORT,
  PUBLIC_BASE_URL: cleanUrl(process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_BASE_URL || ""),
  MINI_APP_URL: base ? (base.endsWith("/app") ? base : `${base}/app`) : "",
  NODE_ENV: process.env.NODE_ENV || "development"
};

export function logEnvSanity(log) {
  log.info("config loaded", {
    telegramTokenSet: Boolean(cfg.TELEGRAM_BOT_TOKEN),
    mongoUriSet: Boolean(cfg.MONGODB_URI),
    webappUrlSet: Boolean(cfg.WEBAPP_URL || cfg.PUBLIC_BASE_URL),
    portConfigured: Boolean(cfg.PORT)
  });
}
