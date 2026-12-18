import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { command } from "./engines.ts";
import { z } from "zod";

const exec = promisify(execFile);
export const rpcContract = defineRpcContract({
  synthesize: {
    input: z.object({ text: z.string().trim().min(1).max(180), lang: z.enum(["ru", "en"]) }),
    output: z.object({ wav: z.string().min(1).max(3000000) }),
  },
});

export default function plugin(bb: BbPluginApi) {
  const lifetime = new AbortController();
  bb.onDispose(() => lifetime.abort());
  let active = 0;
  bb.rpc.register(rpcContract, {
    async synthesize({ text, lang }) {
      if (active >= 4) throw new Error("Voice engine busy");
      active++;
      let dir: string | undefined;
      try {
        dir = await mkdtemp(join(tmpdir(), "bb-read-aloud-"));
        const input = join(dir, "text.txt");
        const output = join(dir, "speech.wav");
        // Keep private text out of argv and strip embedded speech commands.
        await writeFile(input, text.replace(/[\[\]\x00-\x1f]/g, " "), { mode: 0o600 });
        const engine = command(process.platform, lang, input, output);
        await exec(engine.file, engine.args, {
          env: engine.env, windowsHide: true, timeout: 12000, signal: lifetime.signal,
        });
        const audio = await readFile(output);
        if (audio.length < 512 || audio.length > 2250000 || audio.toString("ascii", 0, 4) !== "RIFF") {
          throw new Error("Voice engine returned no audio");
        }
        return { wav: audio.toString("base64") };
      } finally {
        active--;
        if (dir) await rm(dir, { recursive: true, force: true });
      }
    },
  });
}
