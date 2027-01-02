# Yavatmal Ultra-Realism (Three.js WebGPU + TSL)

An ultra-realistic Three.js r185 **WebGPU + TSL** open-world edition of **Yavatmal · Postal Ground (Samata Maidan)**, Maharashtra — running the full 1-to-1 gameplay simulation underneath a photorealistic PBR rendering pipeline.

## Highlights
- **Real OpenStreetMap Layout**: Postal Ground (Samata Maidan), B C Mor Marg, Tiranga Chowk, Natraj Music Academy, and surrounding streets.
- **Photorealistic Rendering (Three.js WebGPU + TSL)**:
  - **4 Weather & Lighting Modes**: Golden Hour, After Rain (Monsoon wet-asphalt puddles with sky reflections), Afternoon, and Dusk Lights (glowing streetlights, lit building windows, backlit Marathi/English shop boards, and vehicle lights).
  - **GTA 6-Style Filmic Color Grading**, deep Poly Haven CC0 PBR normal mapping, ground-contact ambient occlusion, SSGI + SMAA, HDR filmic bloom, and **high-speed radial motion blur** on NOS boost.
  - **Procedural Multi-Branch Indian Trees** (Neem, Peepal, Banyan with aerial roots, blooming Gulmohar) with TSL wind sway and backlit sun translucency, plus bougainvillea median shrubs.
- **1-to-1 Open-World Gameplay**:
  - Original 16-bone photogrammetry-scanned Tapori Hero, 8 distinct Indian townsfolk, Maharashtra Police, Indian Army, and Dadas.
  - Ride the motorcycle (`F`) with NOS boost (`Shift` / `N`), steal traffic cars (`F`), drive the Army Tank, fly the Natraj rooftop Armed Helicopter, play Cricket & Football in Postal Ground, fly the Jetpack, shop at Shakti Armoury (`E`), and trigger real 3D crashes, gun muzzle flashes, tracers, RPG rockets, and volumetric FBM fireball explosions.

## The new edition, built in Blender
Two pages, next to the earlier game in `showcase/`, which is unchanged:

| Page | What it is |
| --- | --- |
| `aaa/` | The open-world game: free roaming, jobs, Smash run, tour |
| `survival/` | Online last-one-standing match on Samata Maidan, 2 to 4 players (or against bots). Opens from "Online survival" in the start menu |

Live: https://yavatmal.vercel.app/aaa/ and https://yavatmal.vercel.app/survival/

Everything you see is made by the Python scripts in `blender/` (Blender 5.3 as the `bpy` module) from the game's own OpenStreetMap town, so the picture and the collisions are the same faces.

| Script | Makes |
| --- | --- |
| `export_world.mjs`, `city.py`, `light.py` | The town, its roads, and the baked sky light and long shadows |
| `realmap.py` | the real buildings: about 9,400 outlines and their measured heights, cut into boxes, turned to their streets (writes `aaa/realmap.js`) |
| `landmarks.py` | Westend Mall, State Bank Chowk, the Tanga Chowk market hall and the Durga shrine, modelled on their real ground plans |
| `bicycles.py` | the Indian roadster cycle and the cycle rickshaw, in parts that turn |
| `sounds.py`, `music.py` | the sound bank and the songs of the radio |
| `solids.mjs` | what is drawn is solid: boxes measured on the real meshes |
| `kit.py`, `kit_mesh.py`, `kit_pack.py` | 32 shop, home and office fronts, rendered in Cycles |
| `signs.mjs`, `livery.mjs` | Marathi and English shop boards, bus and rickshaw livery |
| `trees.py`, `trees_pack.py` | Neem, rain tree, peepal, banyan, palm, hedges |
| `people.py`, `person.py`, `wardrobe.py`, `mh.py`, `people_pack.py` | The hero and the townspeople |
| `motion.py`, `mocap.py` | Walking, running, fighting, falling, from motion capture |
| `vehicles.py`, `tank.py`, `weapons.py`, `cover.py` | ST bus, e-rickshaw, tank, weapons, arena cover |
| `cars.py`, `cars_models.py`, `skyline.py` | The four cars (hatchback, saloon, SUV, old taxi) with cabins, lamps and a driver; the skyline that shines in their paint |
| `twowheelers.py` | the RX100, the Bullet, scooter and moped, in parts that steer, spring and turn |
| `events.py`, `bonfire.py` | what the street scenes need: drums, tents, stalls, snacks for the hand, the fire |
| `famous.py`, `painted.py` | what Yavatmal is known for, on its real ground: the Free Methodist English School, Azad Maidan with its stand and gate, the akhada, the clay modeller's workshop, the Durga pandal |
| `story.py`, `story_art.mjs` | the things of the story: Aaji's chiwda stall, the giant kadhai, cotton, the goddess, sweets, boards and pictures |
| `goods.py`, `shops.py` | pictures of what the shops sell; which shop stands where |
| `arena.mjs` | The survival arena's walls and walkable ground |

