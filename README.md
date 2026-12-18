# Reply Narrator

Listen to completed assistant replies in BB. Use **Read aloud** beside Copy, then **Stop reading** to stop. Starting another reply switches playback. Narrow screens may put the control in the overflow menu.

![Read aloud in the BB message actions](screenshots/read.png)

## Install

Requires BB 0.52 or later with plugin SDK 0.6.255 or later. Look for **Reply Narrator** in the BB Community marketplace or install a release from GitHub.

```sh
bb plugin install 'git:https://github.com/v1teka/bb-plugin-reply-narrator.git@v0.2.0'
```

## Voices and privacy

The BB web interface uses the Web Speech API when a matching voice reports [localService](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService). A Russian browser locale selects Russian controls. Other locales use English. The message determines the voice independently. Russian letters select Russian for the whole reply, otherwise it uses English. Mixed-language text may have an accent.

Speech starts on click. If local playback fails or no matching voice is available, the plugin sends short sections over BB RPC to the machine running the BB server. A voice on that machine creates a WAV file for playback through the browser's Web Audio API. The server removes temporary files after each request. No separate speech account, API key or cloud TTS provider is involved.

| BB server | Fallback requirements |
| --- | --- |
| macOS | The built-in `say` command with Samantha (English) or Milena (Russian) |
| Windows | Windows PowerShell with [System.Speech](https://learn.microsoft.com/en-us/dotnet/api/system.speech.synthesis.speechsynthesizer) and a matching enabled desktop voice |
| Linux | [eSpeak NG](https://github.com/espeak-ng/espeak-ng) at `/usr/bin/espeak-ng`, available as the `espeak-ng` package on Debian and Ubuntu |

If sound is missing, allow audio in the browser and check that either the device or the BB server has a matching voice. Browser support and installed languages vary. The fallback can have gaps on slow connections. Stopping playback discards in-flight audio. No audio cache is kept.

## По-русски

Нажмите **Озвучить ответ** рядом с кнопкой копирования. Повторное нажатие остановит чтение. В узком окне действие может находиться в меню «…». Если в браузере выбран русский язык, подписи и ошибки будут на русском. Язык озвучки определяется по тексту ответа.

Сначала плагин ищет локальный голос устройства. Если подходящего голоса нет или он не запускается, звук создаёт сервер BB. На macOS для русского языка нужен голос Milena, на Windows — русский голос System.Speech, на Linux — eSpeak NG. Звук воспроизводится в браузере. Временные файлы удаляются после каждого запроса.

![Остановка озвучки в BB](screenshots/stop-ru.png)

## Development

Use Node.js 22.22 or later. With the BB CLI on your path, run the following in a checkout.

```sh
npm ci --include=dev --ignore-scripts
npm test
npm run check
bb plugin build
bb plugin install .
```

For a local path installation, keep the checkout in place and run `bb plugin reload reply-narrator` after rebuilding. Test on a finished reply with and without a local browser voice. Check both locales, switching replies, stopping during loading and skipping fenced code blocks.
