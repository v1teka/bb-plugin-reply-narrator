import { labels } from "./i18n.ts";
import { useEffect, useSyncExternalStore } from "react";
import { definePluginApp, experimental_MESSAGE_ACTION_GROUPS, useRpc } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import type { rpcContract } from "./server";
import { EmptyReply, play, type Synthesize } from "./speech.ts";

type Session = { thread: string; id: string; controller: AbortController };
let current: Session | undefined;
const listeners = new Set<() => void>();
const views = new Map<string, number>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function snapshot() { return current; }
function update(next?: Session) {
  current = next;
  for (const listener of listeners) listener();
}
function stop() {
  current?.controller.abort();
  update();
}
async function toggle(thread: string, id: string, text: string, synthesize: Synthesize) {
  const same = current?.thread === thread && current.id === id;
  stop();
  if (same) return;
  const session = { thread, id, controller: new AbortController() };
  update(session);
  try {
    await play(text, synthesize, session.controller.signal);
  } catch (error) {
    if (current === session) {
      toast.error(error instanceof EmptyReply ? labels().empty : labels().failed);
    }
  } finally {
    if (current === session) update();
  }
}

function usePlayer({ threadId }: { threadId: string }) {
  const rpc = useRpc<typeof rpcContract>();
  const session = useSyncExternalStore(subscribe, snapshot);
  useEffect(() => {
    // Some browsers populate the voice list asynchronously after the first query.
    // This does not start speech or send message text anywhere.
    try { window.speechSynthesis?.getVoices(); } catch { /* Webview without speech. */ }
    views.set(threadId, (views.get(threadId) ?? 0) + 1);
    return () => {
      const remaining = (views.get(threadId) ?? 1) - 1;
      if (remaining) views.set(threadId, remaining);
      else {
        views.delete(threadId);
        if (current?.thread === threadId) stop();
      }
    };
  }, [threadId]);
  return { rpc, session };
}

export default definePluginApp(app => {
  app.slots.messageAction<ReturnType<typeof usePlayer>>({
    id: "speak",
    title: labels().read,
    icon: "reply-narrator/speaker",
    experimental_placement: "inline",
    experimental_group: experimental_MESSAGE_ACTION_GROUPS.copy,
    experimental_order: 21,
    experimental_useData: usePlayer,
    experimental_item({ message, data }) {
      if (message.role !== "assistant" || !message.experimental_settled || !message.text.trim()) return null;
      const { id, threadId } = message;
      const active = data.session?.thread === threadId && data.session.id === id;
      return {
        label: active ? labels().stop : labels().read,
        icon: active ? "reply-narrator/stop" : "reply-narrator/speaker",
        run: () => toggle(threadId, id, message.text, async (text, lang) =>
          (await data.rpc.call("synthesize", { text, lang })).wav),
      };
    },
  });
});
