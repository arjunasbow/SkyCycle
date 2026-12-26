# Kaleidoscope and The Palace of Light

Kaleidoscope starts in the pulsing tunnels. Choose **Settings → Scenery → The Palace of Light** for the alternate route. Both use the Edwardian pilot and winged bicycle from Amber Valley. The [tunnels](tunnels.jpg) and [finale](finale.jpg) show the current rider. The earlier palace reference frames below show the original cyclist.

To capture the current views with the server and tools described below, run these two commands.

```powershell
python scripts/palace-review.py 3 28 59 65 108 118 149 161 193 208 230 248 --scenery tunnels --width 1280 --height 720 --mode cinematic --tile 560 --sheet ride
python scripts/palace-review.py 240 248 264 269 276 278 280 281 286 295 300 -299 --scenery tunnels --width 1280 --height 720 --mode cinematic --tile 520 --sheet finale
```

The mirrored sectors and light profile are generated offline with `python scripts/tunnel-art.py` using NumPy and Pillow. The generated WebP is checked in.

## Palace route

The small crystal blossoms in the garden introduce the petal shape that returns in the peacock fans, rose windows and five layers of the mandala. The last flower opens around a spiral of stars.

## Visual review

These are frames from the live Three.js scene in Edge on Windows, with WebGPU, High detail and a 1280 × 720 viewport. The capture script advances the challenge at 60 simulation steps per second and leaves out the HTML controls and score. Read each sheet across, then down.

[Open the chamber views at full size](chambers.jpg)

| Left | Right |
| --- | --- |
| 0:03 · Crystal Garden | 0:28 · The gatehouse |
| 0:54 · Hall of a Thousand Mirrors | 1:15 · Looking into the next gallery |
| 1:50 · Peacock Gallery | 2:27 · Cathedral of Colours |
| 2:45 · Crossing a rose window | 3:15 · Infinite Palace |
| 3:43 · First sight of the mandala | 3:56 · The palace falls away |
| 4:08 · Great Mandala | 4:24 · Last layer of petals |

![Twelve views of the ride from the garden to the mandala](chambers.jpg)

[Open the two endings at full size](ending.jpg)

| Left | Right |
| --- | --- |
| 4:29 · Final blue marker | 4:36 · Outer petals unfold |
| 4:38 · The heart appears | 4:40 · Spiral in the flower |
| 4:41 · Entering the heart | 4:46 · Open space |
| 4:55 · Earth's horizon | 4:59 · Below goal, resting before the lotus |

![The lotus opening, the galaxy and the alternative ending](ending.jpg)

## Reproducing the views

Start Vite with `npm run dev -- --port 5194 --strictPort`. In another terminal at the project root, run the following with Python, Playwright, Pillow and Edge installed.

```powershell
python scripts/palace-review.py 3 28 54 75 110 147 165 195 223 236 248 264 --width 1280 --height 720 --mode cinematic --tile 720 --sheet chambers
python scripts/palace-review.py 269 276 278 280 281 286 295 -299 --width 1280 --height 720 --mode cinematic --tile 720 --sheet ending
python scripts/palace-review.py 6 55 109 146 196 240 277 289 --width 844 --height 390 --quality medium --mode cinematic --profile --sheet perf
```

Frames and sheets go to `.local/palace`. Positive times simulate the calibrated goal. Negative times simulate 85% of goal at the absolute time. Omit `--mode cinematic` to check WebGL. Check the printed renderer name because Cinematic can fall back to WebGL.

The five WebP maps are included in the repository. To regenerate them offline, run `python scripts/palace-art.py` with NumPy, SciPy and Pillow. No Python packages are needed for the app or its production build.

## Checks and limits

- Geometry is assembled in reusable batches. The pool reflects a second, simplified set of architectural elements under a translucent surface. The mirrored hall uses faceted inlays and view-dependent highlights. Both avoid extra full-scene reflection passes.
- In the desktop profile above the eight samples took 79–108 WebGPU draw calls and approximately 21,000–148,000 triangles. The 95th percentile interval between animation callbacks was 8–9 ms over short samples of 60 callbacks after 10 warm-up frames. This measures a desktop browser at a phone-sized viewport, with a fixed simulation step. It cannot establish sustained frame rate or thermal behaviour on a phone.
- Accelerated simulated rides in the app reached 1,400 points with all nine markers at goal and a closed lotus with zero markers at 90%. The qualification average locks at 4:30. Crossing at 4:42 leaves 18 seconds for the galaxy and sunrise before the score appears at 5:00.
- Physical checks remain on the iPhone with Bluefy and the YESOUL display. Run a full ride at Medium with frame stats, especially through the mirror hall, rose windows and lotus. Check display mirroring, marker readability, Bluetooth continuity, pause and fullscreen, then switch worlds and replay after the phone has warmed up.
