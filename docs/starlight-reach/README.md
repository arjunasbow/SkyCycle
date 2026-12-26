# Starlight Reach

[View the flight and both endings](voyage.jpg) · [See the homecoming on a phone-sized screen](home.png)

Starlight Reach opens above Europe before dawn. The flight passes the Moon, two broken arches in the asteroid belt and Saturn’s rings. Beyond the rings, two young stars light up the dust around them. The last spiral reprises the warm centre and blue arms of the galaxy in the Palace of Light.

## Riding

Choose **Starlight Reach → Arcade course**. The scene changes with the clock, so everyone reaches the final galaxy. Pedalling and steering determine which beacons you collect. Follow **Aim for** to climb and descend. Auto-steering helps horizontally. Thirty seconds on course with active pedalling brings Sputnik alongside.

* Gold rings earn 100 points. Blue beacons earn 250 and use the original balloon hit volumes. Optional side beacons count too.
* Any 20 hits across laps earn the homecoming. The counter shows **Earned** as soon as you qualify. There is no separate speed or power threshold.
* The score and diary close at five minutes. Riders who qualify travel through the ring and return to Earth over the next 25 seconds. The alternative view holds the galaxy and distant ring for a ten-second ending.
* **Scenic ride** keeps the controls and collectibles. After the galaxy it dissolves into a new departure, repeating every 316 seconds.

## Visual review

The contact sheet uses the WebGL scene in desktop Edge at 1280 × 720, High detail. It omits the HTML overlay. The review script advances flight physics in 1/60-second steps, with horizontal assistance and rounded 50 W guidance updated twice a second. That run cleared 48 beacons. Negative timestamps use steady 45 W against the same 50 W reference. The second ride collected one beacon. These simulated rides check feasibility and both outcomes. Human reaction time and measured bike power will vary.

| Time | View |
| --- | --- |
| 0:00–0:45 | Observatory, sunrise and the receding Earth |
| 0:45–1:20 | Moon, low pass and Earthrise |
| 1:20–2:00 | Fractured arches and comet |
| 2:00–2:50 | Saturn, ring crossing and Enceladus |
| 2:50–3:50 | Interstellar dust and binary stars |
| 3:50–5:00 | Spiral arms, galactic plane and gravitational lens |

For repeatable frames, start Vite with `npm run dev -- --host 127.0.0.1 --port 5194`. With Python, Playwright, Pillow and Edge installed, run the following in a second terminal. The captures go into `.local/orbit`.

```powershell
python scripts/starlight-review.py --quality high --width 1280 --height 720
python scripts/starlight-review.py --sheet endings 299 300 302 304 307 312 316 320 324 -310
```

## Rendering and device checks

Space uses WebGL with local GLSL shaders, adaptive resolution and three detail levels. The sky tracks the chase camera independently of course resets. Surface relief, arches, boulders and ice use geometry. The planets and gravitational lens use analytic projections, the nursery uses layered translucent gas and dust, and the galaxy combines a tilted disc with a three-dimensional point field. The lunar terrain is an artistic landscape. Planet sizes, distances, lighting and timing are composed for the ride.

Touch devices default to Medium. The desktop checks do not establish an iPhone frame rate. On the iPhone with Bluefy and the YESOUL display, check frame pacing and temperature over a full ride, especially the lunar surface, ring crossing and nursery. Check Bluetooth effort response, screen wake, tilt, fullscreen safe areas and repeated world switches. Frame stats are available in Settings.

## Map credits

The three map files are served locally from `public/orbit`. The two Earth maps were resampled to 4096 × 2048. Clouds, aurora, atmospheric light and the moving terminator are generated separately.

* `day.jpg` uses July 2004 from [Blue Marble Next Generation with topography](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/), NASA Earth Observatory, Reto Stöckli and the Blue Marble team.
* `night.jpg` uses the 2016 colour composite from [Earth at Night / Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/), NASA Earth Observatory, Suomi NPP VIIRS.
* `moon.jpg` uses the 2K LROC colour map from the [CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/), NASA Goddard Scientific Visualization Studio, Ernie Wright (USRA), Noah Petro (NASA/GSFC) and the LROC team at Arizona State University.
