# Tempo Android v1: plan

Decided 2026-11-27.

## Decisions

| Topic | Choice |
|---|---|
| Devices | Android phones and tablets |
| Rotation | Any orientation, phones included |
| Sign-in | Google through Supabase: Chrome Custom Tab, then back to the app via a `app.tempo.study://auth/callback` deep link |
| Distribution | Debug-signed APK, sideloaded |
| Desktop-only features | Hidden on Android: note files on disk, Save as PDF, Google Slides import, Spotify, desk buddies, "playing on this PC" |
| Focus timer in background | No change for now (no notifications, no screen lock) |
| Test device | User's own Android phone over USB |
| Repo / version | Stays in `mobile integration/`, same version as desktop `package.json` |

## What already exists

- Capacitor 8 project (`android/`, `capacitor.config.json`, appId `app.tempo.study`).
- `copy-web.js` copies the web app into `www/` and tags `<html data-platform="android">`.
- `css/app.css` has a few `data-platform` rules (phone top strip, tablet rail).
- `js/cloud.js` signs in through `window.tempoApp.auth.google(url)`, which resolves to the OAuth code. Electron supplies it in `electron/preload.js`.

## Steps

1. **Toolchain.** Make sure the SDK exists at `ANDROID_HOME` (`C:\Users\Ryo\AppData\Local\Android\Sdk`, with platform 36, build-tools and platform-tools). Point Gradle at Android Studio's bundled JDK (`C:\Program Files\Android\Android Studio\jbr`). Then run `npm install` and a first `npm run apk` with no code changes. Done when the APK builds.
2. **Sign-in bridge.** Add `@capacitor/browser` and `@capacitor/app`. Add a small Android-only `tempoApp.auth` shim: open the authorize URL in a Custom Tab, wait for `appUrlOpen` on `app.tempo.study://auth/callback`, and resolve to the `code`. Register the intent filter in `AndroidManifest.xml`. In `cloud.js`, use the deep link as `redirect_to` on Android. In Supabase Auth, add `app.tempo.study://auth/callback` to the allowed redirect URLs. Done when sign-in works on the phone and the leaderboard loads.
3. **Hide desktop-only features.** Hide each entry point when `tempoApp` is missing or `data-platform="android"` is set. Notes stay in app storage and sync through the cloud.
4. **Layout pass.** Check every page on the phone in portrait and landscape, and on a tablet-sized window. Fix overflow, tap targets and safe areas in CSS behind `[data-platform="android"]` and media queries.
5. **Ship.** Set the APK version from the root `package.json`, then build `Tempo.apk` into `dist/`. Update `mobile integration/README.md`.

## Not in v1

iOS, Play Store, release keystore, background timer notifications, Spotify on Android.
