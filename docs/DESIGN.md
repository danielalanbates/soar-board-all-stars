# Design

## Concept

A four-pilot vertical shooter in the spirit of Galaga and Phoenix. Every pilot flies an arrow piece. Enemies come in waves. Each mission ends at a boss, and the mission is cleared when the boss falls.

## Pilots

- One to four pilots. Each pilot has a colour and a number: Red 1, Blue 2, Gold 3, Green 4.
- Before launch, each seated pilot can cycle their ship's callsign, airframe silhouette (`Interceptor`, `Valkyrie`, `Twin-Boom`, `Starfighter`), wing livery (`Classic`, `Stripes`, `Lightning`, `Tiger`, `Chevrons`, `Ace Star`), and flame/motto crest (`Afterburner`, `Cobalt`, `Solar`, `Phantom`, `Emerald`, `Nova Core`). Choices persist per arrow across saves and show in the HUD, kill feed, Hangar, and Victory awards with earned bond titles.
- A pilot has a hull of 3 pips, plus shields if upgraded. A hit costs a pip. A pilot with no hull is down and respawns after 3 seconds.
- The squad shares a pool of reserve lives: 3 plus 3 per pilot. A pilot respawns from the pool. The mission fails when the pool is empty and every pilot is down.
- A Piece that blinks out of tracking holds its ship in place for 0.8 seconds; a pilot parks after a further 1.5 seconds without input. A returning pilot warps back in over 1 second.

## Upgrade crates

- Guns never run out. They hold fire when there is nothing to shoot.
- Supply planes drop one upgrade crate per pilot, or one per two pilots during a boss fight. Large enemies and boss parts sometimes leave one.
- Crates drift toward the nearest ship. The pull radius is `260 + 38 × magnet level`, and the pull strength rises as the crate gets closer. A crate can still be missed, so a pilot has to fly to it.
- A crate for an upgrade the pilot has already maxed gives a different one.
- A damaged squad is sometimes sent a repair crate, which restores one hull pip.

## Upgrades

Upgrades come from crates during a mission, and each pilot picks one more from up to three offers after it. Upgrades stay with the arrow, and each one is drawn on the ship.

There are 24 kinds of upgrade and every kind ranks 1 to 10. Every rank bolts a new visible part onto the ship, so a pilot's build can be read at a glance.

| Upgrade | Levels | Effect | On the ship |
|---|---|---|---|
| Cannon | 1 to 10 | More barrels and wider fire. | A new barrel mount per rank. |
| Fire rate | 0 to 10 | Guns cycle faster. | A glowing coil per rank, heating amber to white; extra exhausts. |
| Power | 0 to 10 | 20% more damage per level. | A gold wing stripe per rank, a growing lit nose, larger rounds. |
| Missiles | 0 to 10 | Seeking rockets, one per rank in each volley. | A rocket tube per rank on the wing rails. |
| Shield | 0 to 10 | Absorbs hits and recharges faster. | A blue emitter orb per rank around the hull. |
| Armor | 0 to 10 | One more hull pip per two ranks. | Steel plating, then a riveted diamond per rank. |
| Magnet | 0 to 10 | Crates drift to the arrow sooner and harder. | A growing horseshoe and new field arcs. |
| Wingman | 0 to 10 | An escort drone per two ranks, up to five. | The drones themselves. |
| Smart bombs | start 2, up to 10 | Bombs held in reserve. | Bombs racked under the tail, one per bomb. |
| Piercing rounds | 0 to 10 | Shots pass through that many extra ships. | A nose lance that lengthens per rank; longer rounds. |
| Splash warheads | 0 to 10 | Hits burst onto nearby enemies. | Red warhead bands at each muzzle. |
| Thrusters | 0 to 10 | The ship answers its Piece faster. | Booster pods and longer flames. |
| Cargo reach | 0 to 10 | Grabs crates from further away. | Cargo rings at the wingtips. |
| Repair rig | 0 to 10 | Mends a hull pip over time. | Green crosses on the wings. |
| Nova reactor | 0 to 10 | A pulse burns everything close by. | A reactor core with an orbiting node per rank. |
| Beam lance | 0 to 10 | Burns targets ahead without using the guns. | Crystals at the nose, blooming per rank. |
| Tail gun | 0 to 10 | A turret fires backwards, a barrel per two ranks. | The tail turret and its barrels. |
| Side pods | 0 to 10 | Pod cannons flank the wings. | Pod nacelles that grow, a second pair at rank 6. |
| Lucky charm | 0 to 10 | Wrecks sometimes drop repair parts. | Gold coins pinned along the spine. |
| Greed | 0 to 10 | Kills pay out more score. | Gold stars down the fuselage. |
| Targeting scope | 0 to 10 | Shots bend onto nearby targets. | Antenna whiskers with glowing tips. |
| Flares | 0 to 10 | Knocks down incoming fire close by. | Flare tubes at the tail. |
| Bounty | 0 to 10 | Supply planes carry extra crates for the squad. | Gold bands across the spine. |
| Veteran | 0 to 10 | Arrive and respawn with longer protection. | Gold chevrons on the tail planes. |