**Story: The Taste of Yavatmal.** Ten missions in and around Azad Maidan (start menu, or the yellow mark at the stall): Aaji's chiwda, the school bell, protection money, the stolen masala tin, cotton day, the akhada, the goddess on the tractor, the power cut, and the biggest chiwda in the world. `aaa/story.js` is the engine (scenes, marks, fights, loads, saving), `aaa/missions.js` the missions, `aaa/famous.js` the life of the places. The people of the story are made up; the places and customs are Yavatmal's.

Survival rooms run in `api/room.js`, a WebSocket function on Vercel. GitHub Pages can serve both pages, and the rooms then still run on Vercel. To play with your own room server: `npm install`, `npm run room`, then open `survival/?server=localhost:8790`.

Every task of the story says what to do, where and how: a short card with the piece of map when it starts (`Z`, or a tap on the panel, shows it again), a gold mark with name and distance over the place, gold arrows on the ground and the way on the minimap and the big map. `blender/nav.mjs` makes the net of walkable and drivable ground (`aaa/assets/nav.bin.gz`), `aaa/nav.js` finds the way over it, `aaa/guide.js` shows it.

## Android app
`android/` holds a small app shell that carries the whole game and plays without internet; only online survival rooms need it. `python3 android/build.py` packs it with the Android SDK tools (see the top of the file for the paths and the signing key). Android 7 or newer, with an up-to-date Android System WebView.

The app carries the whole of Yavatmal, not only the loop round the Postal Ground that the browser has: about 10 by 10 km in 1,800 squares of 256 m that come and go round the player. Outlines, heights, streets, street names, trees, water, hills and the places of temples, statues, petrol pumps, bus stands, stations and gates come from open map data; the look of a house (colour, balcony, roof, shop front) is worked out from its size and its street, because there is no open picture of every house. The steps are `blender/metro_sites.py`, `metro_map.py`, `metro_marks.py`, `metro_boards.mjs`, `metro_city.py`, `metro_light.py`, `metro_ways.py`, `metro_names.py` and `metro_pack.py`; in the game `aaa/metro.js` brings the squares, `aaa/ways.js` the traffic, people and routes, `aaa/citymap.js` the map.

Version 2.1 makes the town as it lies in the satellite picture: some 82,000 houses (most from the open outlines, about 6,200 that only the height raster of 2023 or the Sentinel-2 pictures of autumn 2026 show, see `blender/metro_found.py`), round N. P. School No. 10 in Gandhi Nagar the trees, some forty roofs, the overgrown lake and the nalas set by hand after what a satellite picture shows (`blender/metro_hand.json`; the same file adds some 360 houses and 390 lanes all over the town, the old centre included, which no open data has), ground as green as Sentinel-2 saw it on 27 October 2024, garden trees and plot walls, cotton, tur and soybean fields in rows, stalls, parked bikes and people in every quarter, streams, bridges, railway crossings, the stadium, the main bus stand, churches, the gurudwara, cinemas, and twelve Navratri pandals. A second story chapter, "The Whole Town" (`aaa/chapter2.js`), plays out there. The people and what happens to them are made up. The map tab of the pause menu shows how much of the town round the player is loaded.

## Don or police
The story asks at the start which side you take. The Don fights his way from one stolen purse to the top of Yavatmal and then has to stay there, because new rivals keep wanting a quarter of the town; the police officer takes the same gangs down one by one and then guards the quarters (`aaa/sides.js`, `aaa/tales.js`, `aaa/throne.js`). The browser has the short version, the app the full one out in the whole town. All names, gangs and events are made up.

Both sides fight with weapons of their own (`aaa/arsenal.js`, `aaa/strike.js`): talwar, iron chain, chain saw and katta, or lathi, baton with riot shield, service pistol and shotgun, in combos, heavy blows, a charged state and a filmed finish for the last man standing. In free roam, people who talk to you can be answered, politely, cheekily or rudely, and a rude answer may end in a fight (`aaa/banter.js`). The round button in the upper left corner opens the cheats (`aaa/cheats.js`).

