# Installing DPS.guide on iPhone or iPad

This guide covers the iOS install path: build the unsigned IPA, install
[Sideloadly](https://sideloadly.io/) on your computer, and sideload the app.
No paid Apple Developer account is required.

> **Free Apple ID, 7-day signing.** A free Apple ID signs the app for 7 days;
> Sideloadly's automatic refresh daemon re-signs the app in the background
> before it expires. A paid Apple Developer account ($99/year) extends validity
> to 1 year.

## Prerequisites

- A Mac with Xcode 16+ (for the build), or an IPA built in CI
- A free Apple ID (or a paid Apple Developer account)
- An iPhone or iPad running iOS/iPadOS 15 or later
- USB connection, or the same Wi-Fi network for wireless sideloading

## Building the IPA

From the repository root on a Mac:

```bash
pnpm install
pnpm mobile:ios
```

The build produces an unsigned IPA at
`apps/mobile/native-artifacts/DPS.guide-unsigned.ipa`. This is done with
`CODE_SIGNING_ALLOWED=NO`, so no signing keys or Apple credentials are needed or
stored in the repository.

## Testing from Xcode

Use this path to try a build on a simulator or on your own device. Prepare the
native project from the repository root:

```bash
pnpm install
pnpm mobile:build
pnpm --filter @dps/mobile exec cap sync ios
node scripts/ios/configure-private-files.mjs apps/mobile/ios/App/App/Info.plist
open apps/mobile/ios/App/App.xcodeproj
```

1. Select the **App** scheme and a simulator, then press **⌘R**. Press **⌘U** to
   run the `AppTests` target.
2. For your own device, open **App → Signing & Capabilities** and choose your
   **Team** first. The repository does not contain a team or any signing key; do
   not commit that change.

Repeat `pnpm mobile:build` and `cap sync ios` after every change to the web code.
Without them, Xcode runs the previous version of the app.

If the device already has DPS.guide with real data, export an encrypted backup
from Settings before you install a test build.

## Installing Sideloadly

1. Download Sideloadly for macOS or Windows from [sideloadly.io](https://sideloadly.io/).
2. On Windows, uninstall the Microsoft Store versions of iTunes and iCloud and
   install the [web version of iTunes](https://www.apple.com/itunes/download/win64)
   and iCloud before starting.
3. Open Sideloadly.

## Sideloading the app

1. Connect your iPhone or iPad to the computer via USB.
2. Drag the `DPS.guide-unsigned.ipa` file into the Sideloadly window.
3. Enter your Apple ID and password. Save credentials for easier future refreshes.
4. Click **Sideload**. The app is installed on the device.

### Wireless installation

After the first USB install, the device appears in Sideloadly over Wi-Fi as long
as both the computer and device are on the same network. On Windows, you may
need to install Apple's Bonjour service. On macOS, Wi-Fi sync must be enabled in
Finder for your device.

## After installation

1. Open **Settings** on the device and go to **General → VPN & Device
   Management**.
2. Trust the Apple ID developer certificate.
3. Open DPS.guide and create the vault with a master password of at least 12
   characters. Store the recovery key that appears in a safe place.
4. Complete the onboarding: choose your institution and sign in to the LMS, or
   continue offline. A Gemini API key is optional and is added in Settings.

The app icon will reappear after each refresh. The automatic refresh runs in the
background and re-signs the app before the 7-day certificate expires; you can
configure the refresh schedule in Sideloadly's settings.

## Troubleshooting

- **App expired:** refresh it from Sideloadly's dashboard, or drag the IPA in
  again to re-install.
- **Build fails on Mac:** Xcode 16+ is required for Capacitor 8; the GitHub
  workflow uses `macos-15` (Xcode 16). The workflow is `ios-unsigned-ipa.yml`,
  triggered manually.
- **Wi-Fi install fails:** verify both devices are on the same network and the
  first USB install completed.
- **Trust prompt missing:** disconnect and reconnect the device, then retry the
  install.

## Building from CI

For builds without a local Mac, the `ios-unsigned-ipa.yml` workflow builds the
unsigned IPA on `macos-15` with Xcode 16. It is triggered manually
(`workflow_dispatch`) only (PLAN.md §2, D8).
