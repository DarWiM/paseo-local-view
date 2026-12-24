# Local View for Paseo

Local View opens pages from your computer inside the Paseo app on your phone. It opens HTML files, pictures and localhost servers. It needs no browser, tunnel or VPN. The phone draws the page itself, so text stays sharp.

[한국어](README.ko.md)

## Use

- Tap a `localhost` link in a chat. The page opens in the app.
- Tap **Open** in the list below the last answer. The list shows each HTML file, picture and localhost page that the answer names.
- Type `/view localhost:3000` or `/view path/to/page.html`.

Links inside a page work. The warning sign shows the errors of the page.

## Install

Run `paseo plugin add git:june-oh/paseo-local-view` on the computer. Then open Settings > Plugins > Local View on the phone and tap **Allow on this device**. Each phone needs this one time.

## Limits

- A page has no storage that stays after you close it.
- A file page reads web files in its own folder and in the folder of the chat. It cannot read hidden files, keys or source code.
- A server on another port must allow the page (CORS), as in a browser.
- Paseo's own port is blocked.
- One file can be 24 MB at most.
- Web workers, service workers and iframes that point to localhost do not work.
- Tested on Android 0.22.4. It is not tested on an iPhone yet.

## Credits

| Work | Author and license | What this plugin uses |
| --- | --- | --- |
| [Paseo Portal](https://github.com/zwpride/paseo-portal) | zwpride, Apache-2.0 | The method: the page asks the app, and the app asks the computer. Parts of `server/source.ts`, `server/page.ts`, `server/bridge.ts` and `client/viewer.tsx` are adapted from it. |
| [ES Module Shims](https://github.com/guybedford/es-module-shims) | Guy Bedford, MIT | `server/shims.ts` is a copy of version 2.8.4. It loads module scripts. |
| [HTML Prototype Annotator](https://github.com/badyoung/html-prototype-annotator) | badyoung, MIT | The idea to offer HTML files below an answer. No code. |

Each file that uses other work names it at the top. The license texts are in `licenses/`.

## License

Apache-2.0
