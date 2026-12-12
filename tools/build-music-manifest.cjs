// Scans assets/music/<category>/ and writes assets/music/manifest.json.
// Categories: iranian, foreign, instrumental. Run from the repo root: node tools/build-music-manifest.cjs
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const musicDir = path.join(root, 'assets', 'music');
const AUDIO = new Set(['.mp3', '.m4a', '.ogg', '.wav', '.flac']);
const manifest = {};
for (const cat of ['iranian', 'foreign', 'instrumental']) {
  const dir = path.join(musicDir, cat);
  manifest[cat] = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter(f => AUDIO.has(path.extname(f).toLowerCase())).sort()
        .map(f => ['assets', 'music', cat, f].join('/'))
    : [];
}
fs.writeFileSync(path.join(musicDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
for (const cat of Object.keys(manifest)) console.log(cat + ': ' + manifest[cat].length + ' track(s)');
