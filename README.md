# No(de)obs
> Previously named "warcraft-recorder-obs-engine"

This library is still very young, you probably don't want to use it.

Native node bindings to libobs, built for Warcraft Recorder. 

An alternative but less mature `obs-studio-node` with a focus on recording gameplay from a replay buffer.

Uses a [custom](https://github.com/aza547/warcraft-recorder-obs-studio) fork of libobs to:
- Enable "replay_buffer to recording".
- Allow libobs to be used as a library easier.

Windows and Linux are supported.

## Installation

```bash
npm install noobs
```

## Usage

### Lifecycle
```javascript
import noobs from 'noobs';

const distPath = ...;
const logPath = ...;
const cb = (signal) => console.log(signal);

noobs.Init(distPath, logPath, cb);
...
noobs.Shutdown();
```

### Sources
```javascript
noobs.CreateSource('Test Source', 'monitor_capture'); // Creates a source
noobs.AddSourceToScene('Test Source'); // Add the source to the scene
const s = noobs.GetSourceSettings('Test Source'); // View current settings
const p = noobs.GetSourceProperties('Test Source'); // View settings schema
noobs.SetSourceSettings('Test Source', { ...s, monitor: 1 });
noobs.RemoveSourceFromScene('Test Source'); // Remove a source from the scene
noobs.DeleteSource('Test Source') // Release a source
```

###  Basic Recording Usage
```javascript
noobs.StartRecording();
...
noobs.StopRecording();
```

### Buffer Recording
```javascript
noobs.SetBuffering(true, 120, 2048);

noobs.StartBuffering();
...
noobs.StartRecording(5); // include last 5 seconds of the recording buffer
...
noobs.StopRecording();
```

### Preview
```javascript
const hwnd = this.mainWindow.getNativeWindowHandle();
noobs.InitPreview(hwnd);
noobs.ShowPreview(x, y, width, height); // Use this for moving/resizing
// noobs.HidePreview();
```

See `test.js` for more.

### TypeScript

This package includes TypeScript definitions.

## Requirements

TODO

- Node.js ??
- A C++ compiler (Visual Studio Build Tools on Windows, Xcode on macOS, GCC on Linux) ??
- Node-gyp ??

## Repository Layout

| Path | Contents |
| --- | --- |
| `src/` | The native addon. |
| `index.js`, `index.d.ts` | The package entry point and its types. |
| `deps/obs/include/` | libobs headers, copied from our OBS fork. |
| `deps/obs/data/` | Effects and plugin data, copied from our OBS fork. |
| `deps/obs/signed/` | Game capture binaries from the official OBS release. |
| `scripts/` | Build scripts. |
| `linux/` | Dockerfile that builds the Linux binaries. |
| `test/` | Test scripts. Most need a real desktop, so only `errors.ts` and `preview.ts` run in the CI. |
| `prebuilt/` | Built OBS and FFmpeg binaries, not committed. |
| `dist/` | What gets published, not committed. Created by `npm run build`. |

## Building from Source

### Quick start

To work on noobs without building OBS, download the OBS binaries that the CI built. This needs the
[GitHub CLI](https://cli.github.com), logged in with `gh auth login`.

```bash
npm run fetch-prebuilt-deps  # download OBS and FFmpeg into prebuilt/
npm install                  # install deps
```

That only needs doing once. Then to test a change:

```bash
npm run build           # compile it
node test/buffered.js   # or any other script in test/
```

To change OBS itself, build it as below instead.

### Windows

Requires Visual Studio 2026 with the v143 (14.44) toolset, and a checkout of
[warcraft-recorder-obs-studio](https://github.com/aza547/warcraft-recorder-obs-studio).

```bash
# In warcraft-recorder-obs-studio
cmake --preset windows-x64
cmake --build --preset windows-x64

# In noobs
node scripts/bundle-win64.js ../warcraft-recorder-obs-studio # copy OBS into prebuilt/
npm install                                                  # install deps
npm run build                                                # compile it
```

The OBS binaries aren't committed, except for the game capture ones. Those come from an official OBS release as
they need to be signed by OBS, see [deps/obs/signed](deps/obs/signed/README.md).

### Linux

Requires Podman (or Docker) and X11 development headers:

```bash
# Arch/CachyOS
sudo pacman -S libx11 libxext

# Fedora/Bazzite
sudo dnf install libX11-devel libXext-devel

podman build -f linux/Dockerfile --output . .   # build OBS and FFmpeg into prebuilt/
npm install                                     # install deps
npm run build                                   # compile it
```

The OBS and FFmpeg binaries aren't committed. The first build is slow, but later ones are cached.

### Publishing

The CI publishes to npm when a version tag is pushed. From an up to date `main`:

```bash
npm version patch       # bump the version, commit it and tag it
git push --follow-tags  # build and publish
```

Don't run `npm publish` locally, it would only include the platforms in your local `dist/`.

npm trusts `build.yml` in this repository to publish, rather than using a token. That was set up with the following,
and needs redoing if the workflow or repository is renamed:

```bash
npx npm@latest trust github noobs --file build.yml --repo aza547/noobs --allow-publish
```

## License

GPL-2.0
