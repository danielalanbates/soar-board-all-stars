# Design

## Concept

A four-pilot vertical shooter in the spirit of Galaga and Phoenix. Every pilot flies an arrow piece. Enemies come in waves. Each mission ends at a boss, and the mission is cleared when the boss falls.

## Pilots

- One to four pilots. Each pilot has a colour and a number: Red 1, Blue 2, Gold 3, Green 4.
- A pilot has a hull of 3 pips, plus shields if upgraded. A hit costs a pip. A pilot with no hull is down and respawns after 3 seconds.
- The squad shares a pool of reserve lives: 3 plus 3 per pilot. A pilot respawns from the pool. The mission fails when the pool is empty and every pilot is down.
- A pilot parks after 1.5 seconds without input. A returning pilot warps back in over 1 second.

## Upgrade crates

- Guns never run out. They hold fire when there is nothing to shoot.
- Supply planes drop one upgrade crate per pilot, or one per two pilots during a boss fight. Large enemies and boss parts sometimes leave one.
- Crates drift toward the nearest ship. The pull radius is `260 + 55 × magnet level`, and the pull strength rises as the crate gets closer. A crate can still be missed, so a pilot has to fly to it.
- A crate for an upgrade the pilot has already maxed gives a different one.
- A damaged squad is sometimes sent a repair crate, which restores one hull pip.

## Upgrades

Upgrades come from crates during a mission, and each pilot picks one more from up to three offers after it. Upgrades stay with the arrow, and each one is drawn on the ship.

| Upgrade | Levels | Effect | On the ship |
|---|---|---|---|
| Cannon | 1 to 5 | More barrels and wider fire. | Gun barrels. |
| Fire rate | 0 to 4 | Guns cycle faster. | Glowing coils on the barrels, side boosters. |
| Power | 0 to 3 | 20% more damage per level. | Gold wing stripes, a lit nose, larger rounds. |
| Missiles | 0 to 3 | Seeking rockets. | Rockets under the wings. |
| Shield | 0 to 3 | Absorbs hits and recharges. | Blue emitters on wingtips, tail and nose. |
| Armor | 0 to 2 | One more hull pip per level. | Steel plating. |
| Magnet | 0 to 3 | Crates drift to the arrow sooner. | A horseshoe magnet on the spine. |
| Wingman | 0 to 2 | An escort drone fires alongside. | The drone. |
| Smart bombs | start 2, up to 5 | Bombs held in reserve. | Not drawn. |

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

## Balance checks

Computer pilots run each mission with `scripts/balance.ts`. In the latest run:

- Latest run of `node scripts/balance.ts 2`: every mission cleared on the first attempt with 1, 2 and 4 pilots, in 100 to 190 seconds. A solo computer pilot, which misses no crates, is fully upgraded during mission 3.

These are computer pilots, not people. A human playtest is still needed. See [ROADMAP.md](ROADMAP.md).

## Controls

See the table in [README.md](../README.md).
