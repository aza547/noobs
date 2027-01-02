// Assembles dist/, which is what gets published, from:
//   build/Release          noobs itself, built by node-gyp.
//   prebuilt/<platform>    OBS and FFmpeg, see README.md.
//   deps/obs/data          Effects and plugin data.
//   deps/obs/signed        Game capture binaries signed by OBS, Windows only.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const signed = path.join(root, 'deps', 'obs', 'signed');

const copyDir = (src, dst) =>
  fs.cpSync(src, dst, {
    recursive: true,
    verbatimSymlinks: true, // Keep relative symlinks as they are.
    filter: (file) => !/\.(pdb|lib)$/.test(file), // Only needed for debugging and linking.
  });

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);

fs.copyFileSync(
  path.join(root, 'build', 'Release', 'noobs.node'),
  path.join(dist, `noobs-${process.platform}-${process.arch}.node`),
);

copyDir(path.join(root, 'deps', 'obs', 'data'), path.join(dist, 'data'));

for (const platform of ['win64', 'linux']) {
  const prebuilt = path.join(root, 'prebuilt', platform);
  if (!fs.existsSync(prebuilt)) continue;

  copyDir(path.join(prebuilt, 'bin'), path.join(dist, 'bin', platform));
  copyDir(path.join(prebuilt, 'obs-plugins'), path.join(dist, 'obs-plugins', platform));

  if (platform === 'win64') {
    const plugin = 'win-capture.dll';
    fs.copyFileSync(path.join(signed, plugin), path.join(dist, 'obs-plugins', platform, plugin));

    // The rest are loaded from the plugin's data directory.
    fs.readdirSync(signed)
      .filter((file) => /\.(dll|exe)$/.test(file) && file !== plugin)
      .forEach((file) =>
        fs.copyFileSync(path.join(signed, file), path.join(dist, 'data', 'obs-plugins', 'win-capture', file)),
      );
  }
}

console.log(`Created ${dist}`);
