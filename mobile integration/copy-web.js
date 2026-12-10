// Copies Tempo's web app (the same files the desktop app serves) into www/ for Capacitor, and marks the page as the
// Android build so the phone layout and touch tweaks in css/app.css apply. Run: node copy-web.js
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..'), OUT = path.join(__dirname, 'www');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const p of ['index.html', 'companion.html', 'css', 'js', 'assets/buddy', 'assets/capri', 'assets/frames', 'assets/type', 'wallpaper']) // assets/type: the v7 fonts
  fs.cpSync(path.join(SRC, p), path.join(OUT, p), { recursive: true });
fs.rmSync(path.join(OUT, 'assets', 'capri', 'capri.json'), { force: true }); // build-time manifest, the app has it inlined
const file = path.join(OUT, 'index.html');
let html = fs.readFileSync(file, 'utf8');
if (!html.includes('<html lang="en" data-theme')) throw new Error('index.html changed shape: update copy-web.js');
html = html.replace('<html lang="en"', '<html lang="en" data-platform="android"')
  .replace('content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content"');
fs.writeFileSync(file, html);
console.log('www ready:', fs.readdirSync(OUT).join(', '));
