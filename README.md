<p align="center">
  <img src="build/icon.png" alt="Cloudflared GUI icon" width="160" />
</p>

<h1 align="center">Cloudflared GUI</h1>

<p align="center">
  A macOS desktop app that wraps the whole <code>cloudflared</code> CLI in a clean, flat interface.
</p>

<p align="center">
  <a href="https://github.com/ramadiaz/cloudflared-gui-macos/releases/latest"><img src="https://img.shields.io/github/v/release/ramadiaz/cloudflared-gui-macos?style=flat-square&color=5b86d6&logo=github" alt="Release" /></a>
  <a href="https://www.apple.com/macos/"><img src="https://img.shields.io/badge/macOS-Apple_Silicon-000000?style=flat-square&logo=apple&logoColor=white" alt="macOS" /></a>
  <a href="https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"><img src="https://img.shields.io/badge/cloudflared-2026.10-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="cloudflared" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-24-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" /></a>
</p>

<p align="center">
  <a href="https://www.electronjs.org/"><img src="https://img.shields.io/badge/Electron-45.6-47848F?style=flat-square&logo=electron&logoColor=white" alt="Electron" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19.3-149ECA?style=flat-square&logo=react&logoColor=white" alt="React" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-8.4-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" /></a>
  <a href="https://electron-vite.org/"><img src="https://img.shields.io/badge/electron--vite-6.0-646CFF?style=flat-square" alt="electron-vite" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" /></a>
  <a href="https://tabler.io/icons"><img src="https://img.shields.io/badge/Tabler_Icons-3.49-206BC4?style=flat-square&logo=tabler&logoColor=white" alt="Tabler Icons" /></a>
  <a href="https://eemeli.org/yaml/"><img src="https://img.shields.io/badge/yaml-2.9-CB171E?style=flat-square&logo=yaml&logoColor=white" alt="yaml" /></a>
  <a href="https://www.electron.build/"><img src="https://img.shields.io/badge/electron--builder-26.18-4B5563?style=flat-square" alt="electron-builder" /></a>
</p>

Create and run tunnels, edit `config.yml`, manage routes, control the launchd service and read logs, without remembering a single flag.

Built with Electron, React, TypeScript and Tailwind CSS v4. The look follows the Hermes desktop app: flat settings rows, Tabler icons, system fonts and a dithered Selene art theme.

## Screenshots

Identifiers in these images (tunnel names, IDs, hostnames and the home path) are replaced with placeholders. The service shows as stopped because the screenshots were taken with it off.

<table>
  <tr>
    <td width="50%"><a href="docs/screenshots/dashboard.png"><img src="docs/screenshots/dashboard.png" alt="Dashboard" /></a><br /><sub><b>Dashboard</b>: service banner, stats, tunnel cards and history</sub></td>
    <td width="50%"><a href="docs/screenshots/tunnels.png"><img src="docs/screenshots/tunnels.png" alt="Tunnels" /></a><br /><sub><b>Tunnels</b>: run, stop and the more menu per tunnel</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/run.png"><img src="docs/screenshots/run.png" alt="Run" /></a><br /><sub><b>Run</b>: any cloudflared flag with a live command preview</sub></td>
    <td width="50%"><a href="docs/screenshots/config.png"><img src="docs/screenshots/config.png" alt="Config and Ingress" /></a><br /><sub><b>Config &amp; Ingress</b>: visual and raw YAML editor</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/screenshots/routes.png"><img src="docs/screenshots/routes.png" alt="Routes and VNet" /></a><br /><sub><b>Routes &amp; VNet</b>: IP routes and virtual networks</sub></td>
    <td width="50%"><a href="docs/screenshots/service.png"><img src="docs/screenshots/service.png" alt="Service" /></a><br /><sub><b>Service</b>: launchd install, start and stop</sub></td>
  </tr>
</table>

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
- Node.js 24 or newer, only to run from source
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

## Tech stack

| Layer | Library | Version |
| --- | --- | --- |
| Shell | [Electron](https://www.electronjs.org/) | 45.6 |
| UI | [React](https://react.dev/) | 19.3 |
| Language | [TypeScript](https://www.typescriptlang.org/) | 7.0 |
| Bundler | [Vite](https://vite.dev/) with [electron-vite](https://electron-vite.org/) | 8.4 and 6.0 |
| Styling | [Tailwind CSS](https://tailwindcss.com/) via `@tailwindcss/vite` | 4.3 |
| Icons | [Tabler Icons](https://tabler.io/icons) (`@tabler/icons-react`) | 3.49 |
| Config parsing | [yaml](https://eemeli.org/yaml/) | 2.9 |
| Packaging | [electron-builder](https://www.electron.build/) | 26.18 |
| Runtime tool | [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) | 2026.10 or newer |
| Dev runtime | [Node.js](https://nodejs.org/) | 24 |

Fonts: system UI stack plus JetBrains Mono, with Pantheon Selene for the wordmark.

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
