const translations = {
  en: {
    read: "Read aloud",
    stop: "Stop reading",
    empty: "This reply has no readable text.",
    failed: "Playback failed. Check browser audio permissions and install a matching local voice on your device or BB server.",
  },
  ru: {
    read: "Озвучить ответ",
    stop: "Остановить озвучку",
    empty: "В ответе нет текста для чтения.",
    failed: "Не удалось озвучить ответ. Проверьте разрешения браузера на звук и наличие голоса нужного языка на устройстве или сервере BB.",
  },
};

export function labels(locale = globalThis.navigator?.language ?? "en") {
  return /^ru(?:[-_]|$)/i.test(locale) ? translations.ru : translations.en;
}
