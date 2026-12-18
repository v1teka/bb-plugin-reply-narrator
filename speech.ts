export type Language = "ru" | "en";
export class EmptyReply extends Error {}
export type Synthesize = (text: string, lang: Language) => Promise<string>;

export function prepare(input: string) {
  const text = input
    .replace(/^\s*(\x60{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^\s*\1\s*$|(?![\s\S]))/gm, " ")
    .replace(/^::[\w-]+\{.*\}$/gm, " ")
    .replace(/!?\[([^\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g, "$1")
    .replace(/https?:\/\/[^\s<>]+/g, " ")
    .replace(/^\s*(?:#{1,6}|>|[-+*])\s+/gm, "")
    .replace(/^[ |:-]*-{3,}[ |:-]*$/gm, "")
    .replace(/[*_\x60~|]/g, " ")
    .replace(/\n+/g, ". ")
    .replace(/\s+([.!?,:])/g, "$1")
    .replace(/([.?!,:])\.+/g, "$1")
    .replace(/\s+/g, " ").trim();
  const lang: Language = /[а-яё]/i.test(text) ? "ru" : "en";
  const parts: string[] = [];
  if (!/[\p{L}\d]/u.test(text)) return { parts, lang };
  let rest = text;
  while (rest) {
    const limit = parts.length ? 160 : 96;
    let end = rest.length;
    if (end > limit) {
      const prefix = rest.slice(0, limit + 1);
      const boundary = Math.max(...Array.from(prefix.matchAll(/[.!?;:]\s/g), m => m.index! + 1));
      end = boundary >= limit / 2 ? boundary : prefix.lastIndexOf(" ");
      if (end < 1) end = limit;
      if (/[\uD800-\uDBFF]/.test(rest[end - 1])) end--;
    }
    const part = rest.slice(0, end).trim();
    if (/[\p{L}\d]/u.test(part)) parts.push(part);
    rest = rest.slice(end).trimStart();
  }
  return { parts, lang };
}

function localVoice(lang: Language) {
  const voices = window.speechSynthesis?.getVoices().filter(v =>
    v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === lang);
  return voices?.find(v => v.default) ?? voices?.[0];
}

function speakPart(text: string, voice: SpeechSynthesisVoice, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice.lang;
    utterance.voice = voice;
    utterance.rate = 1.1;
    const finish = (error?: Error) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      utterance.onend = utterance.onerror = utterance.onstart = null;
      if (error) reject(error);
      else resolve();
    };
    const cancel = () => {
      finish();
      window.speechSynthesis.cancel();
    };
    const timeout = () => {
      finish(new Error("Voice timed out"));
      window.speechSynthesis.cancel();
    };
    let timer = setTimeout(timeout, 3000);
    utterance.onstart = () => {
      clearTimeout(timer);
      timer = setTimeout(timeout, 90000);
    };
    utterance.onend = () => finish();
    utterance.onerror = () => finish(new Error("Voice unavailable"));
    signal.addEventListener("abort", cancel, { once: true });
    try { window.speechSynthesis.speak(utterance); }
    catch { finish(new Error("Speech unavailable")); }
  });
}

// Keep just one request ahead of playback. A stopped session drops late replies.
async function playFromServer(parts: string[], lang: Language, synthesize: Synthesize, signal: AbortSignal) {
  const ctx = new AudioContext();
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    void ctx.close().catch(() => {});
  };
  signal.addEventListener("abort", close, { once: true });
  const load = async (part: string) => {
    const wav = await synthesize(part, lang);
    signal.throwIfAborted();
    return ctx.decodeAudioData(Uint8Array.from(atob(wav), c => c.charCodeAt(0)).buffer);
  };
  try {
    // Unlock playback inside the click handler on touch devices.
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        ctx.resume(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Playback blocked")), 3000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    signal.throwIfAborted();
    let buffer = await load(parts[0]);
    for (let i = 0; i < parts.length; i++) {
      signal.throwIfAborted();
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      const ended = new Promise<void>(resolve => {
        const done = () => {
          signal.removeEventListener("abort", done);
          resolve();
        };
        source.onended = done;
        signal.addEventListener("abort", done, { once: true });
      });
      source.start();
      const next = parts[i + 1];
      if (!next) return await ended;
      const [result] = await Promise.all([load(next).catch(() => null), ended]);
      if (!result) throw new Error("Could not load the next segment");
      buffer = result;
    }
  } finally {
    signal.removeEventListener("abort", close);
    close();
  }
}

export async function play(text: string, synthesize: Synthesize, signal: AbortSignal) {
  const { parts, lang } = prepare(text);
  if (!parts.length) throw new EmptyReply();
  let voice: SpeechSynthesisVoice | undefined;
  try { voice = localVoice(lang); } catch { /* No speech API in this webview. */ }
  for (let i = 0; i < parts.length && !signal.aborted; i++) {
    if (voice) {
      try {
        await speakPart(parts[i], voice, signal);
        continue;
      } catch {
        if (signal.aborted) return;
      }
    }
    return playFromServer(parts.slice(i), lang, synthesize, signal);
  }
}
