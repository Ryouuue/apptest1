// After gradle: puts the built APK next to this script as Tempo.apk (and in the repo's dist/ folder).
const fs = require('fs'), path = require('path');
const apk = path.join(__dirname, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
if (!fs.existsSync(apk)) throw new Error('No APK at ' + apk + '. Run gradlew assembleDebug in android/ first.');
for (const dst of [path.join(__dirname, 'Tempo.apk'), path.join(__dirname, '..', 'dist', 'Tempo.apk')]) {
  fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(apk, dst); console.log('APK:', dst);
}
