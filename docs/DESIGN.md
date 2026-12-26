# Design

## Concept

A four-pilot vertical shooter in the spirit of Galaga and Phoenix. Every pilot flies an arrow piece. Enemies come in waves. Each mission ends at a boss, and the mission is cleared when the boss falls.

## Pilots

- One to four pilots. Each pilot has a colour and a number: Red 1, Blue 2, Gold 3, Green 4.
- A pilot has a hull of 3 pips, plus shields if upgraded. A hit costs a pip. A pilot with no hull is down and respawns after 3 seconds.
- The squad shares a pool of reserve lives: 3 plus 3 per pilot. A pilot respawns from the pool. The mission fails when the pool is empty and every pilot is down.
- A pilot parks after 1.5 seconds without input. A returning pilot warps back in over 1 second.

## Ammunition

- Each arrow has a magazine. Firing uses ammunition only when a target is in range. Guns hold fire when there is nothing to shoot.
- The magazine holds `260 + 100 × magazine level` rounds.
- Crates drift toward the nearest ship. The pull radius is `260 + 55 × magnet level`, and the pull strength rises as the crate gets closer. A crate gives 100 rounds. A crate can still be missed, so a pilot has to fly to it.
- An empty magazine falls back to a weak reserve gun, so a pilot is never stuck with no way to shoot.

## Upgrades

Upgrades are chosen after each mission. Each pilot picks one from up to three offers. Upgrades stay with the arrow.

| Upgrade | Levels | Effect |
|---|---|---|
| Cannon | 1 to 5 | More barrels and wider fire. |
| Fire rate | 0 to 4 | Guns cycle faster. |
| Missiles | 0 to 3 | Seeking rockets. They use no ammunition. |
| Shield | 0 to 3 | Absorbs hits and recharges. |
| Magazine | 0 to 3 | Larger magazine. |
| Magnet | 0 to 3 | Crates drift to the arrow sooner. |
| Wingman | 0 to 2 | An escort drone fires alongside. |
| Smart bombs | start 2, up to 5 | Bombs held in reserve. |

Every cleared mission adds one smart bomb to each pilot's stock. A retry after a failure guarantees at least one.

## Missions

| Mission | Name | Boss |
|---|---|---|
| 1 | Coastal Patrol | Iron Zeppelin |
| 2 | Canyon Run | Colossus |
| 3 | Night Raid | Hive Carrier |
| 4 | Whiteout | Twin Fangs |
| 5 | Stratosphere | Leviathan |

Waves are timed. The boss arrives when the wave list runs out. While the boss fights, a supply plane flies in every 16 seconds so the squad keeps getting ammunition.

## Co-op scaling

- Boss HP is multiplied by `1 + 0.62 × (pilots − 1)`, and by a further 10% per mission.
- Large enemies gain 45% HP per extra pilot. Small enemies gain 12%.
- Enemy counts per wave grow by 22% per extra pilot.
- All enemy HP grows by 17% per mission.

## Balance checks

Computer pilots run each mission with `scripts/balance.ts`. In the latest run:

- Latest run of `node scripts/balance.ts 1`: every mission cleared on the first attempt with 1, 2 and 4 pilots. Missions took 105 to 195 seconds. No pilot ran out of ammunition.
- A deliberately error-prone test pilot, not included in the repository, also cleared every mission in the final tuning runs.

These are computer pilots, not people. A human playtest is still needed. See [ROADMAP.md](ROADMAP.md).

## Controls

See the table in [README.md](../README.md).
