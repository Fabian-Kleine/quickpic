## QuickPic - Tools For Pictures (By Theo)

I wanted a better way to upscale svgs as pngs so I built it. Also wanted a better way to make images into squares. Open source because why not. Free because it only runs on client.

### Website Screenshot API

`/website-screenshot` takes high resolution screenshots of any website. Unlike the other tools this one runs on the server (headless Chrome via `puppeteer-core`), and it is also available as an API:

```
GET  /api/screenshot?url=example.com&device=mobile&format=png
POST /api/screenshot   { "url": "example.com", "device": "desktop", "scale": 2 }
```

| Option | Values | Default |
| --- | --- | --- |
| `url` | Any public http(s) URL (protocol optional) | required |
| `device` | `desktop`, `desktop-hd`, `laptop`, `tablet`, `mobile`, `android`, `custom` | `desktop` |
| `width`, `height` | Viewport in CSS px (200 - 3840), overrides the preset | preset |
| `scale` | Device pixel ratio 1 - 4 (output size = viewport x scale) | preset (2 or 3) |
| `mobile`, `touch` | Emulate a mobile / touch device | preset |
| `format` | `png`, `jpeg`, `webp` | `png` |
| `quality` | 1 - 100 (jpeg / webp) | `90` |
| `fullPage` | Capture the whole scrollable page (capped at 16384 device px tall) | `false` |
| `colorScheme` | `light`, `dark` | `light` |
| `delay` | Extra wait after load in ms (max 10000) | `0` |
| `download` | Send as an attachment | `false` |

The response is the image itself, with `X-Image-Width` / `X-Image-Height` headers. Errors are JSON: `{ "error": "..." }`.

**Chrome:** on Vercel / AWS Lambda the bundled `@sparticuz/chromium` is used. Its binary is shipped with the route via `outputFileTracingIncludes` in `next.config.ts`; as a fallback you can set `CHROMIUM_PACK_URL` to a `chromium-v*-pack.x64.tar` URL from the [@sparticuz/chromium releases](https://github.com/Sparticuz/chromium/releases) to download it at cold start instead. Locally an installed Chrome, Chromium or Edge is detected automatically, or set `CHROME_EXECUTABLE_PATH`.

**Security:** URLs that resolve to private, loopback, link-local or other reserved addresses are blocked, including redirects and subresources. Set `SCREENSHOT_ALLOW_PRIVATE_URLS=true` to allow them (e.g. to capture `localhost` during development). If you deploy publicly, consider adding rate limiting in front of `/api/screenshot`.
