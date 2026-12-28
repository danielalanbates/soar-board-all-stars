// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
# Graphics

Current projectile, ray and effect language. All art is code-drawn in
`src/render/projectiles.ts`, `src/render/renderer.ts`, `src/render/fx.ts`
and `src/render/background.ts`. No third-party images or fonts.

## Player rounds (1-25)

| # | Idea | Where |
| --- | --- | --- |
| 1 | Needle round: pointed tip, white spine, player-color fringe | projectiles.ts paintNeedle |
| 2 | Needle tail fades to transparent instead of hard cut | paintNeedle |
| 3 | Heavy slug: blunt armored body with dark rim | paintSlug |
| 4 | Slug heat core with white-hot nose | paintSlug |
| 5 | Slug armor bands and center highlight | paintSlug |
| 6 | Player rocket: finned body, nose cone, window dot | paintRocket |
| 7 | Rocket tail flame baked into the sprite | paintRocket |
| 8 | Rocket lock brackets tinted in the owner's color | renderer.ts bullets |
| 9 | Rocket warning pip with white rim when closing | renderer.ts bullets |
| 10 | Rocket dual smoke and fire trails | renderer.ts bullets |
| 11 | Drone orb: dark rim, player shell, hot core | paintOrb |
| 12 | Drone orbit arc sweeping around the round | renderer.ts bullets |
| 13 | Drone pulse synced to flight time | renderer.ts bullets |
| 14 | Flak star: eight spikes, amber shell, white heart | paintStar |
| 15 | Flak spins in flight with ember halo | renderer.ts bullets |
| 16 | Flak sheds spark flecks | renderer.ts bullets |
| 17 | Heavy smoke trail and ember halo | renderer.ts bullets |
| 18 | Heavy splash halo from rank 3 up | renderer.ts bullets |
| 19 | Shot ember underglow scaled by power | renderer.ts bullets |
| 20 | Pierce rounds gain a violet halo from rank 4 | renderer.ts bullets |
| 21 | Shot stretches with Pierce rank | renderer.ts bullets |
| 22 | Per-player round tint from the active palette | projectiles.ts playerRound |
| 23 | Round cache keyed by palette version | playerRound |
| 24 | Round size helper with per-kind base | roundSize |
| 25 | Muzzle flash grows for cannon 6, flak and missiles | renderer.ts ship |

## Foe rounds (26-45)

| # | Idea | Where |
| --- | --- | --- |
| 26 | Plasma ball: magenta shell, white heart, halo | paintFoeOrb |
| 27 | Orb orbit arc and additive halo | renderer.ts hostile |
| 28 | Orb pulse synced to position | renderer.ts hostile |
| 29 | Tracer dart: slim shaft, white spine, barbed tip | paintDart |
| 30 | Tracer stretches with velocity | renderer.ts hostile |
| 31 | Tracer exhaust glow and spine highlight | renderer.ts hostile |
| 32 | Dropped barrel with amber bands and hazard base | paintBarrel |
| 33 | Barrel blast disc plus double warning ring | renderer.ts hostile |
| 34 | Barrel dashed amber countdown ring | renderer.ts hostile |
| 35 | Barrel blinking fuse dot and tip marker | renderer.ts hostile |
| 36 | Arrow rocket: red body, pale nose, twin fins | paintArrow |
| 37 | Arrow double exhaust glow and hot tail dot | renderer.ts hostile |
| 38 | Arrow fire trail while hunting | renderer.ts hostile |
| 39 | Burst flak: jagged amber disc, dark pits | paintBurst |
| 40 | Burst spins with ember halo | renderer.ts hostile |
| 41 | All foe rounds keep a dark rim on any terrain | projectiles.ts |
| 42 | Foe sprites cached per kind | foeRound |
| 43 | Bomb danger disc scales with fuse | renderer.ts hostile |
| 44 | Orb halo uses additive blending only | renderer.ts hostile |
| 45 | Rocket and tracer bank along velocity | renderer.ts hostile |

## Rays, beams, arcs (46-65)

