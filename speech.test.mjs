import test from "node:test";
import assert from "node:assert/strict";
import { prepare, play } from "./speech.ts";

test("clean link, code, directives and markup without losing the label", () => {
  const { parts, lang } = prepare("# **Привет**\n[Описание](https://example.net)\n~~~js\nsecret()\n~~~\n::inline-vis{file=\"demo\"}\nГотово!");
  assert.equal(lang, "ru");
  assert.equal(parts.join(" "), "Привет. Описание. Готово!");
  assert.deepEqual(prepare("~~~\ncode\n~~~").parts, []);
  assert.equal(prepare("Hello world").lang, "en");
});

test("bounded chunks preserve order and handle an unbroken word", () => {
  const text = "Слушаем длинный ответ. ".repeat(120).trim();
  const { parts } = prepare(text);
  assert.ok(parts[0].length <= 96);
  assert.ok(parts.every(p => p.length <= 160));
  assert.equal(parts.join(" "), text);
  const word = "Я".repeat(900);
  assert.equal(prepare(word).parts.join(""), word);
});

test("only a local matching voice is used, stopping prevents later chunks", async () => {
  const utterances = [];
  let stopped = 0;
  globalThis.window = { speechSynthesis: {
    getVoices: () => [{lang:"ru", localService:false}, {lang:"en", localService:true}, {lang:"ru_RU", localService:true}],
    speak: u => utterances.push(u),
    cancel: () => stopped++,
  }};
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  const controller = new AbortController();
  const task = play("Доброе утро! ".repeat(50), assert.fail, controller.signal);
  assert.equal(utterances.length, 1);
  assert.equal(utterances[0].lang, "ru_RU");
  utterances[0].onend();
  await Promise.resolve();
  assert.equal(utterances.length, 2);
  controller.abort();
  await task;
  assert.equal(utterances.length, 2);
  assert.equal(stopped, 1);
});

test("remote voice skipped, a late server response cannot play after stop", async () => {
  globalThis.window = { speechSynthesis: { getVoices: () => [{lang:"ru", localService:false}], speak: assert.fail } };
  let closed = 0, calls = 0;
  globalThis.AudioContext = class {
    resume() {}
    async close() { closed++; }
    decodeAudioData = assert.fail;
  };
  const controller = new AbortController();
  const reply = Promise.withResolvers();
  const task = play("Длинная фраза. ".repeat(80), (s, lang) => {
    assert.equal(lang, "ru");
    calls++;
    return reply.promise;
  }, controller.signal);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  controller.abort();
  reply.resolve("AA==");
  await assert.rejects(task, {name:"AbortError"});
  assert.equal(closed, 1);
  assert.equal(calls, 1);
});
