import test from "node:test";
import assert from "node:assert/strict";
import { command } from "./engines.ts";
import { labels } from "./i18n.ts";

test("controls and errors follow the UI locale, defaulting to English", () => {
  assert.equal(labels("ru_RU").read, "Озвучить ответ");
  assert.equal(labels("ru-RU").stop, "Остановить озвучку");
  assert.equal(labels("en-GB").read, "Read aloud");
  assert.equal(labels("de").stop, "Stop reading");
  assert.notEqual(labels("ru").failed, labels("en").failed);
});

test("macOS and Linux select the requested language and pass file paths as arguments", () => {
  for (const [platform, lang, name] of [
    ["darwin", "en", "Samantha"], ["darwin", "ru", "Milena"],
    ["linux", "en", "en"], ["linux", "ru", "ru"],
  ]) {
    const { file, args } = command(platform, lang, "/a b/input", "/a b/output.wav");
    assert.equal(file, platform === "linux" ? "/usr/bin/espeak-ng" : "/usr/bin/say");
    assert.equal(args[args.indexOf("-v") + 1], name);
    assert.equal(args[args.indexOf("-f") + 1], "/a b/input");
    assert.ok(args.includes("/a b/output.wav"));
  }
});

test("PowerShell uses a fixed script, with paths carried separately", () => {
  const special = "It's a path $(1 + 1)";
  const ru = command("win32", "ru", special, "voice.wav");
  const en = command("win32", "en", "another.txt", "out.wav");
  assert.deepEqual(ru.args, en.args);
  assert.match(ru.file, /WindowsPowerShell.*powershell\.exe$/i);
  assert.equal(ru.env.VOICE_INPUT, special);
  assert.equal(ru.env.VOICE_LANG, "ru");
  assert.equal(en.env.VOICE_LANG, "en");
  assert.throws(() => command("aix", "en", "", ""));
});
