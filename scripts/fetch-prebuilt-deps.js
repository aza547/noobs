// Downloads the OBS and FFmpeg binaries built by the CI into prebuilt/, so that
// noobs can be built without building OBS. Requires the GitHub CLI.
//
//   npm run fetch-prebuilt-deps             from the latest successful build
//   npm run fetch-prebuilt-deps -- <run id> from a specific build
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const REPO = 'aza547/noobs';

const windows = process.platform === 'win32';
const platform = windows ? 'win64' : 'linux';
const prebuilt = path.resolve(__dirname, '..', 'prebuilt', platform);

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

function latestRun() {
  // Ignore builds of pull requests from forks, as we're going to run what we download.
  const filter = `[.workflow_runs[] | select(.head_repository.full_name == "${REPO}")][0].id // ""`;
  const run = gh('api', `repos/${REPO}/actions/workflows/build.yml/runs?status=success&per_page=50`, '--jq', filter);
  if (!run) throw new Error('No successful builds found');
  return run;
}

const run = process.argv[2] || latestRun();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'noobs-'));

try {
  console.log(`Downloading https://github.com/${REPO}/actions/runs/${run}`);
  gh('run', 'download', run, '-R', REPO, '-n', windows ? 'dist-windows' : 'dist-linux', '-D', tmp);

  // Needed to link noobs.node.
  if (windows) gh('run', 'download', run, '-R', REPO, '-n', 'obs-lib', '-D', path.join(tmp, 'bin', platform));

  fs.rmSync(prebuilt, { recursive: true, force: true });
  fs.cpSync(path.join(tmp, 'bin', platform), path.join(prebuilt, 'bin'), { recursive: true });
  fs.cpSync(path.join(tmp, 'obs-plugins', platform), path.join(prebuilt, 'obs-plugins'), { recursive: true });

  // Artifacts don't keep file permissions.
  if (!windows) {
    const bin = path.join(prebuilt, 'bin');
    fs.readdirSync(bin)
      .filter((file) => !file.includes('.so'))
      .forEach((file) => fs.chmodSync(path.join(bin, file), 0o755));
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(`Created ${prebuilt}`);
