Use the speaker next to Copy when you want to hear a finished reply. The same button stops playback. Choose a different reply to switch, or open the overflow menu if the button is hidden on a narrow screen.

## What you hear

Reply Narrator skips fenced code blocks and raw web addresses, keeps link labels and reads long replies in short sections. It uses one voice per reply. Russian letters select Russian, otherwise it selects English. Controls and error messages follow the browser language, with English as the default.

## Where speech runs

Speech starts only when you click. The plugin first looks for a matching voice the browser marks as local. If that voice is unavailable, the plugin sends text in sections to your BB server and plays the returned audio in your browser. The server removes temporary files after each request.

## Requirements

Use the BB web interface with a local browser voice or one of these server options.

- macOS with Samantha for English or Milena for Russian
- Windows with Windows PowerShell, System.Speech and a matching installed voice
- Linux with eSpeak NG installed at `/usr/bin/espeak-ng`

No paid account, API key or external speech service is required.
