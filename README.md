# SwitchClipse! 🎮✨

**Your Nintendo Switch 1/2 recordings & screen clips — one library, bridged to
Google Drive, spiced up with AI.**

SwitchClipse is a local-first web app that connects to your library of Nintendo
Switch (and Switch 2) captures. Import them straight from the console's microSD
card, browse them in a slick gallery, back them up to your Google Drive, and
apply AI-flavored effect presets to your best moments.

![SwitchClipse screenshot](docs/screenshot.png)

## Features

- **📥 Album import** — pick your SD card's `Nintendo/Album` folder (or drag &
  drop files). SwitchClipse parses the stock capture filename format
  (`YYYYMMDDHHMMSSII-<game-hash>.jpg/.mp4`) to pull out the capture date and
  the game automatically. Popular games are recognized out of the box; unknown
  games can be named once and are remembered.
- **🗂️ Library** — searchable, filterable grid of video clips and screenshots,
  persisted locally in your browser (IndexedDB). No server, no account.
- **🌉 Google Bridge** — connect your Google account (OAuth, `drive.file`
  scope) and back captures up to a private **SwitchClipse Backup** folder in
  your Drive, one click per clip or all pending at once. Backed-up clips get a
  ☁️ badge, and you can list what's already in Drive.
- **✨ Spice It Up** — five effect presets (Victory Lap, Retro CRT, Neon Hyper,
  Dreamcore, Boss Battle) with instant in-browser previews. Add a
  [Higgsfield](https://higgsfield.ai) API key in settings to queue real
  AI-rendered versions of your clips.

## Getting started

```bash
npm install
npm run dev
```

Then open the printed URL (default `http://localhost:5173`).

### Setting up the Google Bridge

1. In [Google Cloud Console](https://console.cloud.google.com/), create a
   project and enable the **Google Drive API**.
2. Under **APIs & Services → Credentials**, create an **OAuth Client ID** of
   type *Web application* and add your site's origin (e.g.
   `http://localhost:5173`) to *Authorized JavaScript origins*.
3. Paste the Client ID into **Google Bridge → Settings** in the app and hit
   **Connect Google Drive**.

SwitchClipse only requests the `drive.file` scope, so it can only ever see
files and folders it created itself.

### Getting clips off your Switch

- **microSD (best quality):** power off the console, pop the card into your
  computer, and import the `Nintendo/Album` folder.
- **Switch 2 / Nintendo Switch App:** captures shared to your phone can be
  saved and dragged into SwitchClipse too — they import fine even without the
  stock filename metadata.

## Tech

Vite + React + TypeScript, no backend. Clips live in IndexedDB; settings and
custom game names in localStorage; backups in your own Google Drive.

```bash
npm run build   # type-check + production build
```
