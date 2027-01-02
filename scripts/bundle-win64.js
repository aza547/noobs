// Collects the Windows binaries noobs needs into bin/, see README.md.
//
//   node scripts/bundle-win64.js <path to a built warcraft-recorder-obs-studio>
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

// Game capture injects into the game, so those binaries have to be the ones
// signed by OBS. libobs refuses to load plugins built for a newer minor version,
// so this can't be newer than the version of OBS we build.
const OFFICIAL_VERSION = '33.0.3';
const OFFICIAL_SHA256 = '18a68c325adbda6f6082d5281021a8d1e35a6432842800618e8690b71925c107';
const OFFICIAL_URL = `https://github.com/obsproject/obs-studio/releases/download/${OFFICIAL_VERSION}/OBS-Studio-${OFFICIAL_VERSION}-Windows-x64.zip`;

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

// win-capture is missing as it comes from the official release.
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
const binDst = path.join(root, 'bin', 'native', 'win64');
const pluginDst = path.join(root, 'bin', 'obs-plugins', 'win64');
const captureDataDst = path.join(root, 'bin', 'data', 'obs-plugins', 'win-capture');

async function downloadOfficial(tmp) {
  console.log(`Downloading OBS ${OFFICIAL_VERSION}`);
  const response = await fetch(OFFICIAL_URL);
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${OFFICIAL_URL}`);

  const zip = Buffer.from(await response.arrayBuffer());
  const hash = crypto.createHash('sha256').update(zip).digest('hex');
  if (hash !== OFFICIAL_SHA256) throw new Error(`Unexpected hash for ${OFFICIAL_URL}: ${hash}`);

  fs.writeFileSync(path.join(tmp, 'obs.zip'), zip);
  // Use the tar that comes with Windows, the one from Git can't read zip files.
  const tar = path.join(process.env.SystemRoot, 'System32', 'tar.exe');
  execFileSync(tar, ['-xf', 'obs.zip', 'core/win-capture/*'], { cwd: tmp });
  return path.join(tmp, 'core', 'win-capture');
}

async function main() {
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

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'noobs-'));
  try {
    const capture = await downloadOfficial(tmp);
    fs.copyFileSync(path.join(capture, 'win-capture.dll'), path.join(pluginDst, 'win-capture.dll'));

    // The rest of the data is text, so is checked in.
    fs.readdirSync(path.join(capture, 'data'))
      .filter((file) => /\.(dll|exe)$/.test(file))
      .forEach((file) => fs.copyFileSync(path.join(capture, 'data', file), path.join(captureDataDst, file)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  console.log('Done');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
