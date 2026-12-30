# WallEcho

Set a different wallpaper on each monitor in Windows 10/11 or macOS. Keep your main screen as it is while your second monitor cycles through your favorite photos.

**[Download for Windows x64](https://github.com/blue-idea/WallEcho/releases/latest/download/WallEcho.exe)** · **[Download for macOS](https://github.com/blue-idea/WallEcho/releases/latest/download/WallEcho-macOS.zip)** · [Release notes and checksums](https://github.com/blue-idea/WallEcho/releases/latest)

## Get started

- **Windows** — Save `WallEcho.exe` in a folder you can write to and run it. The portable app requires the WebView2 Runtime.
- **macOS** — Unzip `WallEcho-macOS.zip`, move WallEcho to Applications, and open it — or install with Homebrew:

```sh
brew install --cask blue-idea/tap/wallecho
brew update && brew upgrade --cask --greedy wallecho
```

For separate wallpapers on macOS, extend your desktop and turn off **Show on all Spaces** in Wallpaper settings.

### Updates and security

- **Automatic updates** — Release builds check GitHub for the latest stable version on startup. After you confirm, WallEcho downloads the update, verifies its SHA-256 checksum, and restarts (save your work first). Homebrew users can decline the prompt and upgrade using the command above.
- **Signing and checksums** — The [v0.1.0 release](https://github.com/blue-idea/WallEcho/releases/tag/v0.1.0) is unsigned on Windows and ad-hoc signed without Apple notarization on macOS (universal binary), so your system may block the first launch. Verify downloads against `SHA256SUMS` on the release page.

## Change one screen

1. Open **Console** and click the display you want to change. A green outline marks your selection.
2. Click **Choose image** to open a JPG or PNG, or pick a thumbnail from **Library**.
3. Choose a **Fit** mode and check the preview. To change a second display, repeat the first two steps for that screen.
4. Check the names beside **Apply to**, then click **Apply wallpaper**. Displays without a new image keep their current wallpaper.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/home-wirte.png">
  <img src="assets/home.png" width="760" alt="Console showing a rocky coast on Display 1 and colorful fields on the selected primary display, with the photo library below">
</picture>

*The green outline marks Display 2. Picking a new photo here leaves the coastline on Display 1 unchanged. The screenshots show the earlier “Bing Wallpaper” title.*

> **Windows slideshow users** — Save your theme and slideshow settings first. Applying a wallpaper or starting a rotation can interrupt the slideshow. WallEcho does not back up the playlist.

### Choose the right fit

![The same square landscape cropped to fill, scaled to fit, stretched wide, centered at original size, and repeated as tiles](docs/images/fit.svg)

Choose **Cover** to fill the screen if you can spare the edges. Choose **Contain** to keep the whole photo visible, even if that leaves borders. **Stretch** changes the proportions, **Center** keeps the original size, and **Tile** repeats the image.

## Find more wallpapers

Open **Sources** to browse Bing’s daily photos without a key. Click the monitor icon under a photo, choose a display, and wait for the download to finish. Return to **Console** and click **Apply wallpaper**.

| Browse daily photos | Choose a download size |
| --- | --- |
| ![Bing highlights with source and tag filters above the photo grid](assets/sources.png) | ![Resolution picker showing download options from 3840 × 2160 to 1280 × 720](assets/download.png) |

- **Save a photo for later** — Click the heart to favorite it. To save a copy, click the download arrow and choose a resolution that matches your display. Open **Library** to revisit favorites and recently used images.
- **Search by keyword** — In **Settings → Image sources**, enter an Unsplash Access Key or a Pixabay API Key. Click **Test** to verify it, then **Save**. Return to **Sources**, choose the provider, and search.
- **Use a local collection** — Choose a folder in **Settings** to import JPG, JPEG, and PNG files. WallEcho checks the folder again at startup. Disconnecting it leaves imported entries in your library.
- **Manage downloads** — Pause, resume, cancel, or retry transfers in **Downloads**. Removing a completed entry keeps the file. Change the download folder in **Settings**.

<details>
<summary>See where to enter keys and choose folders in Settings</summary>

![Settings with Image sources above the Download folder and Local folder binding controls](assets/setting.png)

</details>

## Rotate wallpapers on a schedule

To change your second monitor every hour while keeping your main screen fixed, first import or download a few photos.

1. Open **Auto Switch → Create plan**.
2. Choose the photo source and select only your second monitor under **Bound displays**.
3. Set the interval to **60 minutes** and click **Create plan**.
4. Check that the plan is **Active**. If it is paused, turn it on with the switch on the plan card.

<img src="assets/Auto%20switch.png" width="560" alt="Auto Switch before the first plan is created, with Create plan buttons in the center and upper right">

Plans support intervals from 5 to 720 minutes and rotate only through imported or downloaded images. Changing the default interval in **Settings** affects new plans only.

| When you close the window | What happens |
| --- | --- |
| Windows | Rotation continues in the system tray. Click the icon to reopen WallEcho or right-click and choose **Exit** to stop it. |
| macOS | WallEcho quits and rotation stops. Keep the window open for scheduled changes. |

## Troubleshooting

**A monitor is missing or both screens show the same image.** Check that your desktop is extended. Mirrored displays share one image. Click **Refresh displays** after reconnecting a monitor. On macOS, a different dock can change a display’s identifier, so you may need to select it again. WallEcho manages the current Space only.

**A wallpaper is missing.** Keep original images in place. If you moved a file, select it again with **Choose image**. On Windows, WallEcho stops a partial update if it cannot read the existing wallpaper spanning your monitors.

<details>
<summary>Image source keys and storage</summary>

**Test** contacts the provider without saving changes. Leave the field empty to test the current configuration. **Clear** removes the saved key from WallEcho. Windows protects saved keys with DPAPI for the current user. macOS uses Keychain. Keep keys out of screenshots and follow each provider’s licensing terms.

If no key is saved, release builds use `WALLPAPER_PROD_UNSPLASH_ACCESS_KEY` and `WALLPAPER_PROD_PIXABAY_API_KEY`. Development builds use `UNSPLASH_ACCESS_KEY` and `PIXABAY_API_KEY`. Quit fully and restart after changing environment variables.

| Build | Windows settings | macOS settings | Default downloads |
| --- | --- | --- | --- |
| Release | `%APPDATA%\Wallpaper-Production` | `~/Library/Application Support/Wallpaper-Production` | `~/Pictures/Wallpaper-Production` |
| Development | `%APPDATA%\Wallpaper` | `~/Library/Application Support/Wallpaper` | `~/Pictures/Wallpaper` |

The two builds keep separate libraries, schedules, history, caches, preferences, and keys. They control the same desktop and share files if you choose the same custom folder.

</details>

<details>
<summary>For contributors · Build and test from source</summary>

Use Go, Wails 2, Node.js, and pnpm. On macOS, install the Xcode Command Line Tools and enable cgo. Run these commands from the repository root for the first development session.

```sh
go run ./tools/icon
wails dev
```

Running Vite alone leaves the desktop bridge unavailable. Run `wails build` to create a native build in `build/bin`.

### Releases

Push a `vMAJOR.MINOR.PATCH` tag to trigger GitHub Actions, which injects the version, builds both Windows and universal macOS artifacts, and publishes the release. Afterward, update `Casks/wallecho.rb` in the Homebrew tap with the SHA-256 checksum of the macOS archive.

### Verification in PowerShell

```powershell
Set-Location frontend
pnpm install --frozen-lockfile
pnpm lint
pnpm exec tsc --noEmit
pnpm exec vitest run --coverage
pnpm build
Set-Location ..
go vet ./...
$env:WALLPAPER_SCREENSHOTS = (Resolve-Path docs/spec/versions/v1/reports).Path
go test -cover ./...
wails build
```

Some integration tests contact Bing and download images to a temporary directory. See the [v1 test report](docs/spec/versions/v1/reports/v1-report.md) for manual desktop and tray checks. Git hooks use Husky and lint-staged.

</details>
