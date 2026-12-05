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

## Controls
- **`W A S D` / Arrows**: Move / Drive
- **`Shift`**: Sprint (on foot) / **NOS Boost** (in vehicle)
- **`Space`**: Jump (on foot) / Handbrake or Bail Out (in vehicle)
- **`F`**: Ride RX100 / Enter or Steal Vehicle / Pick up Cricket Bat / Climb Ladder / Board Helicopter or Tank
- **`E`**: Open Shakti Armoury Weapons & DBZ Powers Shop
- **`Left Click` / `J`**: Punch / Swing Bat / Shoot / Fire RPG
- **`Right Click` / `K`**: Kick / Sixer / Gunship Rocket
- **`1–5` / `U`**: Switch Weapons
- **`Drag Mouse` / Scroll**: Orbit Camera / Zoom

## Run Locally
```bash
python -m http.server 8767
# Open http://localhost:8767/
```

## Credits & Licences
- Map data: © OpenStreetMap contributors (ODbL)
- PBR textures, HDRIs & props: Poly Haven (CC0)
- Vehicles, props & palms: mint.gg (CC0)
- Scanned townsfolk (`persos/`): Low Sun by Lovis Odin (used with permission for this project only)
- Engine: Three.js (MIT)
