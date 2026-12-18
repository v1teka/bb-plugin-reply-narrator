import { win32 } from "node:path";
import type { Language } from "./speech.ts";

// The script is constant. Neither message text nor paths are PowerShell source.
const windowsSpeech = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$speech = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $voice = $speech.GetInstalledVoices() | Where-Object {
    $_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq $env:VOICE_LANG
  } | Select-Object -First 1
  if (!$voice) { throw 'Matching Windows speech voice unavailable' }
  $speech.SelectVoice($voice.VoiceInfo.Name)
  $speech.Rate = 1
  $speech.SetOutputToWaveFile($env:VOICE_OUTPUT)
  $speech.Speak([System.IO.File]::ReadAllText($env:VOICE_INPUT))
} finally {
  $speech.Dispose()
}
`;

export function command(platform: NodeJS.Platform, lang: Language, input: string, output: string) {
  switch (platform) {
    case "darwin":
      return {
        file: "/usr/bin/say",
        args: ["-v", lang === "ru" ? "Milena" : "Samantha", "-r", "200",
          "-o", output, "--data-format=LEI16@22050", "-f", input],
      };
    case "linux":
      return {
        file: "/usr/bin/espeak-ng",
        args: ["-v", lang, "-s", "175", "-b", "1", "-w", output, "-f", input],
      };
    case "win32":
      return {
        file: win32.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
        args: ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", windowsSpeech],
        env: { ...process.env, VOICE_LANG: lang, VOICE_INPUT: input, VOICE_OUTPUT: output },
      };
    default:
      throw new Error("No server voice engine on this platform");
  }
}
