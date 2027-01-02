// Collects the Windows binaries noobs needs into prebuilt/win64, see README.md.
//
//   node scripts/bundle-win64.js <path to a built warcraft-recorder-obs-studio>
const fs = require('fs');
const path = require('path');

const BINARIES = [
  'obs.dll',
  'libobs-d3d11.dll',
  'libobs-winrt.dll',
  'w32-pthreads.dll',
  'obs-ffmpeg-mux.exe',
  'obs-amf-test.exe',
  'obs-nvenc-test.exe',
  'obs-qsv-test.exe',
];

const DEPS = [
  'avcodec-62.dll',
  'avdevice-62.dll',
  'avfilter-11.dll',
  'avformat-62.dll',
  'avutil-60.dll',
  'swresample-6.dll',
  'swscale-9.dll',
  'libx264-164.dll',
  'libcurl.dll',
  'librist.dll',
  'srt.dll',
  'zlib.dll',
  'ffmpeg.exe',
  'ffprobe.exe',
];

// win-capture is missing as we use the one signed by OBS, see deps/obs/signed.
const PLUGINS = [
  'image-source',
  'obs-ffmpeg',
  'obs-filters',
  'obs-nvenc',
  'obs-qsv11',
  'obs-x264',
  'win-wasapi',
];

const root = path.resolve(__dirname, '..');
const binDst = path.join(root, 'prebuilt', 'win64', 'bin');
const pluginDst = path.join(root, 'prebuilt', 'win64', 'obs-plugins');

function main() {
  if (!process.argv[2]) throw new Error('Usage: node scripts/bundle-win64.js <obs-studio path>');

  const obs = path.resolve(process.argv[2]);
  const rundir = path.join(obs, 'build_x64', 'rundir', 'RelWithDebInfo');
  const deps = fs.readdirSync(path.join(obs, '.deps')).filter((d) => /^obs-deps-[\d-]+-x64$/.test(d)).sort().pop();

  for (const dir of [binDst, pluginDst]) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
  }

  for (const file of BINARIES) {
    fs.copyFileSync(path.join(rundir, 'bin', '64bit', file), path.join(binDst, file));
  }

  for (const file of DEPS) {
    fs.copyFileSync(path.join(obs, '.deps', deps, 'bin', file), path.join(binDst, file));
  }

  // Needed to link noobs.node.
  fs.copyFileSync(path.join(obs, 'build_x64', 'libobs', 'RelWithDebInfo', 'obs.lib'), path.join(binDst, 'obs.lib'));

  for (const plugin of PLUGINS) {
    fs.copyFileSync(path.join(rundir, 'core', plugin, `${plugin}.dll`), path.join(pluginDst, `${plugin}.dll`));
  }

  console.log('Done');
}

main();