| # | Idea | Where |
| --- | --- | --- |
| 46 | Laser warn lane with marching chevrons | renderer.ts lasers |
| 47 | Laser warn source glow | renderer.ts lasers |
| 48 | Laser active halo, mid band, hot inner band | renderer.ts lasers |
| 49 | Laser animated white dash core | renderer.ts lasers |
| 50 | Laser source bloom and far-end impact bloom | renderer.ts lasers |
| 51 | Laser shimmer varies per frame | renderer.ts lasers |
| 52 | Beam muzzle and impact violet bursts | renderer.ts beams |
| 53 | Beam four-layer stack: fringe, violet, dash, hairline | renderer.ts beams |
| 54 | Beam dash scrolls along its length | renderer.ts beams |
| 55 | Beam endpoints anchor with glow | renderer.ts beams |
| 56 | Tesla arc: halo, jagged core, white hairline | fx.ts draw bolt |
| 57 | Tesla uses round caps | fx.ts draw bolt |
| 58 | Beam fringe uses the owner's color | renderer.ts beams |
| 59 | Laser warn respects reduced-flash setting | renderer.ts lasers |
| 60 | Laser width drives halo and bloom size | renderer.ts lasers |
| 61 | Beam alpha follows its short life | renderer.ts beams |
| 62 | Chevron spacing reads direction at a glance | renderer.ts lasers |
| 63 | Laser impact bloom sits at the far end | renderer.ts lasers |
| 64 | Beam dash color stays pale violet for contrast | renderer.ts beams |
| 65 | Arc halo keeps additive blending | fx.ts draw bolt |

## Bombs and explosions (66-80)

| # | Idea | Where |
| --- | --- | --- |
| 66 | Explosion ring color steps with size | fx.ts explode |
| 67 | Large blasts add a second white ring | fx.ts explode |
| 68 | Sparks warm with blast size | fx.ts explode |
| 69 | Debris darkens with blast size | fx.ts explode |
| 70 | Rings draw a faint inner echo | fx.ts draw ring |
| 71 | Smart-bomb muzzle ring contracts onto the ship | renderer.ts ship |
| 72 | Smart-bomb double expanding ring | fx.ts handle bomb |
| 73 | Downed-ship blast uses the huge class | audio/world unchanged, art via explode |
| 74 | Score popups ride above large blasts | fx.ts handle explosion |
| 75 | Damage numbers show on boss hits when enabled | fx.ts handle hit |
| 76 | Graze sparks use the owner's color | fx.ts handle graze |
| 77 | Revive and respawn rings use the owner's color | fx.ts handle revive |
| 78 | Boss phase banner with expanding ring | fx.ts handle bossPhase |
| 79 | Player-hit burst plus screen shake | fx.ts handle playerHit |
| 80 | Shield-hit ring plus spark fan | fx.ts handle shieldHit |

## Pickups, ships, ground (81-92)

| # | Idea | Where |
| --- | --- | --- |
| 81 | Epic crates glow wider and bob | renderer.ts pickups |
| 82 | Magnet tether dashes to in-range crates | renderer.ts pickups |
| 83 | Crate age ring past half life | renderer.ts pickups |
| 84 | Low crates gain an edge warning arrow | renderer.ts pickups |
| 85 | Near crates name themselves | renderer.ts pickups |
| 86 | Engine flames stretch with speed and thrust | renderer.ts ship |
| 87 | Muzzle core shows white heart plus color rim | renderer.ts ship |
| 88 | Last-hull ships trail smoke | renderer.ts ship |
| 89 | Hit-direction arc marks the incoming side | renderer.ts ship |
| 90 | Drone escorts reuse the owner's mini ship art | renderer.ts ship |
| 91 | Formation arrivals trail smoke | renderer.ts enemy |
| 92 | Bombers glow before release | renderer.ts enemy |

## Sky and weather (93-100)

| # | Idea | Where |
| --- | --- | --- |
| 93 | Strato meteors streak with fading heads | background.ts drawWeather |
| 94 | Meteors use additive blending | background.ts drawWeather |
| 95 | Coast rain slants across the patrol route | background.ts drawWeather |
| 96 | Canyon dust sheets race along the floor | background.ts drawWeather |
| 97 | Arctic snowfall varies by flake | background.ts drawWeather |
| 98 | City searchlights sweep under the clouds | background.ts searchlights |
| 99 | Clouds pass over shadows but under ships | renderer.ts world |
| 100 | Shadows shrink and offset for altitude | renderer.ts shadow |
