# Starlight Reach

[View the flight and both endings](voyage.jpg) · [See the homecoming on a phone-sized screen](home.png)

Starlight Reach begins at an observatory above Earth. As the horizon drops, the Sun comes into view. The distant Moon grows until its cratered limb fills the right side of the sky. The Sun slips out of view to the lower left. Each jump begins in open starfield, after the Moon, Saturn’s rings or the last galaxies have cleared the view.

## Riding

Choose **Starlight Reach → Pace challenge**. There are ten 30-second legs. The only scoring cues are a small progress display and a brief result after each leg.

* **Leg / goal** shows average effort in the current leg relative to comfortable power, or the cadence goal for a cadence-only bike. It starts fresh every 30 seconds. Steering and thrust gain have no effect on the score.
* A leg averaging at least 100% earns 100 points. **Home** shows how many of the seven required legs you have completed at goal. Any seven qualify, including the last one.
* The score and diary close at five minutes. Riders who qualify travel through the ring and return to Earth over the next 25 seconds. The alternative view holds the galaxy and distant ring for ten seconds.
* **Scenic ride** repeats every 316 seconds without scoring.

The bicycle keeps cruising when you ease off. Power changes adjust forward progress within each stretch, settling back onto the shared timeline at the jumps and at five minutes. Manual steering and pitch allow small changes of course. The camera stays level. Reduced effects replaces the streaks with a gentle fade through deep blue.

## Visual review

The contact sheet uses the WebGL scene in desktop Edge at 1280 × 720, High detail. It omits the HTML overlay. The review script advances flight physics in 1/60-second steps. Steady 50 W at the default goal scores on all ten legs. Negative timestamps use steady 45 W against the same 50 W goal and earn none. The boundary test qualifies for home on the final tick, recovering from a slower first half of the last leg.

| Time | View |
| --- | --- |
| 0:00–0:45 | Observatory, sunrise and the receding Earth |
| 0:45–1:15 | Lunar flyby |
| 1:15–1:25 | First jump |
| 1:25–2:25 | Saturn, moons and the uninterrupted ring plane |
| 2:25–2:35 | Second jump |
| 2:35–3:45 | Nebulae, binary stars, spiral galaxy and deep field |
| 3:45–3:55 | Third jump |
| 3:55–5:00 | Black hole and the Einstein ring |

For repeatable frames, start Vite with `npm run dev -- --host 127.0.0.1 --port 5194`. With Python, Playwright, Pillow and Edge installed, run the following in a second terminal. The captures go into `.local/orbit`.

```powershell
python scripts/starlight-review.py --quality high --width 1280 --height 720
python scripts/starlight-review.py --sheet entries 70 73 75 78 138 141 145 148 219 222 225 228
python scripts/starlight-review.py --scenic --sheet loop 310 312 313 314 316 318
python scripts/starlight-review.py --sheet endings 299 300 302 304 307 312 316 320 324 -310
```

## Rendering and device checks

Space uses WebGL with local GLSL shaders, adaptive resolution and three detail levels. A smooth distance curve moves the camera through a fixed scene. Earth uses a ray and sphere intersection. The Moon, Saturn and its moons use sphere meshes. Saturn's rings are a single tilted annulus with density bands and shadows. Stars at different depths give the nebulae and spiral arms parallax. The astronomical distances and sizes are compressed for the ride.

Touch devices default to Medium. The desktop checks do not establish an iPhone frame rate. On the iPhone with Bluefy and the YESOUL display, check frame pacing and temperature over a full ride, especially the lunar flyby, Saturn and the nebulae. Check Bluetooth effort response, screen wake, tilt, fullscreen safe areas and repeated world switches. Frame stats are available in Settings.

## Map credits

The three map files are served locally from `public/orbit`. The two Earth maps were resampled to 4096 × 2048. Clouds, aurora, atmospheric light and the moving terminator are generated separately.

* `day.jpg` uses July 2004 from [Blue Marble Next Generation with topography](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/), NASA Earth Observatory, Reto Stöckli and the Blue Marble team.
* `night.jpg` uses the 2016 colour composite from [Earth at Night / Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/), NASA Earth Observatory, Suomi NPP VIIRS.
* `moon.jpg` uses the 2K LROC colour map from the [CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/), NASA Goddard Scientific Visualization Studio, Ernie Wright (USRA), Noah Petro (NASA/GSFC) and the LROC team at Arizona State University.
