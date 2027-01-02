# Signed game capture binaries

Unmodified files from the official **OBS Studio 33.0.3** release, signed by the OBS Project.

Everything else from OBS is built from
[our fork](https://github.com/aza547/warcraft-recorder-obs-studio). These aren't, because game capture works by
injecting a DLL into the game. Anti-cheat and antivirus software may block or flag one that isn't signed by OBS.

**Don't replace these with files from our own build, they won't be signed.** It also means that changes to
`plugins/win-capture` in our fork have no effect on noobs.

| File | Purpose |
| --- | --- |
| `win-capture.dll` | The OBS plugin, loaded by noobs. Controls everything below. |
| `graphics-hook32.dll` | Injected into 32-bit games to capture frames. |
| `graphics-hook64.dll` | Injected into 64-bit games to capture frames. |
| `inject-helper32.exe` | Injects the hook into 32-bit games. |
| `inject-helper64.exe` | Injects the hook into 64-bit games. |
| `get-graphics-offsets32.exe` | Finds the graphics functions to hook, 32-bit. |
| `get-graphics-offsets64.exe` | Finds the graphics functions to hook, 64-bit. |

`scripts/bundle-win64.js` copies them into `bin/`, and `dist.js` copies them from there into `dist/`.

## Updating

Do this when moving our fork to a new version of OBS.

1. Pick the official release. Its major.minor version must not be newer than our fork's, or libobs will refuse to
   load `win-capture.dll`. For example, a 33.0.x fork can't use 33.1.0.
2. Download `OBS-Studio-<version>-Windows-x64.zip` from the
   [OBS releases](https://github.com/obsproject/obs-studio/releases), and check its SHA-256 against the one shown
   there.
3. Replace all 7 files together, as they have to match each other. `win-capture.dll` is in `core/win-capture` in
   the zip, and the rest are in `core/win-capture/data`.
4. Copy the other files in `core/win-capture/data`, except for the `.pdb` files, over
   `bin/data/obs-plugins/win-capture`.
5. Check the signatures in PowerShell. Every file should be `Valid` and signed by `OBS Project`:

   ```powershell
   Get-ChildItem obs-signed\* -Include *.dll, *.exe | Get-AuthenticodeSignature |
     Format-Table Status, { $_.SignerCertificate.GetNameInfo('SimpleName', $false) }, { Split-Path $_.Path -Leaf }
   ```

6. Update the version and hashes in this file, then test capturing a game.

## Hashes

From `OBS-Studio-33.0.3-Windows-x64.zip`, SHA-256
`18a68c325adbda6f6082d5281021a8d1e35a6432842800618e8690b71925c107`.

```
ce219a2e991e4273563f20e3e3061f84c9692d65689fd71e4b8df1a5d5c2a49d  win-capture.dll
e51b81645df3b06458547d9433eaa6b679b1e8feb214ec14ecdfeb23e2a34b66  graphics-hook32.dll
1261cf476829354a3831e97bc77b9af6a1340832e3ed4e079dc2b98b79857d2a  graphics-hook64.dll
2bcd432d538ef4a9999ff9be5be1cd9079dff94eb60c7e1ad0886bf6a822d122  inject-helper32.exe
4ecc338f9232817f19a3f0228bd3de4fb8bddabffa65a94b9227c02a1545bb0d  inject-helper64.exe
d761a8abfc2afb8392d561766a06a7d44d072558c49996dc78952ca221b6ad13  get-graphics-offsets32.exe
46aa1bd9b246d5165a27b597b791b3b6d5e8bf6a1b4008f510bc9995cccebdac  get-graphics-offsets64.exe
```
