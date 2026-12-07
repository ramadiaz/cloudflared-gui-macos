# Cloudflared GUI

A macOS desktop app that wraps the whole `cloudflared` CLI in a clean, flat interface. Create and run tunnels, edit `config.yml`, manage routes, control the launchd service and read logs, without remembering a single flag.

Built with Electron, React and Tailwind CSS v4. The look follows the Hermes desktop app: flat settings rows, Tabler icons, system fonts and a dithered Selene art theme.

## Features

| Page | What it does |
| --- | --- |
| Dashboard | Service state, tunnel cards, live stats and recent command history |
| Tunnels | List, create, run, stop, restart and delete tunnels. Per-tunnel info, token, route and connection cleanup |
| Run | Start `cloudflared` with any flag (registered tunnel, token or quick tunnel), with a live command preview |
| Config & Ingress | Visual editor and raw YAML for `config.yml`, ingress rules, validate and automatic `.bak` backup |
| Routes & VNet | DNS routes, IP routes, virtual networks and route lookup |
| Access | Zero Trust Access helpers: login, token and SSH |
| Service | Install, start, stop and restart the launchd service |
| Logs & Metrics | Service logs and the local metrics endpoint |
| Processes | Every process started from the app, with live output |
| System | Binary path, version, update notice and environment |

A bottom status bar shows service state, connected tunnels, edge connections, running processes, request and error counts, the last exit code and the cloudflared version.

## Requirements

- macOS on Apple Silicon (arm64)
- [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) installed, for example `brew install cloudflared`

The app finds the binary automatically. You can set a custom path on the System page.

## Install

1. Download `Cloudflared-GUI-<version>-arm64.dmg` from the [Releases](https://github.com/ramadiaz/cloudflared-gui-macos/releases) page.
2. Open the DMG and drag **Cloudflared GUI** into **Applications**.
3. The build is ad-hoc signed, not notarized by Apple. On first launch macOS may say the app is damaged or from an unidentified developer. Clear the quarantine flag once:

```sh
xattr -cr "/Applications/Cloudflared GUI.app"
```

Then open the app normally. Alternatively, right-click the app, choose **Open**, then **Open** again.

## Run from source

```sh
git clone https://github.com/ramadiaz/cloudflared-gui-macos.git
cd cloudflared-gui-macos
npm install
npm run dev
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the app with hot reload |
| `npm run typecheck` | Type-check the whole project |
| `npm run dist` | Build the unpacked `.app` into `dist/mac-arm64` |
| `npm run dist:dmg` | Build the installer DMG into `dist/` |

## Project layout

```
src/main        Electron main process: runs cloudflared, launchd and file access
src/preload     Typed bridge exposed to the renderer
src/renderer    React UI: pages, components and styles
src/shared      Types shared by main and renderer
build           App icon
```

## Privacy and safety

- The app only runs the local `cloudflared` binary and reads files under `~/.cloudflared`.
- Tunnel tokens stay in memory and are masked in the UI.
- The app makes no network requests of its own. The only fetch is to your local metrics endpoint. The "new version available" notice comes from the warning that `cloudflared` itself prints.
- Destructive actions (delete tunnel, uninstall service, delete route) ask for confirmation first.
- The repository never contains credentials. `.gitignore` excludes `.env`, `*.pem`, `*.key`, `*.plist` and `.cloudflared/`.

## Notes

- The service controls use `launchctl`, so the app is macOS only.
- Stopping the app stops tunnels it started itself. Tunnels run by the launchd service keep running. Install the service for long-lived tunnels.

## Credits

Cloudflare and cloudflared are trademarks of Cloudflare, Inc. This is an unofficial community tool and is not affiliated with Cloudflare.
