# Amber Valley • Studio journal

Work on `experiment/amber-valley-renaissance` only. Baseline `2900ced`. Keep release branches and hosting unchanged.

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

- [ ] Survey, river, terrain, routes, banks, shared landmark clearances
- [ ] Settlement, castle, bridge structures, train and shipping
- [ ] Light, water, sky, mountain profiles, trees, orchards, vines and meadows
- [ ] Course, airborne controls, targets, reciprocal encounters and endings
- [ ] Cyclists, asphalt, spectators, fixed arrival and place labels
- [ ] Integrated play, graphics fallback, resource lifecycle, pause, replay and diary
- [ ] Visual passes, motion checks, automated coverage, profiles, gallery and review notes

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

The requested priority at this checkpoint is playable code. Leave GitHub and deployment to Brian. For the next visual pass, review the distant hillside above the railway, the final ridge and lake banks, and the visibility of the riders from the air. Inspect continuous footage, assemble the comparison gallery from the captures, and measure sustained riding on hardware including iPhone, Bluefy and a physical trainer. The existing frames and run logs are in the local ignored directory `.local/amber`.