A ship with 6 upgrade levels grows longer wings, and one with 14 adds forward canards. A ship flown with an arrow piece is drawn 40% larger so the parts show around the piece.

Every cleared mission adds one smart bomb to each pilot's stock. A retry after a failure guarantees at least one.

## Enemy fire

Every aircraft shoots back: scouts, fighters, jets, bombers, blimps, helicopters, stealth craft, and six drones in ten. Mines and homing missiles do not.

## Missions

| Mission | Name | Boss |
|---|---|---|
| 1 | Coastal Patrol | Iron Zeppelin |
| 2 | Canyon Run | Colossus |
| 3 | Night Raid | Hive Carrier |
| 4 | Whiteout | Twin Fangs |
| 5 | Stratosphere | Leviathan |

Waves are timed. The boss arrives when the wave list runs out. While the boss fights, a supply plane flies in every 26 seconds.

## Co-op scaling

- Boss HP is multiplied by `1 + 0.62 × (pilots − 1)`, by a further 10% per mission, and by 3.5% per upgrade level the average pilot carries.
- Large enemies gain 45% HP per extra pilot. Small enemies gain 12%.
- Enemy counts per wave grow by 22% per extra pilot.
- All enemy HP grows by 17% per mission.

## Difficulty, revives and squad bonuses

Difficulty is a setting (Cadet, Pilot, Ace; Pilot is the designed flight and changes nothing). Cadet slows enemy fire by 30%, weakens bosses to 80% hull and adds 3 reserves. Ace speeds enemy fire to 0.85× cooldown, strengthens bosses to 120% hull, flies hostiles 15% faster and pays 1.5× score. The numbers live in `src/core/difficulty.ts`.

- A downed pilot can be revived without spending a reserve: an ally holding station within 90 px of the wreck channels for one second. Two revives per mission; leaving breaks the channel. A completed revive refunds the reserve the downing spent.
- A hostile that brushes past a ship without hitting pays a 10-point graze, once per hostile per ship.
- A pilot who wounded an enemy within three seconds of its death takes a 25% assist share of its score.
- Killing a boss with no hull or shield lost during the fight pays every pilot 2,000. The pilot who lands the finishing blow takes 500.
- Mines chain-detonate to neighbours within 90 px. Crates age out after 14 seconds, blinking in their last three. A repair crate drifts to a damaged pilot before a healthy one, and a crate for a maxed upgrade pays 500 plus 100 per mission number.
- Smart bombs keep when the sky is empty, can be buffered for 1.2 seconds (for example during warp-in), and have a half-second cooldown between spends.
- Boss supply planes return every 22 seconds for one pilot, 26 for two, 28 for three and 30 for four.
- Boss fights announce phases at two thirds ("ARMOUR BREACH") and one third ("CORE EXPOSED") of the hull.
- Each ship counts shots fired, hits landed, grazes and deaths; accuracy shows in the hangar and on the victory screen. A frame counter can be switched on in Settings.

## Balance checks

Computer pilots run each mission with `scripts/balance.ts`. In the latest run:

- Latest run of `node scripts/balance.ts 2`: every mission cleared on the first attempt with 1, 2 and 4 pilots, missions taking 140 to 280 seconds.

These are computer pilots, not people. A human playtest is still needed. See [ROADMAP.md](ROADMAP.md).

## Controls

See the table in [README.md](../README.md).
