# Fella Player

A local-first Windows desktop music player built with Electron, React, TypeScript and SQLite.

Fella Player is designed to make a personal music library feel modern while keeping playback and library data on the user's device.

## Current project status

The application source is now published in this repository. Development is active; some hardware-dependent features remain unverified.

### Implemented in the current codebase
- Electron desktop shell with a React renderer
- Local music library backed by SQLite
- Playback queue, favourites, history and playlists
- Album artwork and synchronized LRC lyrics support
- Visualizer, coverflow and 3D album-art views
- Audio settings and device-selection UI
- Karaoke interface and microphone-related code paths

### In progress or requiring real-device validation
- End-to-end Bluetooth and audio-device switching across Windows hardware
- Live microphone pitch/timing evaluation for karaoke
- Tray/minimize workflow validation on target hardware
- Any online ranking, cloud or advanced AI services

See [ROADMAP.md](ROADMAP.md) for planned work. A visible interface or API surface does not necessarily mean a feature has completed hardware validation.

## Screenshots

Screenshots will be added as the interface is prepared for public release.

## Tech stack

- Electron
- React 19
- TypeScript
- Vite
- SQLite via better-sqlite3
- Three.js

## Requirements

- Windows 10/11 (Windows is the current target)
- Node.js 24 or a compatible supported release
- npm

## Run locally

```bash
git clone https://github.com/Koushick826/Fella-Player.git
cd Fella-Player
npm install
npm run dev
```

## Build

```bash
npm run build
npm run package
```

The Electron Builder configuration targets x64 Windows installer and portable builds. Packaged output is written to `release/`.

## Tests

The repository includes standalone test scripts:

```bash
node tests/test-migration.js
node tests/test-artwork-lyrics.js
node tests/test-ipc-allowlist.js
node tests/test-playback.js
node tests/test-library.js
```

The existing development test log records passing results for these suites on the maintainer's Windows environment. Please rerun them in your own environment before relying on the results.

## Contributing

Bug reports, feature ideas and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Security

Never commit API keys, passwords, private music files, local databases, signing certificates or other sensitive data. See [SECURITY.md](SECURITY.md) for reporting guidance.

## License

A repository license has not yet been added. Until a license is selected and published, the source is publicly viewable but is not licensed for reuse, modification or redistribution.
