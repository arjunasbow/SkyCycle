# Amber Valley • Studio journal

The experiment began on `experiment/amber-valley-renaissance` at `2900ced`. After Brian’s first ride and review the work moved to local `main`. Brian is handling GitHub and hosting. [Open the comparison gallery](gallery.html).

## 24 December • Survey and layout

The old aerial world uses a straight, 2,560 m repeating flight strip, decorative race and a 48 m ribbon of water. Its road counterpart uses another 2,600 m strip, independent terrain and a movable finish line. The five-minute race already measures distance separately and the 60 Hz flight model can operate in a moving route frame. Keep the input, controls, goal calibration, recorded distance, effort and opponent decisions independent of presentation. Both views will use one geographic survey, mapped in metres. The new scene will load on demand. Retain the old scenes for reproducible before/after checks during the experiment.

The two supplied views inform the silhouettes. At Dürnstein look for a bright vertical blue-white accent against dark forest, long tile roofs at several heights, small irregular lanes, the tiled nave rising above the abbey and the high ruin behind it. At Aggstein give as much attention to the split crags, steep green apron and void beyond the courtyard as to the stonework. The gorge should open to pale limestone and a cool lake, with airy overlapping blue ridges. Afternoon light from the southwest, cream plaster highlights, blue-violet shade, natural limestone and a mostly green September. Theatrical scale belongs to the architecture and geography. Keep the closest human details at rider scale.

### Shared survey

Three.js, y up, east is +x, upstream is **u = −z**. Coordinates below are (x,u). River level y=0. Afternoon sun direction toward (−0.78, 0.62, 0.50) in Three world coordinates. Static objects may cast and receive, with local contact shadows for grounding. Prefer merged indexed opaque batches by district, mipmapped textures with conservative contrast and art-directed colour variation. Both WebGPU and WebGL must work without raw GLSL-only dependencies. Keep all assets local. Root scene disposal owns attached geometries, materials and textures. Geographic exports live in `src/game/amber/geography.ts`. All functions return Three z, and accept Three z unless named u. `ground(x,z)`, `river(u)` returning {x,half}, `roadAt(metres,lane=0)` returning {x,y,z,heading,grade,curvature}, heading from −Z toward +X in radians. Positive lane is rider right. Grade is dy/ds. `CIRCUIT` gives arc length, `station(x,z)` the nearest road distance, `roadGap(x,z)` the unsigned centreline separation. `HALF_ROAD` = 7.6 m. Deck y is the centre of the asphalt. Gentle crown of .08 m out to the edge. Terrain tucks under asphalt by .20 m. Ground, road, bridge and village grading belong to this survey.

- Ride from the market square (150,1020), y=7, heading downstream along the quay at x=150. A straight from u=1150 to u=890. Gateway centred at (150,910). The promenade lies west of the road, waterline x=119 between u=850 and 1200. Abbey, church, inn and stepped houses to the east on a shelf y=6.8 from x=128 to 240 and u=860 to 1180. Leave a 10 m setback each side of the road, more at the square. Smaller ruin centre (331,1080) on a high knob. Vineyard terraces rise around this shelf.
- Course through orchards and across a secondary crossing at u=680 onto the west bank, to the airfield edge near (−305,650), then forest. Swing northeast onto the long stone bridge, crossing at (0,1460), y=13, straight from x=−146 to +146. Up the terraced east bank to the viaduct outlook near (280,1610), turn back through the vines, descend into town from u=1180. Fixed festival arch at u=1006. Scored riding ends at 300 seconds wherever the rider is. Follow with a brief unscored ceremonial arrival at the permanent town line in the recorded order. No change to measured distance or the pack.
- Airfield launch meadow near (−320,−330). Village on the eastern bank, reciprocal flypast above the main bridge, then through an arch of the railway viaduct on the eastern side of the valley. Railway deck y=54, u=1810, flight opening centred x=210. Then a climbing sweep to a great castle astride the ridge x=160, u=2890…3100, floor y=160. Fly upstream along x=160 through the gate at u=2920, cross the court and leave over the drop at u=3070. Gorge, cascade, then lake beyond u=4440. A look back down the entire valley after breaking cloud. Lower lake cruise for the other ending.
- Canonical review harness will run on local Vite port 5194. Capture both perspectives, low/reduced and high, motion and sustained riding. Keep evidence separate from game assets.

