# Hard Flip

[Download Hard-Flip.html](https://github.com/miguelsolorio/hard-flip/releases/latest/download/Hard-Flip.html) and open it in a WebGL 2 browser to play offline. The file contains all six locations, skaters, artwork, fonts and music. For a persistent origin across builds, run `npm ci` and `npm run dev` and open the local URL. Scores are stored locally by browser, park and mode.

## Skate together

In the online build, choose the same location and press **Skate now**. Free Skate and 2 Min Session share one room for each of the six parks. Up to eight guests can ride together. Green numbers identify other riders on the map. On software-only WebGL, the game draws up to two nearby guests in 3D and tracks everyone on the map. Your scores, timer, collisions, stars and breakable scenery stay local.

**Online** shares your selected rider and movement with the other guests. Switch to **Solo** from home or Pause to remember that preference on this device. Leaving the run, pausing or opening the map or camera releases your place. The map shows a snapshot of guests at pause. Resume to reconnect. If a park fills up or the service goes offline, you can keep skating while the game retries. The standalone download always runs solo and contains no multiplayer connection.

See [Multiplayer setup](MULTIPLAYER.md) for local play, tests and deployment.

## Hard Flip FM

Open **Radio** from the home screen (speaker icon on touchscreens) or **Sound & radio** from Pause. Choose **Punk rock** for guitars, shouted vocals and fast drums, or **Hip-hop** for UK rap, drill and trap. Each station rotates through three [artist recordings](ART.md#hard-flip-fm). Skip to the next track or follow the credits to the artist's page. All audio plays offline. The credit links open in a browser when you're online.

Your station and Music and Effects settings are saved locally. Pausing stops playback until you preview the station or resume your run.

Listen for the board flick to climb as you link tricks. A short camera snap marks a bank. At 1,000 points or 3× you get a scratch, and at 5,000 points or 6× a crowd reacts. A goal gets a close-up shout from the crew. A new high score at the end of the run gets the full crowd.

Hear the gameplay mix (`review/audio-v2/Hard-Flip-FM.mp3`) · Sample all six tracks (`review/audio-v2/Six-tracks.mp3`)

## Ride

Choose a skater and a location using the arrows or open each row to compare options. Select **2 Min Session** for a timed high score or **Free Skate** for unlimited practice. Start with **Skate Now**. The skater cruises automatically.

### Xbox controller

Connect the controller to your device over USB or Bluetooth. Focus the game and press **X** to open the Gamepad guide. The home screen shows **Xbox connected** or **Controller connected** when the browser detects a standard gamepad. If the browser blocks access, try the local URL from `npm run dev`. A click or key press may be needed to enable sound.

Use the left stick or D-pad to navigate. Press **A** to select and **B** to go back. From home, **Y** shows high scores, **Menu** opens Radio and clicking the right stick opens Features. When skating, losing the active controller pauses the run. Reconnect and press **A** to resume, or continue with the keyboard or touch controls.

| Move | Keyboard | Xbox / standard gamepad |
| --- | --- | --- |
| Push or brake | W or S | Up or down |
| Turn, spin or balance | A or D | Left or right |
| Charge and release an ollie | Space | A |
| Flip or grab | J or K | X or B |
| Grind a rail or table edge | Hold L | Hold Y |
| Manual | Hold I | Hold LB |
| Special when full | U | RB |
| Park map and fast travel | M | Click right stick (R3) |
| Reset position | R | View |
| Retry last drop-in after fast travel in Free Skate | T | Click left stick (L3) |
| Dismiss the first combo tip | H | LT |
| Pause or end a run | Esc | Menu |

Arrow keys also work. On touchscreens, drag the fixed bottom-left joystick up to push, down to brake, or sideways to steer, spin and balance. Drag diagonally to combine directions. Release to coast. Use your right thumb for tricks, including holding and releasing Ollie to jump. Tap ★ when Special is full. Open **Controls** for the directional trick list.

**Big air** — At a halfpipe, turn across the flat toward either wall. Build speed with **W** and hold **Space** up the transition. Keep it held for an automatic pop at the lip, or release early for a lower arc. Faster, straighter approaches give you more height. On a launch ramp, speed also carries you farther across the gap.

**Grab → spin → special** — Once airborne, let go of Push and hold **K** for an Indy. Hold **A** or **D** to rotate, then release to line up the landing. With a full special meter, tap **U** during the grab to release into your skater’s special. Start it before the apex on a big air so you have time to finish. You can also chain into a flip with **J**. Holding Grab alone lets go automatically for touchdown.

Hitting a rail, table or bench slows the skater and turns them away. Ollie early to clear it, or use a ramp to ride onto a table. With enough speed and a straight run-up, holding **Push** helps you hop over a low crossbar. The assisted hop earns no trick points. Compare obstacle reactions (`review/collisions/index.html`).

Line up with a rail or table edge, then hold **Grind** (L, Y or the touch button). Choose a direction as you catch it or within the first 0.32 seconds of a neutral catch. Release the direction while keeping Grind held, then tap left or right to balance. Steer as you release Grind to choose which side to land on.

| Direction | Contact |
| --- | --- |
| None | Both trucks (50-50) |
| ← or → | Middle of the deck (Boardslide or Lipslide) |
| ↑ or ↓ | Front truck (Nosegrind) or back truck (5-0) |
| ↑ + ← or ↑ + → | Left or right edge |

For your first 3× combo, tap **J**, hold **I** as you land, then tap **K** from the manual. Release **I** during the grab and ride away. The opening tip highlights each step and disappears when you clear the goal. Tap its × to dismiss it.

You can also tap J, then K as the first flip finishes to do both tricks in one jump. To keep scoring across landings, connect tricks with manuals, grinds or terrain transfers. Starting a new jump on flat ground banks the previous line. Nudge left or right to balance. After a fall, release Manual before holding it again. The HUD explains the cause of the fall. Bailing loses unbanked points.

The two-minute clock starts on the first fresh frame after loading. Finish your last combo after zero to bank it.

## Photo mode

Press **C** during a run or open **Photo mode** from the pause menu. Drag to orbit the frozen rider, use the wheel or the zoom control to frame the shot, and adjust the camera height. Toggle **Portrait** to frame the skater’s face, then toggle it off to restore the previous composition. **Save PNG** exports the game view without the controls. Press **C**, **Esc**, or **Resume** to continue.

Inspect the current skin, hair, clothing and accessories (`review/materials/index.html`). Compare the previous rigs in 18 views and watch the slow-motion reel (`review/rig/index.html`). The first Blender pass (`review/characters/index.html`) is available separately. The clips use the same procedural rig as gameplay. The game reduces render resolution, shadows and post-processing when frame time rises. Photo mode restores the higher render resolution and uses the full lighting pass on supported devices.

## Explore

Open **29 Features** from the main menu, press M or R3, or open the game with `#features` in the URL. Pick a photo to start Free Skate in the pictured park with your selected skater. Reset returns to that feature. Your previous park and mode settings return when you exit to the menu.

### Three new locations

Choose **Location** on the home screen for all six destinations. Each has 25 connected spots, 25 stars, two hidden rooms and separate timed and Free Skate records. See the new locations in play (`review/locations/index.html`).

| Destination | First line | Try next |
| --- | --- | --- |
| Bellwood High | Hold Grind on the lunch tables and carry on under the campus clock. | Grind the stepped seats at Varsity Row (06), flip over hurdles at Hall Pass (10), or catch a sideline bench at Hoop Dreams (19). |
| Freight 88 | Ride the cargo bridge through the loading aisle, then push straight into the loop. | Ride a steel I-beam at Cold Press (02), grab off the pallet stacks at Dispatch (05), or manual along any belt at Packing Line (06). |
| Mercer St. | Jump the parked cars and cross under the elevated train toward City Hall. | Grind the subway handrails at Broad Street (03), flip through the roadworks at Fire Lane (07), or link painted curbs at Sidewalk Sale (12). |

Pacific Park, Skyline and Neon Yard each offer these 20 classic features with their own layouts. Their starting halfpipes are still at spot 13.

| Line | Features |
| --- | --- |
| Vert and transitions | Halfpipe, bowl, cradle, volcano, spine |
| Carving | Snake run, rollers, pump track, storm drain, pyramid hip |
| Street and grinds | Funbox, stair set, fountain, rainbow rail, picnic tables |
| Stunts | 360° loop, mega ramp, roof gap, car jump, cargo bridge |

Follow the arrows into either end of the loop while riding or holding a manual. The camera switches to a side view as the board locks onto the track. Completing the loop earns 1,000 base points. Flip or grab immediately on exit and bank the line to clear the goal. From the map drop-in, carve left after the loop to reach its star. At the car jump and roof gap, clear the gap at speed or link a trick to the crossing. At the picnic tables, grind a table edge to clear the goal. Try adding a grab off the end.

Each location measures 250 × 304 m. The 25 spots in each park connect without loading screens. Start at spot 13 and follow the painted run-ins to find new lines. Open the map with **M**, **R3**, or a tap on the mini-map. Select a spot and press Enter, A, or Fast Travel to face its approach. The map pauses the clock. Traveling drops the active combo and preserves your banked score, special meter, goals and stars. In a regular run, Reset returns you to spot 13.

After using the map in Free Skate, choose **Retry last drop-in** from Pause or press **T** or **L3**. This returns you to your last fast-travel destination and drops only the active combo. Reset still takes you to spot 13 or your original feature-picker start.

The cyan arrow marks your position. The orange frame marks your destination. In **Spots**, hover for a name or select a spot to see its details. Switch between **Spots**, **Stars** and **Aerial** with **E**, **RB** or the view buttons.

Ride up the inside of a halfpipe, bowl or cradle. Coast, release an ollie, or tap Flip or Grab to turn back in. A charged ollie releases automatically at the lip. Approach at an angle to travel along the wall. To fly out, hold Push without jumping. To grind a halfpipe’s coping, approach at an angle and hold Grind. Try Breaker Bay in Pacific Park for a bowl, Switchyard in Skyline for a rainbow rail and Moon Gate in Neon Yard for stairs.

Each spot has a challenge worth 1,000 points and a gold star worth 500. Every fifth star adds another 2,500 points. The landing spot determines challenge credit. The full map tracks visits, goals and stars for the current run. Free Skate gives you unlimited time to collect the set.

### Secret rooms

Use the map to find **Picnic tables** or **Fountain** for table grinds. Look for striped loading bays at **Cargo bridge**, **Roof gap** and **Car jump**. Skate into the lightning-bolt crates for 100 points per stack.

Two walls of crates hide secret rooms in each park. Look for the painted arrows leading to a shutter between spots. One room is beside the starting line.

Enter a room for 1,000 points and a blue outline on the map. Inside, follow the arrows and ollie through the glass for another 500 points. You can use the opening in either direction for the rest of the run. Reset and fast travel preserve discoveries and damage. Restart the run to restore the crates and windows.

## Development

- `npm ci` installs the dependencies.
- `npm run dev` launches Vite.
- After a build, `npm run test:audio` checks reward progression and verifies audible offline playback, station switching, automatic track changes, saved settings and pause/resume.
- `npm run build` writes the web build to `dist/` and regenerates `Hard-Flip.html`.
- `npx playwright install chromium` installs the test browser.
- Run `node tests/location-tour.mjs` after building to check the new locations offline and refresh the gameplay gallery (`review/locations/index.html`).
- Run `node tests/location-motion.mjs` for consecutive gameplay frames and the north jump on Mercer St. Run `node tests/location-performance.mjs` separately to measure opening runs across all six locations.
- After building, `node tests/gamepad.mjs` simulates an Xbox controller in a second slot and tests menu and gameplay input, disconnect and reconnect offline.
- After building, `npm test` checks rider motion, scoring, pedestrian clearance, spawns, terrain, stars and rail heights across all 150 spots and plays the standalone file with keyboard and emulated touch controls. `npm run test:photo` checks the photo controls, PNG export and resuming a run. `npm run test:timed` plays a full two-minute session and checks score persistence. Set `BASE_URL` to test a running server instead.

Original menu artwork and prompts are documented in [ART.md](ART.md). The game uses Three.js, Lucide, Anton, Barlow, Barlow Condensed and Permanent Marker. Their notices are embedded in the standalone file and written to `dist/licenses.txt`.

## Graphics review

Paths under `review/` throughout this guide refer to local development captures and are excluded from the public checkout.

Compare coasting before and after the re-rig (`review/movement/coasting.mp4`) or watch all three riders at skating speed (`review/movement/skating.mp4`). The second video pairs the chase camera with a side view of the same run through Pacific Park. Each rider coasts, pushes, crouches, kickflips, grabs an Indy and rolls away. Both videos use gameplay lighting and resolution. Capture notes and checks (`review/movement/README.md`).

Pacific Park (`review/neighborhood/pacific-park.jpg`) has a working Ferris wheel, surf and a boardwalk. Skyline (`review/neighborhood/skyline.jpg`) and Neon Yard (`review/neighborhood/neon-yard.jpg`) have several rows of buildings between the park and the distant skyline. The sky and farthest city lights use panoramas. The nearer streets, roofs and pier are 3D, so their positions shift against the horizon as you skate.

Watch the Pacific boardwalk preview (`review/Pacific-boardwalk.mp4`). The public path stays outside the three original parks. Cyclists and inline skaters pass joggers, dog walkers and people stopping for coffee. At Pacific Park, the path descends to the beach, where a second trail follows the waterline. Watch for foam rolling onto wet sand and sailboats rocking at anchor. Distant people use simpler models. Neon Yard renders wet reflections with a second camera.

Compare earlier gameplay captures (`review/index.html`). On slower devices the game automatically reduces render resolution, shadow resolution and reflection frequency while retaining full-resolution controls. The articulated skaters are stylized 3D models, and clothing can intersect in deep crouches.