## Picture on phones
`aaa/clear.js` draws the town with about 40 % of the screen's pixels, each time shifted by a fraction of a pixel, and adds up what the last pictures saw, so that the result is as sharp as the full picture at about half the work. What is saved goes into contact shade, short shadows where things touch, light round the edges against the sun and film colours (`aaa/post.js`; Settings, Colours: Natural turns the film colours off). `?clear=0` in the address shows the old way. `aaa/moves.js` tells it how every vehicle, person and animal moved since the last picture, so that they stay as sharp as the street behind them and leave no trail.

## Controls
- **`W A S D` / Arrows**: Move / Drive
- **`Shift`**: Sprint (on foot) / **NOS Boost** (in vehicle)
- **`Space`**: Jump (on foot) / Skid (in vehicle); with the throttle open it burns rubber
- **`X`**: Wheelie, with the brake a stoppie
- **`F`**: Get on, get off / Enter or Steal Vehicle / Pick up Cricket Bat / Climb Ladder / Board Helicopter or Tank
- **`E` / `Y`**: What the buttons on the screen offer: Shakti Armoury, shops, garage, tea, paan, fares, your room
- **`Left Click` / `J`**: Punch / Swing Bat / Shoot / Fire RPG; also from the saddle
- **`Right Click` / `K`**: Kick / Sixer / Gunship Rocket; also from the saddle
- **`Tab`**: Your vehicles, brought to where you stand / **`I`**: Bag / **`L`**: The same thing again
- **`V`**: Camera, first person too / **`0`**: Photo mode / **`R`**: Radio / **`T`**: Weather / **`M`**: Map
- **Controller**: Left stick moves, right stick looks, triggers drive, A jumps or skids, X kicks, Y rides
- **`1–5` / `U`**: Switch Weapons
- **`J` / `K` / `L`**: Strike / Heavy blow / Rage (when the bar is full); **`Space`** with a direction rolls away in a fight
- **Phone**: arrow buttons in vehicles (Settings: Stick brings the joystick back); gyroscope for looking, aiming and steering, off at first, also in survival
- **`Drag Mouse` / Scroll**: Orbit Camera / Zoom

## Run Locally
```bash
python -m http.server 8767
# Open http://localhost:8767/
```

## Credits & Licences
- Map data: © OpenStreetMap contributors (ODbL)
- Building outlines: [Google Open Buildings v3](https://sites.research.google/open-buildings/); building heights: [Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/) by Google Research (both CC BY 4.0; adapted: simplified to boxes, moved to fit the streets, heights rounded to storeys)
- The whole town in the Android app: places and shops by Overture Maps Foundation (CDLA Permissive 2.0 / Apache 2.0); canopy heights by Meta and World Resources Institute (CC BY 4.0); ESA WorldCover 2021 (CC BY 4.0, contains modified Copernicus Sentinel data processed by the ESA WorldCover consortium); contains modified Copernicus Sentinel-2 data; Copernicus DEM GLO-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA
- PBR textures, HDRIs & props: Poly Haven (CC0)
- Vehicles, props & palms: mint.gg (CC0)
- Scanned townsfolk (`persos/`): Low Sun by Lovis Odin (used with permission for this project only)
- Bodies, clothes and hair in `aaa/`: MakeHuman assets (CC0)
- Motion capture in `aaa/`: the data used in this project was obtained from mocap.cs.cmu.edu; the database was created with funding from NSF EIA-0196217
- Climbing clips (ladder, ledge) in `aaa/`: Mesh2Motion animation library (CC0)
- Sword, shield and fighting clips in `aaa/`: Universal Animation Library 1 and 2 by Quaternius (CC0)
- Townspeople's walking, talking, sitting and riding clips in `aaa/`: Microsoft Rocketbox Avatar Library, Copyright (c) Microsoft Corporation (MIT, see `aaa/assets/anim-LICENSES.txt`)
- Sounds in `aaa/assets/snd/`: public domain recordings (CC0) from freesound.org as collected in FSD50K, every one listed in `CREDITS.txt` there; engines at speed, lorry horns and the interface are computed (`blender/sounds.py`)
- Songs in `aaa/assets/music/`: composed for this game with ACE-Step 1.5 (MIT), from the descriptions in `blender/songs.json`
- Type: Teko and Mukta (SIL Open Font License, see `aaa/assets/fonts/`)
- Engine: Three.js (MIT)