### Working list

- [x] Survey, river, terrain, routes, banks, shared landmark clearances
- [x] Settlement, castle, bridge structures, train and shipping
- [x] Light, water, sky, mountain profiles, trees, orchards, vines and meadows
- [x] Course, airborne controls, targets, reciprocal encounters and endings
- [x] Cyclists, asphalt, spectators, fixed arrival and place labels
- [x] Integrated play, graphics fallback, resource lifecycle, pause, replay and diary
- [x] Visual passes, motion checks, automated coverage, profiles, gallery and review notes

### Survey checks

Laid out the two crossings at u=680 and 1460, the quay at x=119, the tributary and the river bends under the castle ridge. The 2,992.36-unit circuit travels 1.54 scene units per race metre, matching the enlarged cyclist models, so a reference-power ride reaches the village after about one lap. Never scale the simulation, rider rankings or diary. Both initial geography tests pass, sampling grades, curvature, the join, clearances and elevations. For the next pass check the tessellated surface at both bridge approaches and the loose gravel edges.

Reference studies included the supplied photographs and [the roofscape over the Danube](https://www.meinbezirk.at/niederoesterreich/c-lokales/stift-duernstein-im-pausenfilm-des-neujahrskonzertes-2022_a5081644), [the terraces of Spitz](https://romangritsch.at/impressionen/), [the long spine of Aggstein](https://megaconstrucciones.net/?construccion=castillo-aggstein) and [the view toward Dachstein from Gosausee](https://www.eurobike.at/en/blog/sustainability-report-1-2026-eurobike). No external image files are used in the world.


### Flight line and sightlines

At reference power the path enters the mill bridge about 53 s, reaches Marienfels 68 s, the reciprocal bridge 93 s, the railway 113 s, Falkenstein 178–185 s, the cascade 226 s and lake 261 s. Lift and lateral controls operate relative to the climbing and turning line. Gold, blue and balloon hits use the original swept collisions with 100, 200 and 250 points respectively. Scenic flight returns downstream in a continuous loop. The seven survey and course tests include a complete five-minute fixed-step simulation. The first sightline pass found a crest across the railway and an obstructed meadow turn. Lowered both, graded the brook and rechecked the whole path every six scene units.


### 25 December • First integrated ride

Both rides now load the same live scene through Game. The survey, sky, water and locally painted surfaces, abbey and street, two bridge structures, viaduct and train, castle massing, timed return to the square, plane-relative gates, pack, flyer, bird and alpine reversal are connected. First combined renders on Edge WebGL and WebGPU worked. In the first WebGL sample, the upper bound reached 572k triangles around Marienfels even before planting. The full view and reflected scene need simplification. Changes to check include the high water highlights, distant mountain walls, camera on the bridge, patches of unplanted slope, road furniture and castle interiors. Continue with planted terrain, agricultural and airfield models, shipping, cascade and lake, animated finish, integration and verification. Recreate local sheets with scripts/amber-review.py on port 5194.


### Woods, water and the view from the bend

Planted the shared canopy by the rendered elevation of each root, with forked trunks and broader overlapping leaf sprays in the rider's avenue. Retuned water glints and the bridge encounter. At first the west rail tunnel pulled a strip of ground above the river, leaving a white gap. Regraded the edge and added a regression check. Lowered the field on the brook and eased the line of sight toward the viaduct. In the new road sequence the train crosses between 210 and 223 s. Verified the new foliage on both backends. All eight survey and course tests passed. A WebGPU frame around the bridge still reported 1.27M triangles across passes, so reducing the cost of the mirror and outer terrain remains important.


### Airfield, farms and the wine terraces

Two historic timber hangars serve the meadow and its roadside end. The same painter supplies the sign, homes, barns and press houses as the village. Added pasture, apricot trees, cut hay, cattle, flower beds, ruts, marker posts, fences and drainage. Moved the windsocks and removed a few trees after a cycling-height pass showed the winged wheel hidden. The retaining courses rise along the curves of the east bank, leaving paths for the harvest. Toned down both vine colours, cut back the rows at the road and put warning chevrons around the tight bend. Rechecked at 28, 76, 105, 166, 216, 236, 247 and 279 s and in the finishing procession. TypeScript check clean.


### Inside Falkenstein

Added original heraldic fabrics, lancets and shutters from scripts/fortress-panels.html, a winding drum on the cistern, broken stone and wild grape, a timber gallery, and stairs up to the surviving chapel. The first low pass revealed that a spur of rock hid the chapel doorway. Shifted the joint in the ridge and planted paired clumps of grass, keeping the flight opening from both directions. The annexes use the existing material and the roofline survives at road distance.


### From the river to Spiegelsee

The paddle steamer follows the waterway, drawing a wake and moving out of the channel to pass the abbey landing. It was visible at 38–46 s by road and 60–68 s in flight. Gravel bars follow the curves of the channel. The lake has a church, landing stages, traditional houses and sails with bowed panels. The two drops of Silberfall follow the actual cliff. The flight now turns towards the falling water, passes along the mist and turns back toward a glimpse of the lake. Checked 207–273 s into the journey and started an instrumented breakdown of frame costs. Weakest areas in this review were the coarse shape of the outer ridges and the dark, stretched treatment of some mountainsides.


## 25 December • Playable checkpoint

The lake cruise and the earned climb now have separate endings. The climb passes through cloud and looks back over the valley with an airship and gliding birds. Reduced distant terrain and reflection work, checked for water showing through banks along the river and lake, and added a regression test. The review script can report costs by mesh.

All 180 automated tests and the local production build passed. Vite still warns about the size of the Three.js bundles. The Edge WebGPU interface check ran both flight endings, a five-minute race, group riding, an unlimited scenic circuit and switching to the other worlds. The test drives simulated power with accelerated time and checks the diary in isolated browser profiles. Run `python scripts/amber-ride-test.py` with Vite on port 5194 to repeat.

At this checkpoint Brian asked for a playable build while credits ran low. Frames and run logs are in the local ignored directory `.local/amber`.

## 25 December • The ride to St. Leonhard

The first ride highlighted a conflict between aiming for the rings and keeping average power above the reference. A clean run now earns the climb outright. The last of 27 targets is the blue gate over the far castle wall, around 3:05 at reference effort. All the scoring balloons in arcade mode are on the guided line. Scenic flight keeps the optional side balloons and its full return loop. We made the neutral lift response more forgiving for the arcade gates. Starting with zero power leaves the first ring untouched.

From the castle the flight eases into a glide that uses the remaining time to arrive beside St. Leonhard at five minutes. Riders still have pitch and lateral controls in the gorge. The approach levels out near the church. If a rider is too far away at five minutes the view dissolves to the quay rather than racing through the valley. Both endings leave the diary clock at 300 seconds.

Added braced wings to the propeller bike and its shadow on the bridge. The hangar’s four feathers and spoked wheel now identify SkyCycle in the header, footer, browser tab and on race banners. A compact version fits the tab. The woods above the flying field are now Fuchsenwald.

The first waterfall pass had tall pillars with small flat tops. Shortening the rocks alone exposed their lower edges. Silberfall now drops from a 93 m shoulder with broken stone bands that follow the terrain. The western lakeside has a gentler slope, a paved quay, small launches, tower trim and a clock. Checked the approach to the village, both endings, and the meeting at the bridge in moving and still captures.

Reviewing frame-to-frame brightness in the two silent films revealed that the race camera was rising into the finish banner at about 307.8 seconds. The arch begins 4.875 m above the road. The camera now remains below 4 m at the crossing and rises after it passes the banner. A regression test follows both camera settings through the finish at 60 Hz.

### Repeating the checks

Use a local Vite server on port 5194 with Edge, Python Playwright and Pillow. The film option also needs FFmpeg on the path or in the FFMPEG environment variable.

```sh
python scripts/amber-ride-test.py --label desktop
python scripts/amber-ride-test.py --webgl --size 844x390 --label landscape
python scripts/amber-ride-test.py --webkit --webgl --size 844x390 --case summit --label webkit
python scripts/amber-ride-test.py --live --case summit --label sustained
python scripts/amber-review.py flight --times=-1,-2,0,51,65,91,110,161,178,185,230,282,300,312,319,327 --webp --size 1056x594
python scripts/amber-review.py road --mode road --times 0,7,77,112,188,216,237,304,306.7 --webp --size 1056x594
python scripts/amber-review.py crossing --mode road --film 181-192 --fps 30
python scripts/amber-review.py arrival --film 218-236,287-328 --fps 30
```

The [gallery](gallery.html) compares the earlier procedural worlds, still available through `--baseline`, with the shared valley. All 31 images came from local renders. Use the arrow keys to move through a ride. The comparison tab switches between versions. The times refer to simulated effort at the reference setting. The two overlooks use independent cameras.

### Verification notes

- 188 automated tests passed. The accelerated browser runs covered both five-minute endings, the road race, scenic and group rides, pause, replay, saving and switching worlds. Edge ran WebGPU and WebGL. At 45 W with a 50 W reference the player cleared 27/27 and earned 3,900 points. At 45 W with a 36 W reference a run missing 20 targets received the lake ending.
- A wall-clock WebGPU flight at High in a 1264 × 800 desktop window reached the end of scoring in 300.04 seconds. Simulated 45 W against a 50 W reference cleared 25 rings and two balloons. The ascent played and the completed diary remained at five minutes. Browser callbacks averaged 139.8 per second with a 7.1 ms 95th percentile interval and nine intervals above 34 ms. These are browser scheduling measurements on this computer.
- Ten short WebGL samples on the desktop Radeon 780M at 844 × 390, Medium, showed 7.0–7.1 ms at the 95th percentile between browser frame callbacks. These samples cover the bridge, village, castle, falls, lake, airship and finish. The simulation runs at 60 Hz.
- Windows Playwright WebKit passed the timed flight and race. Page screenshots sometimes lost the canvas layer after adaptive resizing, also reproduced with a plain WebGL canvas. Direct reads of the WebGL buffer still showed the village, climb and race finish. Verify on a physical display before drawing conclusions about iOS.

### The way home and the Marienfels finish

The Edwardian flyer wears a leather cap, brass goggles, a shearling-trimmed coat, gauntlets and boots. The scarf trails from the collar in two strips. Reduced effects holds the cloth still. The same pilot passes over the bridge during the road ride. After the earned flight through cloud the last screen reads **The way home**.

Two foxes stand just off the left verge in a small opening in Fuchsenwald. The [gallery](gallery.html) catches the pair at 1:53 and includes a portrait of the pilot.

All six riders now start level. One circuit brings them back to Marienfels after about 1.94 km. When two wheels cross within a single simulation step, the game calculates which crossed first and records everyone's position at that instant. The finish camera follows the riders for another 3.8 seconds with the diary closed.

Local checks covered a player win at 4:04 and Maya winning at 4:54 with the player in sixth. In both accelerated Edge runs the result and diary agreed through the finish shot and replay. WebGPU also covered both flight endings, unlimited rides and switching worlds. WebGL repeated the ascent and Maya’s win at 844 × 390. The unit tests include races lasting longer than five minutes and two arrivals within a single step.

### Outstanding hardware checks

- [ ] Run both rides on iPhone with Bluefy, including rotation, full screen and the mirrored display.
- [ ] Check the lift cues, power dropouts, reconnect and diary with the physical trainer.
- [ ] Measure sustained frame pacing and temperature on the phone at each detail setting.
