# SkyCycle iOS development

SkyCycle runs on iOS 17 and later. You can edit the project on Windows and use the GitHub-hosted Mac runner to compile it. An iPhone and a compatible bike are needed to verify the ride.

## App architecture

Capacitor hosts the React and TypeScript app inside WKWebView. `npm run ios:sync` builds the Vite site to `dist` and copies it into the iOS app with the Capacitor plugin configuration. The existing Three.js worlds, HUD, ride logic and assets use this bundled web build. The iPhone loads it from the app bundle, so the ride does not depend on a hosted SkyCycle site. Capacitor links the native plugins through Swift Package Manager.

The site still uses the browser Web Bluetooth adapter where available, and both targets offer simulated input. The existing web CI, Cloudflare build check and GitHub Pages deployment are independent of the iOS workflow.

### Bike connection

On iPhone, the Capacitor Bluetooth LE plugin uses Core Bluetooth. The first connection asks for iOS Bluetooth permission and opens a nearby-device picker. The bridge discovers the standard cycling services and any configured additional UUIDs, then passes characteristic notifications to the shared TypeScript parsers. Cadence and power use the existing ride telemetry interface. The app reads and subscribes to data. It has no bike control or resistance writes.

SkyCycle stores the selected Core Bluetooth identifier and parser preference in local app storage. It looks up that identifier on launch, checks the link on return to the foreground, and retries drops with increasing intervals capped at 15 seconds between attempts. Successful reconnects restore subscriptions and accept fresh measurements. **Disconnect** or **Use simulated bike** pauses reconnect across launches. **Forget saved bike** clears the local selection. If iOS can no longer resolve the saved identifier, wake the bike and select it again. iOS may suspend the app while it is in the background.

## Develop from Windows

1. Install Git and Node.js 24 LTS. Clone the repo and switch to `ios-bike-reconnect`.
2. Run `npm ci`, then `npm run dev` to try the game with simulation in a browser. Use `npm test` and `npm run build` for local checks.
3. Commit and push your changes to `ios-bike-reconnect`. In GitHub **Actions → SkyCycle iOS Simulator**, open the run for your commit. The workflow uses a standard `macos-26` runner with Xcode 26.6. It installs npm dependencies, runs Vitest, syncs the web assets and builds for a generic iOS Simulator destination without signing credentials.
4. Read the failed step to find the compiler error. The **SkyCycle-Xcode-build-logs** artifact preserves the Xcode log and result bundle when produced. A successful run also provides an unsigned arm64 Simulator app. The artifact runs on an Apple Silicon Mac with a compatible Simulator runtime. A physical iPhone requires a signed device build.

The workflow declares `workflow_dispatch`. GitHub enables **Run workflow** once the workflow file is present on the default branch. While it lives only on this feature branch, push a commit for a new build or use **Re-run jobs** on an existing run. If GitHub updates the runner image and retires the pinned Xcode version, update `DEVELOPER_DIR` to a supported Xcode 26 release listed in the [runner image manifest](https://github.com/actions/runner-images/blob/main/images/macos/macos-26-arm64-Readme.md).

## Prepare for TestFlight

The current workflow builds only for Simulator. Add a separate, manually dispatched release workflow when ready to test on a phone. An interactive Mac is optional. The hosted runner can archive, sign and upload the device build.

1. Enroll in the paid Apple Developer Program and accept the current agreements. Register an explicit App ID under **Certificates, Identifiers & Profiles** and create the matching iOS app record in App Store Connect. Keep the bundle ID consistent in Xcode and `capacitor.config.ts`. Reserve `com.arjunasbow.skycycle` if it is available to your team.
2. Create an **Apple Distribution** certificate and retain its private key. A CSR and key can be generated with OpenSSL on Windows or on the hosted runner. Download the issued certificate and package it with the key as a password-protected PKCS#12 (`.p12`). Create an **App Store Connect** distribution provisioning profile for the explicit App ID and certificate. TestFlight uses this profile without registering tester device UDIDs.
3. In App Store Connect, have an authorized account holder or admin enable API access if needed. Create a team API key with upload access, such as the **Developer** role for build uploads. Save the Key ID, Issuer ID and the downloaded `.p8` private key. Use App Store Connect directly for tester and review tasks that require broader permissions.
4. Create a protected GitHub environment named `testflight` and restrict which branches can deploy. Add the credentials there when the release workflow is ready.

| GitHub environment secret | Value |
| --- | --- |
| `IOS_DISTRIBUTION_P12_BASE64` | Base64-encoded distribution certificate and private key (`.p12`) |
| `IOS_DISTRIBUTION_P12_PASSWORD` | Password for the `.p12` |
| `IOS_APP_STORE_PROFILE_BASE64` | Base64-encoded App Store Connect provisioning profile |
| `ASC_KEY_ID` | App Store Connect API Key ID |
| `ASC_ISSUER_ID` | App Store Connect API Issuer ID |
| `ASC_PRIVATE_KEY` | Contents of the App Store Connect `.p8` file |

Store `APPLE_TEAM_ID`, the bundle ID and the provisioning profile name as environment variables. Base64 only encodes files for transport. Keep certificates, private keys, profiles and passwords out of Git and build artifacts.

A future release job should rebuild the same web assets and sync Capacitor, import the signing identity into a temporary keychain, and install the matching profile. It should use Release configuration and the generic **iOS device** destination to archive the app with a unique, increasing build number. Export an App Store Connect package using the matching team, distribution identity and profile, then upload it with the API key. Remove the temporary keychain, profile and key files on exit. Keep signing and upload commands out of pull request runs.

After App Store Connect processes the signed build, complete any export compliance prompts and add the build to an internal TestFlight group. Invite the tester, install Apple’s **TestFlight** app on the iPhone, accept the invitation, and tap **Install**. External testers can use invites or a public link after the required TestFlight Beta App Review.

## Verify on an iPhone and bike

- Connect a Yesoul GM1 Plus from a fresh install and verify Bluetooth permission handling and nearby device selection. Check cadence and power against an independent display if available.
- Let the bike sleep or leave Bluetooth range mid-ride, then wake it or return. Confirm automatic recovery with fresh measurements and check that stale values do not control the ride.
- Relaunch SkyCycle, turn Bluetooth off and on, and lock and unlock the phone. Confirm recovery while the app is visible. Verify that **Disconnect**, **Use simulated bike** and **Forget saved bike** stop the appropriate reconnect behavior.
- Try each Three.js world on the phone and check frame rate, touch input, orientation, optional motion controls, screen keep-awake and any display mirroring you intend to use.

Vitest exercises the Bluetooth lifecycle with mocks. The unsigned Mac build checks compilation, dependencies and packaging. Real iPhone Bluetooth timing, GPU performance and signing need the device and distribution checks above.
