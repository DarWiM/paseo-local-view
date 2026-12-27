![The same weekly report on a computer and a phone in Paseo](assets/hero.png)

# Lobi for Paseo

Your app is running on your computer. **Tap its localhost link in Paseo on your phone.** Lobi opens the app over your existing connection. No deployment needed.

Tap an HTML report to open it where it was saved. Play a large video without copying it to your phone first. The tour shows a 47 MB MP4 playing from a PC.

[Watch the 23-second tour](https://cdn.jsdelivr.net/gh/june-oh/paseo-local-view@8a0824036166f8e73466907f5742c8e591eef137/Lobi.mp4) · [한국어](README.ko.md) · [Install](#install) · [Full screen](#full-screen-on-your-phone) · [Changelog](CHANGELOG.md)

## Install

Run this on the computer that hosts Paseo (0.21.5 or later).

```sh
paseo plugin add git:june-oh/paseo-local-view
```

On each phone, open **Settings → Plugins → Lobi** and tap **Allow on this device**. If you already use Local View, the plugin ID is still `local-view`.

## Tap a link in chat

In a phone browser, localhost points to the phone itself. With Lobi enabled, tapping a localhost link in Paseo reaches the development server on your computer.

![Tap the localhost link in Paseo to open the app on your computer](assets/localhost.png)

Tap an HTML, PDF or video link and choose Lobi if asked. If you have only a path or another viewer opens, you can also type `/view weekly.html` in chat. Relative paths start in the chat’s working directory.

## Full screen on your phone

Tap **Full screen** next to the address. Tap **×** in the upper right to return, or use Android Back. The page stays inside Paseo. No tunnel or VPN is required.

![The Full screen button next to Browser and the resulting full-screen report](assets/full-screen.png)

Switching views runs the page scripts again. Lobi tries to restore your scroll position and ordinary form fields. Passwords, file selections and JavaScript state do not carry over. If the page reports an error, tap the warning icon in the toolbar.

![A PDF and a video open in Lobi on Android](assets/media.png)

## Read a PDF

Open a trusted local PDF with Lobi or type `/view report.pdf`. Install Poppler’s `pdfinfo` and `pdftoppm` on the computer. Lobi renders pages near the screen as images. This preview does not support password-protected files, text selection or search.

If the viewer picker stalls on a large PDF, open a small PDF first. Choose **Lobi**, check **Don't ask me again** and tap **Use**. Then reopen the large PDF.

## Play a video from your computer

Install FFmpeg (including ffprobe and the libx264 encoder) on the computer. Both commands must be available to the Paseo daemon. Open a trusted MP4, M4V, MOV or WebM file with Lobi, or type `/view clips/demo.mp4` in the chat.

Lobi uses the built-in video controls. It sends H.264 (8-bit 4:2:0) and AAC without recompressing them. FFmpeg converts other tracks on the computer.

On devices with Media Source support, the player keeps a rolling buffer and requests more data as you watch. Other devices load the whole prepared MP4 before playing, up to 128 MiB. Playback starts muted where autoplay is allowed. Otherwise tap Play. Browser copies are for HTML pages. The Paseo daemon logs playback timing and transfer statistics locally without file names.

## Optional browser copy

Use **Browser** for a self-contained page you want to see in the phone’s default browser. This experimental feature sends the original document through Cloudflare. It may include embedded data and local paths. **Keep sensitive pages inside Paseo.**

<details>
<summary>Setup and link lifetime</summary>

1. Install [cloudflared](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) on the computer.
2. Save the absolute path to the executable as one line in `~/.paseo/plugin-settings/local-view/cloudflared-path.txt`. The daemon environment variable `LOBI_CLOUDFLARED` takes precedence.
3. Run `paseo plugin reload local-view`. Reopen the page, tap **Browser**, then **Open in browser**.

The first connection can take several seconds. Anyone with the full link can claim the copy once within 60 seconds of starting the preview. A new request replaces the old link. Lobi can reuse the same session’s tunnel for 60 seconds. An open copy remains visible after the link expires.

The copy may omit later edits, separate images, API responses and live updates. The limit is 4 million UTF-16 code units. If the copy has expired, reload the page in Lobi.

</details>

## Access and limits

- Open only trusted pages. Scripts run on your phone and can request resources from your computer. Lobi blocks the Paseo daemon port and checks CORS for requests across ports.
- File access is limited to supported web files in the page folder and, when available, the chat workspace. Lobi blocks hidden paths within those folders. Keep secrets out of web assets.
- Each web asset or localhost response can be up to 24 MiB. Do not rely on stored data persisting after you close the viewer.
- Web workers, service workers and iframes pointing to localhost are unsupported.

Full screen was checked on iPhone and the Android emulator. The screenshots show sample data in Paseo on desktop and Android. The optional browser copy was also tested in Safari on iPhone.

## Credits

The Paseo mark identifies the host app. The tour uses sample data, desktop and Android captures, and an original instrumental track made with Sound.


| Work | Author and license | What this plugin uses |
| --- | --- | --- |
| [Paseo Portal](https://github.com/zwpride/paseo-portal) | zwpride, Apache-2.0 | The method: the page asks the app, and the app asks the computer. Parts of `server/source.ts`, `server/page.ts`, `server/bridge.ts` and `client/viewer.tsx` are adapted from it. |
| [ES Module Shims](https://github.com/guybedford/es-module-shims) | Guy Bedford, MIT | `server/shims.ts` is a copy of version 2.8.4. It loads module scripts. |

Each file that uses other work names it at the top. The license texts are in `licenses/`.

## License

Apache-2.0
