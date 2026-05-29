export function getTelegram() {
  return window?.Telegram?.WebApp || null;
}

export function initTelegram() {
  const tg = getTelegram();
  try {
    tg?.ready?.();
    tg?.expand?.();
    tg?.disableVerticalSwipes?.();
  } catch {}
  return tg;
}

export function initData() {
  return getTelegram()?.initData || "";
}

export function theme() {
  const params = getTelegram()?.themeParams || {};
  return {
    bg: params.bg_color || "#0f172a",
    text: params.text_color || "#f8fafc",
    hint: params.hint_color || "#94a3b8",
    button: params.button_color || "#22c55e",
    buttonText: params.button_text_color || "#052e16",
    card: params.secondary_bg_color || "#111827"
  };
}

export function haptic(type = "light") {
  const h = getTelegram()?.HapticFeedback;
  try {
    if (["success", "warning", "error"].includes(type)) h?.notificationOccurred?.(type);
    else h?.impactOccurred?.(type);
  } catch {}
}
