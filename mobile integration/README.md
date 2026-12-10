# Tempo for Android

The same web app as the desktop version, wrapped with Capacitor so it installs as an APK on phones and tablets.

## Build the APK

Needs: Node, JDK 21, and the Android SDK (platform 36, build-tools, platform-tools) with `ANDROID_HOME` set.
Gradle 8.14 does not run on Android Studio's bundled JDK 25, so point `JAVA_HOME` at a JDK 21 for the build
(for example `$env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.11"` in PowerShell).

```
npm install
npm run apk
```

`npm run apk` copies the web files from the repo root into `www/`, syncs them into `android/`, runs Gradle
(`assembleDebug`) and puts the result at `Tempo.apk` here and at `../dist/Tempo.apk`.
New launcher icons or splash: `python make-icons.py` (needs Pillow).

## What differs from the desktop app

Everything below is switched on by `data-platform="android"`, which `copy-web.js` adds to `www/index.html`
(`ANDROID` in `js/core.js`; the shell and dock live in `js/android.js` and `css/android.css`).

- Google sign-in opens in a Chrome Custom Tab and comes back through `app.tempo.study://auth/callback`
  (registered in `AndroidManifest.xml`; Supabase must list it under Auth > URL Configuration > Redirect URLs).
- Phones (narrow, or short in landscape) get one bottom dock instead of the sidebar and player: the page name,
  the focus timer (its progress burns along the dock's top edge) and start/pause. Tap it or swipe it up for every page;
  drag the handle down, tap outside or press Back to close. Tablets keep each UI theme's rail and player.
- Pocket Ember is the only companion: it hops along the dock (or the player on tablets). Bocchi, Jiren and Capri,
  custom cursors and the arcade games stay on desktop and are not sold in the Android shop.
- Break room: chess, sudoku and minesweeper only.
- Music: Tempo's offline focus sounds. Spotify is hidden because its sign-in cannot return to the app yet.
- Settings: account first; no font switch (always the v7 type), no notes vault, Spotify or keyboard shortcuts.
- Back button: closes the sheet, popover or dialog, leaves a game, goes Home, then backgrounds the app.
- The APK is a debug build (signed with the debug key): fine for installing yourself, not for the Play Store.
