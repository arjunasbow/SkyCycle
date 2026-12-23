# Akhetaten · Verification record

[Open build 1fea44b in Bluefy](https://de43ccee-skycycle.brianpbales.workers.dev/skycycle/) · [Ride guide and design notes](README.md) · [Gallery](gallery.html) · [Per-view data](profiles.csv)

### Frame cost

These are desktop measurements on Windows, Edge WebGL 2, AMD Radeon 780M via ANGLE D3D11. The frame rate is limited by the display. They cannot establish performance in Bluefy, with a physical bike, or while mirroring a phone.

**Full preview ride.** The unmodified HTTPS build ran for 300.0 s in a fresh Edge profile using simulated pedalling at 45 W, 80 RPM and a 40 W goal. The browser emulated an 844 × 390 touch viewport with device scale factor 3. Medium detail produced a 1055 × 487 WebGL canvas. The ride finished with 9/9 columns, the ascent and 1,400 points. In-app animation-frame statistics showed **144.0 fps average, 143.4 fps in the slowest complete ten-second window, one interval over 34 ms, none over 50 ms and a 35 ms peak**. These are callback intervals across the running ride. No page, network or shader errors were reported. See the [run record](preview-ride.json) and [asset checksums](preview-assets.json).

### Matched views

| 960 × 540 WebGL | Median / peak triangles | Median / peak calls | Highest per-view p95 interval | Intervals over 34 ms |
|---|---:|---:|---:|---:|
| Original High | 245,450 / 1,189,492 | 81 / 154 | 7.4 ms | 0 |
| Akhetaten Low, reduced | 130,453 / 192,184 | 36 / 59 | 7.3 ms | 0 |
| Akhetaten Medium | 169,936 / 234,622 | 36.5 / 58 | 7.2 ms | 0 |
| Akhetaten High | 169,936 / 234,622 | 36.5 / 58 | 7.3 ms | 0 |

Each row covers 24 matched starting times across the ride, with six warm frames and 45 animation-frame intervals per time, 1,080 samples in total per row. Median rates were 144 fps for all four runs. The harness steps the view by 1/60 s per frame. Counts can peak higher between selected views. The ride uses the above-goal route and hides the HTML interface for the comparison. Medium and High share much of their geometry. High adds multisampling, higher texture filtering and a larger court shadow map.

Compared to the original, High submitted about 80% fewer triangles and 62% fewer calls at the sampled peaks. This does **not** imply a corresponding improvement in GPU time. The new shaders do more per pixel. Scene construction in one High sample took 127 ms versus 35 ms originally. Preparation through first draw took a further 489 ms versus 88 ms, including atlas loading and shader warm-up. These single local startup samples exclude the module fetch and vary with caching. In the actual app the first frame is prepared before the timed ride.

The scene uses seven textures. At four bytes per texel with a full mip chain the texture estimate is 32.4 MiB on Low and Medium, 40.4 MiB on High. This calculation excludes geometry, framebuffers, multi-sampling, driver overhead and decoded CPU copies. The pixel ratio caps are 1, 1.25 and 1.5 respectively. Resolution adjusts in slow steps after three-second windows down to 0.65 on typical devices. The two compressed art files plus the gzipped Egypt module total approximately 1.76 MB. The gallery and the local 76.5-second H.264 film are separate review materials.

### Play and regression coverage

- All 165 automated tests in 26 files passed, including input freshness, calibration, the nine independent intervals, near-boundary averages, bonus timing, column locations, camera movement, replay and disposal. The original challenge logic is unchanged.
- Disposable Edge profiles ran the app with 80 RPM and 45 W, stepping the simulation faster through the response of the Vite dev server. The game still executed all 60 Hz simulation steps. These were functional checks. Scores and diary records were checked at the relevant boundaries and on completion.

| Mode | Comfortable power | Detail | Finish | Score |
|---|---:|---|---|---:|
| Challenge, 90% | 50 W | Low, reduced | Outer court | 0 |
| Challenge, 100% | 45 W | Medium | Sanctuary | 900 |
| Challenge, 112.5% | 40 W | High | Ascent | 1,400 |
| Explore | 50 W | Low, reduced | Sanctuary | No scoring |

- Verified pause and resume, saving a partial ride, reset and replay, full screen, the settings toggle, reduced effects, and two distinct completed records after replay. The built app also passed launch, pause and reset in Road, Valley, Space and Kaleidoscope, followed by Egypt and a return to Valley. No Egypt WebP loaded before playing Egypt.
- Inspected contact sheets across the route, individual high and low detail frames, a 3,000-frame sweep at 10 fps and closer sequences at the hall exit, gate, offering and ascent. The edited 1280 × 720, 30 fps film uses selected stretches sped up and a real-time final 21 seconds. It is silent. The ride renders live.
- TypeScript and the production Vite build passed. Vite flags the Three.js and cinematic bundles above 500 kB before compression. The lazy Egypt module is 87.65 kB before gzip. Both the project deployment dry run and Wrangler version upload dry run passed.
- The isolated Worker version is `de43ccee-f7c3-4dae-937b-e982e86dbb7a`. All 11 HTTPS responses, including both WebPs and the JavaScript containing GLSL, matched local build bytes and expected MIME types. Before and after the upload, production deployment `ed182d9a-3937-407f-a424-0427d4afa5f4` sent 100% of traffic to version `81968630-a235-4a8c-8999-9a78b51592da`. No routes, traffic rules or production deployments were changed.

### Reproduce

For the development captures use the repository's npm dependencies, Python with Playwright and Pillow, and Edge. The film also needs FFmpeg on PATH or in the FFMPEG environment variable. Run the Vite command in a separate terminal. The captures and reports are written under `.local/akhetaten`. For the earlier ride use commit `b924b6d` with its corresponding capture script, which includes the original world from `3f2b04b`.

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5189 --strictPort
python scripts/egypt-review.py after-high --profile 45
python scripts/egypt-review.py after-medium --quality medium --profile 45
python scripts/egypt-review.py after-low --quality low --reduced --profile 45
python scripts/egypt-ride-test.py
python scripts/egypt-review.py trailer --size 1280x720 --film preview
```

For another preview, commit the ride changes before building so Settings will show the correct revision. Check the build locally with Vite preview on port 5190. Run the final upload command only for an authorized preview. It returns a separate [Cloudflare Version URL](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/). Append `/skycycle/` and pass that address to the real-time test immediately, while `dist` still holds the exact uploaded bytes. Rebuilding changes the timestamp.

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run deploy:check
node node_modules/wrangler/bin/wrangler.js versions upload --dry-run
# Run in a second terminal
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5190 --strictPort
# Back in the first terminal
python scripts/egypt-preview-test.py http://127.0.0.1:5190/ --smoke
node node_modules/wrangler/bin/wrangler.js deployments status
$revision = git rev-parse --short=7 HEAD
node node_modules/wrangler/bin/wrangler.js versions upload --tag "akhetaten-$revision" --message "Akhetaten experimental preview $revision"
node node_modules/wrangler/bin/wrangler.js deployments status
python scripts/egypt-preview-test.py "https://<returned-version-host>/skycycle/"
```

### Further work

Prioritize a warm second ride on the actual iPhone with Bluefy, GM1 Plus telemetry and the mirrored display. Compare frame windows and stalls across detail levels. Check the phone's exposure and black level in the hall, palm edges during motion, and the contrast of the finger silhouettes on the external display. The distant crowds and streets are deliberately economical. More individual poses, planting and roof variations would be the next artistic pass if the phone has headroom.
