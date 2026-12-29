# Soar Board All Stars — 1,000 ways to improve the game

Scope: current game as shipped (5 missions, 5 bosses, 11 enemy kinds, 9 upgrades, 1–4 pilots, Board arrow pieces + browser keyboard/mouse/touch/gamepad, Canvas 2D code-drawn art, synthesized Web Audio). Items are improvements, not commitments. Numbering is continuous 1–1000 for referencing in issues and commits (e.g. "fixes IMP-412").

## A. Combat feel and game feel (1–40)

1. Add a 60 ms hit-stop freeze when a size-3 enemy or boss part dies.
2. Add hit-stop scaled by kill size so boss-part deaths freeze longer than scout kills.
3. Add a brief slow-motion (0.35x for 0.6 s) on the final boss-part kill before the outro explosions.
4. Add slow-motion for 0.4 s when the last reserve life is spent.
5. Add a small forward kick (2–3 px) to a ship when its cannon fires at cannon level 5.
6. Add ship recoil shake proportional to Power level on heavy rounds.
7. Add muzzle flash sprites at each barrel tip, tinted by pilot colour.
8. Add shell-casing sparks that eject sideways from firing cannons.
9. Add a heat shimmer trail behind jets and the Twin Fangs during dives.
10. Add engine exhaust that lengthens with ship speed and shortens when parked.
11. Add banking/tilt to player ships proportional to horizontal velocity (already on Twin Fangs only).
12. Add a subtle squash-and-stretch on ships when they warp back in.
13. Add screen shake scaled by distance to explosion, not only by explosion size.
14. Add an optional shake slider instead of only on/off in Settings.
15. Add directional shake (explosion to the left shakes horizontally first).
16. Add rumble on gamepads when a ship is hit, scaled by whether the shield absorbed it.
17. Add rumble on gamepads during boss warnings and laser fire.
18. Add a low thump through gamepad rumble on smart-bomb detonation.
19. Add controller rumble when a crate is collected by that pilot's ship.
20. Add a 120 ms invulnerability blink pattern that is distinct from the warp-in blink.
21. Add a visible shield-break flash and a different sound from a hull hit (already separate events; give them distinct screen effects).
22. Add damage vignette tinted by the hit pilot's colour at the screen edge nearest that ship.
23. Add a full-screen white flash cap so smart bomb + boss death together never exceed a comfortable brightness.
24. Add chromatic offset (red/blue fringe) for one frame on boss-part death.
25. Add floating damage numbers only for boss parts, off by default, toggleable.
26. Add a kill "pop" scale pulse on the score counter in that pilot's HUD panel when they score.
27. Add combo timing feel: kills within 1.5 s chain a multiplier that visibly ticks up on the ship ring.
28. Add a near-miss whoosh and +10 "graze" score when a hostile passes within 12 px without hitting.
29. Add graze sparks so players learn the graze radius (SHIP_HIT_R = 22).
30. Add a brief aim-assist magnetism: bullets within 6 px of an enemy edge curve 2 px toward it.
31. Add bullet trails that fade by bullet kind (shot, heavy, missile, drone) so fire is readable at cannon 5.
32. Add distinct impact effects for armoured vs unarmoured hits (event already carries `armored`).
33. Add a cracked-canopy overlay on a ship at 1 hull pip.
34. Add smoke trail from a ship at 1 hull, fire trail at the moment it goes down (trail API exists in fx.ts).
35. Add repair sparkle trail for 1 s after a repair crate is collected.
36. Add a pickup suction "snap" sound and ring when a crate enters GRAB_R (62 px).
37. Add time-dilation on player death: 0.5x for 0.8 s so the squad sees who went down.
38. Add a death cam zoom (1.15x toward the wreck) during the 3 s respawn wait.
39. Add respawn countdown rings drawn on the wreck position, not only the HUD text.
40. Add a "last ship standing" heartbeat audio pulse when only one pilot is alive.

## B. Shooting, aiming and bombs (41–80)

41. Add a manual fire button option (hold to fire) alongside auto-fire for players who want control.
42. Add a focus/precision mode: hold a key to halve ship speed and narrow cannon spread.
43. Add charged shot: holding fire 0.8 s releases one heavy round at cannon 1–2.
44. Add spread toggle per pilot in the hangar: wide vs concentrated cannon pattern at levels 3–5.
45. Make MAX_AIM (0.8 rad) adjustable per input type; pieces get a slightly wider aim than keys.
46. Add aim dead-zone and smoothing settings for gamepad sticks.
47. Add aim snap-back speed setting so wheel aim does not drift after scrolling stops.
48. Show a faint aim guide line (first 180 px) for new players, fading after mission 1.
49. Add predictive lead indicator on the targeted enemy when missiles are locked.
50. Let missiles retarget if their target dies before impact instead of flying straight.
51. Give player missiles a small blast radius (18 px) at Missiles level 3.
52. Add missile trails coloured by owner so 4-player missile fire stays readable.
53. Cap simultaneous player missiles per ship and show the cap as rack icons on the wings.
54. Add smart-bomb variants by pilot colour (same damage, distinct ring/particle signature — already colour-tinted; add shape differences).
55. Add a bomb warning: 150 ms charge flash on the ship before the bomb clears the sky, so co-op players can react.
56. Add a bomb refund: bombing with no hostiles/enemies on screen refunds the bomb.
57. Add a bomb that also repairs 1 shield pip for the bombing pilot at Bombs level 5.
58. Show smart-bomb radius/coverage: full-screen is current; add a shrinking ring so players learn it is instant and global.
59. Add a second bomb gesture on keyboard/gamepad (double-tap) as an alternative to lift-and-set on pieces.
60. Add bomb input buffering: pressing bomb during invulnerability still fires when invulnerability ends.
61. Add per-pilot bomb cooldown of 0.5 s to prevent accidental double-bombs from piece flicker.
62. Make dropped enemy bombs (kind `bomb`) shootable so players can detonate them mid-air.
63. Make mines chain-detonate when one explodes within 40 px of another.
64. Let player shots destroy enemy rockets (kind `rocket`) but not orbs/tracers, and teach it in mission 4.
65. Add bullet-vs-bullet: heavy rounds destroy one tracer on contact.
66. Add damage falloff for side cannon barrels beyond 700 px so centred fire is rewarded.
67. Add point-blank bonus damage (x1.25) within 160 px to reward close play.
68. Add fire-rate overheat at Rate level 4: sustained fire slows 10% after 4 s, cools in 1 s.
69. Add wingman drone formation options: drones trail left/right or orbit, chosen in hangar.
70. Add wingman drones that prioritise the nearest hostile missile over the nearest enemy.
71. Add a drone recall pulse that destroys one incoming orb per drone every 6 s at Drones level 2.
72. Display current DPS per ship in the hangar from its loadout (computed from cannon/rate/power).
73. Add a firing-range hangar screen where pilots test a loadout on stationary targets for 20 s.
74. Add target-leading for wingman drones so they stop missing fast jets.
75. Add friendly-fire-off clarity: player bullets pass through other ships with a faint pass-through shimmer.
76. Add an option to reduce bullet density visuals (smaller tracers) without changing damage.
77. Add distinct sounds per cannon level so a level-5 ship sounds heavier than level 1.
78. Add pitch rise on fire rate as Rate level increases.
79. Add a dry-fire click when guns hold fire on an empty sky and the player forces manual fire.
80. Add statistics: shots fired, hits, accuracy per pilot at mission end.

## C. Upgrades and loadouts (81–150)

81. Raise Cannon max from 5 to 6 with a centre heavy barrel added at 6.
82. Add upgrade: Spread Shot (side shots at wider angles) as a branch alternative to Cannon 4–5.
83. Add upgrade: Piercing Rounds (shots pass through one small enemy) at Power 3 alternative.
84. Add upgrade: Ricochet (one bounce to a nearby enemy) as a late-game crate drop.
85. Add upgrade: Twin Link — two ships within 200 px gain +10% fire rate (co-op synergy).
86. Add upgrade: Overdrive engine — ship moves 12% faster, drawn as larger boosters.
87. Add upgrade: Afterburner dash (double-tap direction) with 2 s cooldown, drawn as booster flare.
88. Add upgrade: Extended shield recharge (shield regen 11 s → 7 s) as Shield level 4.
89. Add upgrade: Reactive armour — first hull hit per mission is ignored, drawn as ablative tiles.
90. Add upgrade: Repair Nanobots — regenerate 1 hull per 45 s up to half hull.
91. Add upgrade: Crate Scanner — shows an arrow at screen edge pointing to the nearest crate.
92. Add upgrade: Tractor Beam — Magnet level 4 pulls crates from the full screen height.
93. Add upgrade: Salvage — destroyed large enemies drop score shards worth 25 each.
94. Add upgrade: Second Wingman formation patterns (V, line, orbit) unlocked at Drones 1/2.
95. Add upgrade: Bomb Capacity already to 5; add Bomb Yield (+25% bomb damage to boss parts per level past 3).
96. Add upgrade: Lucky Charm — +5% crate drop chance for that pilot.
97. Add upgrade: Reinforced Canopy — collision damage from small enemies reduced to 10.
98. Add upgrade: Flak Jacket — enemy bomb blast radius against this ship reduced 25%.
99. Add upgrade: Laser Plating — laser damage ticks at half rate for this ship.
100. Add upgrade: Missile Swarm — Missiles 3 fires 4 missiles with lower individual damage.
101. Add rarity tiers for crates (common/rare/epic) with distinct crate colours and drop rates.
102. Add epic crates that grant two upgrade levels at once (rare, boss-part drops only).
103. Add cursed/glitch crates in later missions: powerful effect plus a drawback (e.g. +damage, -speed).
104. Add set bonuses: holding Cannon 5 + Power 3 grants "Annihilator" (+10% vs boss parts).
105. Add set bonus: Shield 3 + Armor 2 grants "Bulwark" (shield regen while at full hull charges one extra pip).
106. Add loadout presets per arrow: save two named builds and swap in the hangar.
107. Add a respec option between missions costing score (refund one upgrade level).
108. Add downgrade/trade: swap one upgrade level for another pilot's offered upgrade in co-op.
109. Show upgrade icons on the crate itself (already tinted; add the actual badge glyph inside the crate).
110. Show the upgrade name floating above a crate while it drifts, at small size.
111. Add crate lifetime warning: blink faster in the last 2 s before it leaves the screen.
112. Add crate catch streak: collecting 3 crates without taking a hit grants a bonus repair chance.
113. Make repair crates prefer the most-damaged alive pilot's magnet pull instead of simply nearest.
114. Add shield crates as a separate drop when all pilots are at full hull but shields are down.
115. Add bomb crates (restock one smart bomb) as a supply-plane drop variant.
116. Add score-multiplier crates (x2 for 15 s) as a rare timed pickup.
117. Add temporary weapon pickups distinct from permanent upgrades (e.g. 12 s laser lance).
118. Add temporary pickup: Spread Nova — radial burst every 2 s for 10 s.
119. Add temporary pickup: Ghost — pass through enemies for 6 s.
120. Add temporary pickup: Time Brake — enemies and hostiles slow 30% for 6 s (boss unaffected or 15%).
121. Balance: make the cannon-biased randomUpgrade weight (25%) visible as slightly larger cannon crates.
122. Guarantee a pilot never gets three repair offers in a row in the hangar when not damaged last mission.
123. Weight hangar offers toward the pilot's lowest upgrade category.
124. Add "build archetype" labels in hangar (Gunner, Tank, Support, Bomber) from current loadout.
125. Add synergy hints on hangar cards ("Pairs with Missiles 2").
126. Add maxed-out compensation: maxed crate gives score (already 500) — scale it by mission (+100 per mission).
127. Add upgrade preview: hover/hold on a hangar card shows the ship sprite with that part added (sprites already rebuilt from loadout).
128. Add before/after DPS and hull numbers on hangar cards.
129. Add undo for a hangar pick within 3 s (before the all-picked auto-launch at 1.8 s triggers).
130. Extend the all-picked auto-launch delay from 1.8 s to a visible 3 s countdown that any pilot can cancel.
131. Add per-pilot ready check in hangar instead of auto-launch when any pilot has not picked.
132. Persist chosen hangar build per glyph (piece identity), not only per slot, so a returning arrow keeps its build on another pad.
133. Add a new-game-plus loadout carry: after victory, arrows keep upgrades but missions scale (see Modes).
134. Add challenge loadouts: start a campaign with a fixed build (e.g. Cannon 1 only) for leaderboards.
135. Add upgrade descriptions in a codex screen with the on-ship part highlighted.
136. Add visual growth stages beyond 6 and 14 upgrade levels (e.g. at 10 add tail fin, at 20 add second drone bay shell).
137. Draw smart-bomb count on the ship as small bomb icons under the tail (currently HUD only).
138. Draw Magnet level as stronger horseshoe glow with pull-radius ring shown while a crate is near.
139. Draw Armor plates that visibly chip/crack as hull is lost.
140. Draw Shield emitters that dim per missing shield pip.
141. Add distinct ship silhouettes per pilot at high upgrade counts so colour is not the only identifier.
142. Add crate drop pity timer: a pilot with no crate for 45 s gets one from the next large enemy.
143. Add co-op crate sharing option: a collected upgrade applies at half effect to the lowest pilot (host setting).
144. Add personal-best loadout snapshot saved per mission for ghost comparison (see Scoring).
145. Rebalance: bombs restock on clear (+1) and retry floor (≥1) — add +1 bomb for a no-death mission clear.
146. Add upgrade level caps per mission to prevent a fully maxed ship by mission 3 in solo (bot currently maxes then).
147. Add diminishing returns note in codex: Power 20% per level is multiplicative — show effective DPS in hangar.
148. Add an upgrade that reduces respawn time from 3 s to 2 s (Support tree).
149. Add an upgrade that increases reserve pool by 1 (campaign-level choice in hangar, one per squad).
150. Add a post-victory prestige upgrade (cosmetic gold trim +5% score) that persists across campaigns.

## D. Enemies and enemy AI (151–220)

151. Add enemy: Kamikaze Dart — fast, no gun, flashes and beeps before diving.
152. Add enemy: Carrier Drone Layer variant for city theme that drops mines instead of drones.
153. Add enemy: Turret Platform — stationary mid-screen gun that must be destroyed or avoided.
154. Add enemy: Shielded Fighter — front shield absorbs shots; flank or use missiles.
155. Add enemy: Splitter — splits into two drones on death.
156. Add enemy: Weaver — sine movement with sudden lateral jukes when aimed at.
157. Add enemy: Sniper Jet — stops at range, charges a telegraphed single fast tracer.
158. Add enemy: Jammer — disables wingman drones within 220 px, drawn with antenna.
159. Add enemy: Decoy — projects two hologram copies that take no damage.
160. Add enemy: Tanker — slow heavy that refuels/repairs nearby enemies.
161. Add enemy: Minelayer Bomber variant that lays drifting mines behind it.
162. Add enemy: Phoenix Fighter — revives once at 30% HP with a faster pattern.
163. Add enemy: Swarm Mother — medium ship that periodically sheds 3 drones.
164. Add enemy: Orbit Guard — circles a heavy enemy and blocks shots.
165. Add enemy: Dive Bomber — climbs then plunges dropping a bomb at the bottom.
166. Add elite variants (gold trim, +60% HP, +score, guaranteed drop chance) for every existing kind.
167. Add formation variants: arrowhead, ring, wall with a gap, and pincer formations.
168. Add formation behaviour: formations that rotate slowly as a group.
169. Add formation behaviour: leader ship whose death scatters the formation.
170. Add enemy coordination: fighters focus the lowest-hull pilot instead of only nearest ship.
171. Add enemy coordination: jets avoid overlapping each other's dive paths.
172. Add enemy evasion: scouts juke sideways when a missile locks them.
173. Add enemy retreat: damaged bombers (below 25% HP) climb and leave, denying score if they escape.
174. Add enemy morale: after a boss part dies, nearby small enemies briefly scatter.
175. Add variable scout speed by mission (currently fixed sine amplitude 110 and vy by wave).
176. Add stealth craft that flickers visible/invisible on a 2 s cycle instead of only hovering.
177. Add stealth craft that is only fully visible inside a ship's aim cone.
178. Add helicopters that strafe laterally while firing their 3-way tracer spread.
179. Add blimps that release ballast mines when a gun segment is destroyed.
180. Add drones that orbit the player briefly before diving (instead of only path following).
181. Add mine variants: proximity mine (explodes at 90 px), timed mine, and magnetic mine that drifts toward ships slowly.
182. Add homing missile variants: fast/fragile and slow/armoured (needs 2 hits).
183. Add missile flare counterplay: flying a tight loop sheds missile lock.
184. Add enemy spawn warning: small entry arrows at screen edges 0.5 s before streams enter.
185. Add off-screen enemy indicators for heavies that have left the top but will re-enter.
186. Telegraph every enemy's first shot with a muzzle glow 0.25 s before firing (fireCd exists; render its last 0.25 s).
187. Add enemy health pips for medium enemies (size 2) and mini-bars for size 3, toggleable.
188. Add damage-state sprites: enemies smoke at 50% HP, burn at 25% HP.
189. Add hit-flash that colours the whole sprite by damage type (player shot vs missile vs bomb).
190. Add kill attribution feed ("Blue downed a Bomber +600") in a corner ticker.
191. Add assist credit: a pilot who damaged an enemy within 3 s of its death gets 25% score.
192. Add enemy score popups at large kills only (600+) to reduce clutter.
193. Add per-kind kill counters in end-of-mission stats.
194. Reduce drone gun probability from 6-in-10 seed rule with mission scaling (fewer armed drones in 4-player).
195. Add a hard cap on simultaneous hostiles that scales by pilot count, deferring enemy fire instead of spawning shots.
196. Add enemy fire rate scaling by pilot count (currently only HP/count scale).
197. Add "ace" named mini-boss variants of fighter/jet with unique patterns mid-mission.
198. Add supply plane escorts in later missions so the supply run is defended.
199. Add supply plane that can be accidentally shot — add a friendly-fire warning flash and no score penalty first time (it is already non-targetable; make near-misses spark).
200. Add civilian/airliner crossing events in Coast/City that must not be shot (score penalty if hit by stray fire disabled — they are scenery).
201. Add wildlife: birds that scatter in Coast, bats in City night — pure ambience, no collision.
202. Add weather enemies interaction: arctic wind gusts push drones/mines laterally.
203. Add canyon rockfall hazards triggered by bomber deaths near cliffs.
204. Add city searchlight exposure: ships in a searchlight are targeted preferentially for 2 s.
205. Add stratosphere meteor hazards that can be shot for score or dodged.
206. Add enemy entry from below (climbers) in Stratosphere only.
207. Add a training/target-drone kind for the firing range with no return fire.
208. Add replayable enemy codex with silhouettes, HP, score and tips per kind.
209. Tune: bombers drop two bombs plus aimed orb — add a visible bomb-bay open animation 0.4 s before drop.
210. Tune: formation dive probability (55%) shown by a pilot light blink before diving.
211. Tune: homing missile turn rate (1.5 rad/s) — add smoke trail so its arc is readable.
212. Tune: rush jets (620 + 30/level) — add a sonic line effect and warning chevron.
213. Tune: mine radial burst (8 tracers) — make tracers slower (250 → 200) in 1-player.
214. Add difficulty-based enemy aggression already via levelIndex pace — expose it in codex numbers.
215. Add spawn fairness: never spawn a stream aimed so its path crosses a respawning ship within its 3 s invulnerability ending.
216. Add enemy separation steering so stacked enemies do not overlap into one sprite.
217. Add performance cap: merge off-screen sine enemies' updates at half rate.
218. Add seeded per-mission enemy tint variants (e.g. desert camo in Canyon) drawn from theme.
219. Add rare golden scout worth 1,000 that flees immediately (Galaga-style bonus).
220. Add captured-flag style bonus: destroying a full formation without a miss grants "Perfect Wave".

## E. Bosses (221–290)

221. Add a sixth boss for a new mission (see Missions) — Volcano Core Turret.
222. Add boss variants: each existing boss gets a remixed second-encounter form in New Game Plus.
223. Give Iron Zeppelin destructible balloon segments that deflate and change its sway when destroyed.
224. Give Iron Zeppelin a repair drone phase at 50% HP if both engines are alive.
225. Give Colossus a bomb-bay phase that opens/closes (bay already drops bombs; animate doors and a vulnerable open window).
226. Give Hive Carrier launch-tube cooldown indicators so players can time attacks between drone launches (4–5.5 s).
227. Give Hive Carrier a laser sweep that can be interrupted by destroying the charging gun.
228. Give Twin Fangs a combined attack when both are alive: crossing dive with overlapping fire.
229. Give Twin Fangs a rage distinction beyond speed (rage fire pattern changes, not only 0.6x cooldown).
230. Give the surviving Twin Fang a name callout and new callsign in HUD when its partner dies.
231. Give Leviathan an exposed-core timer: after armour breaks, core takes bonus damage for 8 s then re-plates one pod.
232. Give Leviathan spiral arms that change arm count by phase already (3/5) — add direction reversal each volley.
233. Add boss phase announcements at 66% and 33% HP ("ARMOUR BREACH", "CORE EXPOSED") with distinct sounds.
234. Add boss part health pips above each part on hover/aim, not only the total boss bar.
235. Add boss part priority markers: optional target-designation by the first pilot to hit a part (+5% damage for squad for 5 s).
236. Add weak-point glow pulse on the currently unarmoured core (coreArmored rule exists; make it visual).
237. Add boss intro cards: name, silhouette, and one-line tactic before the warning banner ends (3.5 s).
238. Extend boss warning from 3.5 s with a "skip warning" when all pilots hold position at the bottom.
239. Add boss entrance variants: from below, from the side, or dropping through clouds.
240. Add boss contact damage telegraph: red outline when a part is about to move into the playfield.
241. Add boss adds cap so carrier/leviathan drone launches pause when 20+ enemies are alive.
242. Add boss enrage timer at 150 s: fire rate +25%, score bonus for beating it before enrage.
243. Add flawless-boss bonus: no hull lost during boss = +2,000 per pilot.
244. Add boss part break streak scoring: parts broken within 5 s chain multiplier.
245. Add boss kill cinematic: slow zoom and squad flyby during the 3.5 s outro instead of only explosions.
246. Add boss death drop shower: guaranteed 2 crates from the wreck before outro ends, collectible during outro.
247. Allow firing during boss outro to collect drops (currently outro is cinematic; enable movement + pickups, no enemies).
248. Add boss rematch mode: fight any defeated boss at chosen pilot count from the title screen.
249. Add boss time-attack leaderboard per boss per pilot count.
250. Add boss practice mode with invulnerable ships to learn patterns.
251. Add co-op boss scaling beyond HP: at 4 pilots, add one extra gun part pattern (not only numbers).
252. Reduce boss HP scaling from average upgrades (3.5% per level) cap at +50% so strong squads still feel strong.
253. Add boss HP scaling display in intro card ("Squad power +X%").
254. Add per-part damage numbers in practice mode to teach armour (core takes 0.35x while armoured).
255. Add laser telegraph sound rising in pitch during warn phase (1.2–1.3 s) matched to sweep direction.
256. Add laser safe-zone indicator: faint shadow of the swept arc during warning.
257. Add destructible laser emitters on Leviathan pods so lasers can be disabled.
258. Add Zeppelin scout launches (every 10 s) that scale with pilot count.
259. Add Colossus missile launch only when hurt — add a bay-door warning 1 s prior.
260. Add Carrier drone launch tubes that can be temporarily disabled (5 s) without destroying the bay.
261. Add aces' rocket volley (kind `rocket`) destructibility consistent with item 64.
262. Add boss music phase change at 50% HP (hurt state exists; switch track variation).
263. Add boss-specific screen effects: zeppelin shadow passes, carrier searchlights, leviathan starfield warp.
264. Add boss defeat slow-motion already suggested (item 3) plus pilot-colour confetti sparks.
265. Add post-boss stats: damage dealt per pilot, parts broken, accuracy vs boss.
266. Add "boss rush" mode: all 5 bosses back-to-back with hangar picks between each.
267. Add daily boss modifier (e.g. "Twin Fangs: mirrored dives") seeded by date.
268. Add boss codex page with part diagrams and armour rule explained.
269. Fix readability: boss parts flash 0.06 s — add a persistent damage tint as HP falls.
270. Add boss off-screen indicator when sway (up to 420 px) carries parts off the top during entry.
271. Add Twin Fangs collision separation so the pair never overlap each other.
272. Add Leviathan spiral break readability: the 7 s cycle break (cd 2.6) shown as core cooling vents.
273. Add a warning line on the ground where Leviathan lasers will sweep.
274. Add score for surviving a boss phase without firing (pacifist phase bonus) — novelty challenge.
275. Add achievement hooks for every boss (see Scoring section for the system).
276. Add alternate boss colour schemes per mission difficulty.
277. Add boss entrance damage immunity clarity: parts during `entering` are non-targetable — show a shield shimmer.
278. Add boss part repair event for Carrier: at 33%, one destroyed gun regrows if both bays live.
279. Add Zeppelin ballast drop: destroying an engine reduces sway amplitude (engines already scale sway power).
280. Add Colossus engine-kill effect: each engine lost slows its sway (already power-scaled) and adds smoke.
281. Add player-targeted boss attacks preferring the highest-score pilot at 4-player (taunt mechanic).
282. Add a boss taunt text line in intro ("IRON ZEPPELIN — 'The sky is ours.'") for personality.
283. Add pilot callsign responses (text) when a boss phase changes.
284. Add boss health bar segments per part (stacked bar) instead of one aggregate fraction.
285. Add numeric boss HP in practice/Boss Rush modes.
286. Add boss kill credit: last-hit pilot gets "Finishing blow" bonus 500.
287. Add assist tracking on boss parts for score sharing in co-op.
288. Add boss pattern randomisation within a seed: two pattern variants per boss chosen by World seed.
289. Add mirrored boss patterns for left-handed squads (spawn side flipped by seed).
290. Add a hidden true-final boss after Leviathan in NG+ (combined Carrier + Leviathan parts).

## F. Missions, waves and levels (291–360)

291. Add mission 6: Volcano Ridge (theme: volcano) with lava thermals that push ships up.
292. Add mission 7: Orbital Dock (theme: orbit) with slow-drifting debris fields.
293. Add mission 8: Storm Front (theme: tempest) with lightning telegraphs.
294. Add mission 9: Deep Canyon Night variant reusing canyon with night palette and searchlights.
295. Add mission 10: Final Ascent remix — all themes stitched in one long mission.
296. Add mid-mission miniboss at the halfway wave for missions 3–5.
297. Add optional elite wave (risk/reward) branching choice shown as two supply beacons — squad flies to one.
298. Add bonus wave after boss warning if squad clears early: 20 s score wave before boss arrives.
299. Add wave variety: helix streams, crossfire streams from both sides simultaneously, and falling columns.
300. Add wave variety: "convoy" — heavies in a line escorted by fighters.
301. Add wave variety: "ambush" — stealth group revealed by a radar ping.
302. Add wave variety: "gauntlet" — mine corridor with a safe lane that moves.
303. Add wave variety: "siege" — turret platforms plus bomber support.
304. Add dynamic wave pacing: the idle-clock already accelerates (4x) when sky is empty — show a subtle "incoming" timer.
305. Add wave banners: small text naming each major wave ("Fighter Screen", "Minefield").
306. Add mission intro flyover: 3 s camera pan of the theme before controls unlock (intro is 3.4 s; use it).
307. Add mission objectives beyond survival: e.g. "Protect the supply plane", "Destroy 3 bombers".
308. Add optional objectives that grant a crate on completion mid-mission.
309. Add escort objective: keep a friendly supply plane alive across the screen.
310. Add interception objective: destroy rush jets before they cross (count shown).
311. Add accuracy objective at mission end (bonus crate if squad accuracy > 40%).
312. Add no-bomb objective: clear without smart bombs for a bonus hangar offer (4 offers).
313. Add pacifist window objective: 10 s without firing while dodging (auto-fire off variant needed).
314. Add mission modifiers per replay: "Dense Sky", "Glass Ships", "Crate Rain", "Veteran Pilots".
315. Add weekly seeded mission with fixed waves for comparable leaderboards.
316. Add procedurally mixed "Patrol" endless mode assembling waves from all themes.
317. Add per-mission par time and par score with medal (bronze/silver/gold) display.
318. Add mission select after a mission is cleared (replay any cleared mission at its difficulty).
319. Add mission retry from pause that keeps hangar picks (retry already relaunches; preserve loadout snapshot label).
320. Add checkpoint at boss warning on Easy: retry starts at boss with current loadouts.
321. Add branching campaign map (choose next of two missions) after mission 2.
322. Add secret mission unlocked by destroying the golden scout (item 219) in any mission.
323. Add day/night variants per theme as visual-only replays with +10% score.
324. Add weather variants: rain in Coast, sandstorm gusts in Canyon, aurora in Arctic.
325. Add altitude mechanic in Stratosphere: background speeds up as a "climb meter" fills to boss.
326. Add ground targets in Canyon/City (convoys, turrets) that bombs can hit for score (bomb gesture payoff).
327. Add ground-target bombing runs: low-altitude bonus multiplier near the bottom of the screen.
328. Add civilian rescue: downed parachuting pilots drift down; flying over one grants +1 reserve (rare).
329. Add supply drop choice: supply plane drops one of two crates; squad chooses by position.
330. Add crate expiry beep at 3 s remaining.
331. Tune supply cadence during boss (26 s) — scale to 22 s at 1 pilot, 30 s at 4 pilots.
332. Tune wave gaps so mission length stays 100–150 s at all pilot counts (balance script prints times).
333. Add intermission repair choice after wave midpoint: land for 5 s to repair 1 hull or keep flying for score.
334. Add risk route: fly through a marked danger corridor for double score during one wave.
335. Add mission failure debrief: what killed the squad (top hostile kind), wave reached, boss HP remaining.
336. Add mission clear grade per pilot (S/A/B/C) from score, deaths, accuracy.
337. Add campaign map screen showing the 5 missions, bosses, and best grades.
338. Add mission lore one-liners in the campaign map (subtitle already exists per mission).
339. Add enemy-preview icons on the campaign map per mission.
340. Add "first time" tags and tutorial tips only on first encounter per enemy/boss (see Onboarding).
341. Add seeded daily patrol (one mission, fixed seed, one attempt for leaderboard).
342. Add endless mode scaling: every loop +17% enemy HP (matching per-mission scaling) and faster pace.
343. Add boss-only replay unlock per mission after clear.
344. Add speedrun mode: timer from launch to boss death, hangar picks pre-chosen.
345. Add ironman campaign toggle: no retries, campaign ends on failure.
346. Add co-op mission voting in lobby when pilots disagree on "Continue" vs replay.
347. Add catch-up: a squad failing twice on a mission gets +1 reserve next attempt (visible, capped).
348. Add anti-stall: formations already leave after dur+dive window; add the same guarantee for hover enemies beyond 24 s (exists) surfaced as them retreating visibly.
349. Add wave editor data format documentation so missions can be authored in JSON.
350. Add a community mission JSON loader (local files) with validation against Wave types.
351. Add mission variants with reversed scroll direction sections (climb vs dive segments).
352. Add a low-altitude Stratosphere section where meteors replace aircraft for one wave.
353. Add per-theme hazard already listed (rockfall, searchlight, wind) unified as a documented Theme Hazard system.
354. Add "supply shortage" modifier mission in NG+: supply planes carry one fewer crate.
355. Add "rich sky" modifier mission: double crates, +30% enemy HP.
356. Add mission length display on campaign map (par time from balance runs).
357. Add skip-to-boss practice per mission (skipToBoss exists; expose it in mission select as Practice).
358. Add wave progress bar at top showing waves cleared / total before boss.
359. Add boss arrival forecast: "Boss in ~15 s" derived from remaining wave clock.
360. Add post-mission replay seed display so a run can be re-seeded and shared.

## G. Co-op, four-player and Board arrow pieces (361–420)

361. Verify and fix piece orientation mapping on real Board hardware (Roadmap Pathway 1) — highest priority.
362. Add an on-Board piece calibration screen: place arrow, rotate it, confirm aim direction.
363. Add glyph-to-pilot binding display in lobby (which physical arrow is which colour).
364. Add piece battery/connection loss handling: ship parks (1.5 s rule) and HUD says which arrow to replace.
365. Reduce drop-in join time (DROP_IN 1.2 s) to 0.8 s with a clearer progress ring.
366. Add drop-in protection: a joining ship spawns with 3 s invulnerability (already 2 s on respawn; unify).
367. Add mid-mission join vote: in browser, a new keyboard pilot joins instantly; on Board require the 1.2 s hold (keep).
368. Add piece lift bomb gesture tuning: the 0.12–0.55 s window configurable in Settings (0.3/0.55/0.8 s).
369. Add bomb gesture alternative on Board: twist the arrow 90 degrees and back.
370. Add accidental-bomb guard: bomb does not fire if the piece was lifted by a hand shadow (contact flicker filter).
371. Add piece flicker telemetry counter in a debug overlay (contacts lost per minute) for hardware testing.
372. Add seat reclaim timeout display: ring countdown showing the 1.5 s PARK_AFTER before a ship parks.
373. Add "arrow swapped" detection: if two arrows trade pads, keep ships with their glyphs and animate the swap.
374. Add colour-blind piece identification: ship ring shape differs per slot (circle, square, triangle, diamond) in addition to colour.
375. Add pilot-name entry on Board via dwell-typing on a letter grid in lobby.
376. Add custom pilot colours chosen in lobby (persisted per glyph).
377. Add co-op revive: fly through a downed ally's wreck for 1 s to revive at 1 hull, costing no reserve (Roadmap idea — schedule it).
378. Add revive progress ring around the wreck.
379. Add revive risk: reviving ship is slowed 30% during the channel.
380. Add squad revive limit per mission (2) shown in HUD.
381. Add shared reserve display animation when a reserve is spent (SQUAD RESERVE counter ticks with sound).
382. Add reserve donation: a pilot with bombs ≥4 can convert one bomb to +1 reserve once per mission.
383. Add formation flying bonus: ships within 160 px of each other for 5 s gain "Formation +10% score" until separated.
384. Add role prompts in lobby for 3–4 players (suggest one Tank, one Support by loadout).
385. Add co-op crate callouts: a collected crate shows "+Cannon — Blue" in the ticker for the whole squad.
386. Add crate ping: double-tap toward a crate to ping it for allies (marker lasts 2 s).
387. Add ally position edge indicators when a ship is off the visible area during warp.
388. Add friendly ship collision soft-push so ships never perfectly overlap and hide each other.
389. Add ship stacking transparency: overlapping ships fade the lower one to 60%.
390. Add split responsibilities in boss fights: HUD suggests target parts per pilot at boss start.
391. Add squad score (sum) shown alongside individual scores in HUD header.
392. Add "pilot of the mission" award at clear (most damage / most revives / most crates).
393. Add post-mission squad awards screen (Sharpshooter, Guardian, Scavenger, Survivor).
394. Add drop-out grace: a pilot leaving mid-mission keeps their arrow's progress banked (bankProgress on leave).
395. Add rejoin with same glyph restoring that arrow's exact loadout mid-campaign (glyph already stored).
396. Add spectator mode: a 5th contact watches with a camera that follows the lowest ship.
397. Add Board finger + piece mixed control polish: finger taps never steal a piece's seat (input already separates; add regression tests).
398. Add two-finger bomb for touch pilots mirroring right-click bomb for mouse.
399. Add lobby pad test: sitting on a pad plays that pilot's engine sound so players find their ship by ear.
400. Add "all arrows ready" launch fanfare when the last pad is claimed.
401. Add launch countdown 3-2-1 on Board after Launch is pressed (currently intro 3.4 s; add numbers).
402. Add per-seat input latency display in debug overlay for Board contacts vs render frame.
403. Add piece angle smoothing: aim uses a 3-frame average so hand tremor does not jitter aim (MAX_AIM clamp kept).
404. Add piece angle deadband of 2 degrees around straight-up.
405. Add magnetic pad snap: ship aim eases to 0 when the arrow points within 3 degrees of up.
406. Add Board-specific tutorial: "Set your arrow down" animation on title when no pieces are present.
407. Add Board attract mode: after 60 s idle on title, bots demo plays (demo mode exists; trigger on idle).
408. Add Board pause-resume piece check: after system pause, require each piece seen again before unpausing (returning flag exists; show checklist).
409. Add saved-game protection: if Board save fails, show the existing notice persistently in lobby, not only title.
410. Add multiple save slots on Board (3 campaigns) selectable on title.
411. Add guest arrows: a piece with an unknown glyph gets a fresh arrow without overwriting a saved one.
412. Add arrow level display in lobby: each pad shows its arrow's upgrade count and score.
413. Add lobby ship preview: the pad shows the actual drawn ship for that arrow's loadout.
414. Add "swap arrows" lobby gesture: two pieces lifted and swapped pads swaps pilots intentionally.
415. Add team revive already listed — also add self-rescue: a downed pilot tapping rhythmically shortens respawn by 0.5 s.
416. Add co-op difficulty auto-tune: if squad wipes twice, enemy fire pace eases 10% (visible "Squad adapting" note).
417. Add opt-out of auto-tune in Settings for purists/leaderboards.
418. Add async co-op: leave a "ghost arrow" (recorded run) that a solo player can fly alongside.
419. Add pass-and-play campaign: one keyboard, pilots take turns per mission, scores compared.
420. Add Board tournament mode: 4 arrows, fixed loadouts, 3 missions, total score wins.

## H. Solo play, bots and difficulty (421–470)

421. Add difficulty modes: Cadet / Pilot / Ace changing only numbers in levels.ts, bosses.ts, upgrades.ts (Roadmap Pathway 3).
422. Add Cadet: enemy fire pace x1.3 slower, reserves +3, boss HP x0.8.
423. Add Ace: enemy fire pace x0.85, hostiles +15% speed, boss HP x1.2, score x1.5.
424. Add custom difficulty sliders (enemy HP, fire rate, reserves) creating a non-leaderboard profile.
425. Add dynamic difficulty: after two deaths in a mission, next wave spawns 15% fewer small enemies.
426. Add solo balancing: 1-player crate drops per supply pass already 1 — guarantee a repair crate when at 1 hull.
427. Add solo wingman AI companion option (bot flies slot 2) for solo players who want co-op feel.
428. Improve bot: bots collect repair only when damaged (already) — add bot bomb use vs bosses at 50% boss HP.
429. Improve bot: bots prioritise boss parts that are unarmoured targets over adds.
430. Improve bot: bots avoid laser sweep arcs earlier (danger already scores lasers; increase lead time).
431. Add bot difficulty levels for demo/attract (Rookie flies like a new player, Ace like the current bot).
432. Add bot personalities in demo: one aggressive, one crate-focused, one survivor.
433. Add "fly with bots" fill option in lobby: empty slots filled by bots at launch.
434. Add bot takeover: a parked/absent pilot's ship is bot-flown after 5 s instead of parking (optional setting).
435. Add player skill rating from accuracy/deaths used to seed dynamic difficulty, stored locally.
436. Add per-mission recommended pilot count on campaign map ("Best with 2+").
437. Add solo score multiplier (x1.25) so solo scores compete fairly on mixed leaderboards.
438. Add practice mode per mission with invulnerability and infinite bombs (separate from Practice boss).
439. Add challenge seeds: enter a seed on title to replay an identical mission (World seed already deterministic).
440. Add "one hull" hardcore toggle per campaign.
441. Add "no upgrades" challenge toggle (crates give score only).
442. Add "glass cannon" challenge: hull 1, damage x2.
443. Add speedrun splits per wave shown in speedrun mode.
444. Add fail-state softening: on failure, show boss HP % reached and wave reached (item 335) with a "Retry at boss (Cadet only)" option.
445. Add adaptive tutorial difficulty: first campaign defaults to Cadet until mission 2 clears.
446. Add death recap per pilot: last 3 damage sources listed on the failed screen.
447. Add reserve economy tuning per difficulty (3 + 3/pilot base; Cadet 5 + 3/pilot).
448. Add score handicap display when difficulties are mixed in one squad (per-pilot difficulty in lobby).
449. Allow per-pilot difficulty in co-op (a child on Cadet beside an adult on Ace) with individual fire-pace scaling.
450. Add bot-filled balance testing for 3-player specifically in scripts/balance.ts output (already 1/2/4 tested; add 3).
451. Add human-playtest telemetry hooks (local only): deaths per wave exported as JSON from a debug key.
452. Add difficulty explanation screen with exact multipliers listed.
453. Add "recommended" marker on Pilot difficulty as the designed experience.
454. Add mid-campaign difficulty change in Settings (applies next mission, leaderboards split).
455. Add NG+ difficulty: all missions at +1 scaling loop with remixed bosses (items 222, 290).
456. Add daily challenge difficulty fixed to Pilot for fairness.
457. Add assist mode: auto-dodge nudge (ship eases 20 px from a lethal hostile once per 5 s).
458. Add assist: crate auto-collect radius +20 px (GRAB_R) in Cadet.
459. Add assist: bomb auto-fires when a lethal hostile is 30 px away and bombs >2 (opt-in).
460. Add invincibility toggle in practice only, clearly excluding leaderboards.
461. Add mission skip after 3 failures (Cadet): proceed with no hangar pick.
462. Add "watch bot clear it" on failed screen: demo takes over the same mission as a tutorial.
463. Add bot commentary tips during attract demo ("Bots dive for crates — so should you").
464. Add solo pause auto-save of exact world state to resume mid-mission after app close (browser).
465. Add deterministic replay of a solo run from seed + input log.
466. Add input log export for bug reports (seed + inputs + version).
467. Add balance report in-game: codex shows clear-rate guidance from scripts/balance.ts runs.
468. Add per-pilot-count balance pass: enemy count scaling 22% per pilot — test 2-player pacing specifically.
469. Add first-mission gentleness: mission 1 scouts fire pace (3.4–5.6 s) eased further for first-time arrows.
470. Add veteran detection: an arrow with a completed campaign starts new campaigns with optional Ace prompt.

## I. Controls and input (471–520)

471. Add full key rebinding for both keyboard pilots (WASD and arrows schemes).
472. Add gamepad button rebinding.
473. Add gamepad stick curve settings (linear / soft / aggressive).
474. Add gamepad dead-zone slider (5–30%).
475. Add left-handed mouse mode: bomb on left-click hold, move on motion (swap).
476. Add mouse sensitivity (ship follows pointer 1:1 currently; add 0.7–1.5x).
477. Add mouse aim wheel sensitivity and invert option.
478. Add touch relative-drag speed multiplier setting (drag is relative; scale it).
479. Add touch aim gesture: second finger drag rotates aim while first finger moves.
480. Add touch bomb button size/position options (bombRect is fixed at HUD corner).
481. Add virtual stick option for touch as an alternative to drag.
482. Add keyboard aim keys rebinding for Q/E and comma/period pairs.
483. Add keyboard bomb double-tap alternative for F key / slash key.
484. Add pause key rebinding (Esc/P) and a gamepad pause (Start) mapping test.
485. Add "any key to join" in lobby for keyboards (press your bomb key to claim a pad).
486. Add gamepad join by pressing A in lobby (nav ok already joins; make pads show pad index).
487. Add multiple gamepads mapping display (pad 1–4 icons) in lobby.
488. Add gamepad disconnect handling: ship parks with a "Reconnect pad" HUD note.
489. Add keyboard ghosting note: two keyboard pilots on one keyboard — warn when both choose overlapping keys.
490. Add input test screen in Settings: live ship following each device, aim readout in degrees.
491. Add aim angle numeric readout in debug/input test (MAX_AIM 0.8 rad = ~46 degrees shown).
492. Add piece angle calibration storage per glyph (offset saved with the arrow).
493. Add factory reset of calibration in Settings.
494. Add mouse leave-window handling: ship parks instead of sticking at the edge.
495. Add pointer lock option for mouse play in fullscreen browser.
496. Add prevent context menu already (contextmenu prevented) — add long-press bomb on touch instead of two-finger only.
497. Add accessibility remapping: one-switch scanning control for menus (see Accessibility).
498. Add voice-free alternative: all piece gestures also available as on-screen buttons on Board via finger tap.
499. Add input latency compensation: render ship at predicted position for keyboard/gamepad at 60 Hz STEP.
500. Add 120 Hz display support: simulation stays 1/60 STEP, render interpolation between steps.
501. Add reduced-latency mode: disable render interpolation for competitive play.
502. Add focus loss auto-pause already (blur + visibilitychange) — add a 3 s resume countdown.
503. Add window resize handling test on ultrawide and portrait (renderer.toGame mapping; add portrait letterbox art).
504. Add fullscreen toggle button on title (browser) with F key.
505. Add safe-area insets for browser on notched phones (HUD panels avoid the notch).
506. Add multi-touch limit handling: more than 4 fingers ignored gracefully with a "Max pilots" toast.
507. Add mouse pilot + touch pilot simultaneous on one device (already separate seats; add lobby hint).
508. Add drag from lobby pad to play already via taps — add keyboard-only full menu navigation focus ring visibility.
509. Add menu navigation with gamepad D-pad focus (nav exists; add visible focus outline per device colour).
510. Add menu wrap-around already in nav — add page acceleration when holding direction.
511. Add haptic tap on touch when a menu widget activates.
512. Add settings for dwell time on Board menus (0.9 s → 0.6/0.9/1.2 s).
513. Add dwell cancel: lifting the piece before dwell completes shows the ring draining.
514. Add pad dwell (0.35 s) progress already as ring — add numeric pilot colour fill on the pad.
515. Add "hold to confirm" for destructive actions (New Campaign) at 1.5 s dwell/key hold.
516. Add undo-new-campaign grace: old campaign kept as a backup slot for one launch.
517. Add input profiles per pilot (save bindings per slot/glyph).
518. Add export/import of settings + bindings as a JSON file (browser).
519. Add controller icons in HUD showing each pilot's device (piece/keyboard/pad/touch/mouse).
520. Add a controls overlay card toggled with H during play (non-pausing, fades after 3 s).

## J. HUD, menus, lobby and hangar (521–570)

521. Add a minimal HUD mode: only hull pips around ships and boss bar, panels hidden.
522. Add HUD scale setting (80% / 100% / 120%).
523. Add HUD opacity setting for panels (covered-fade already at 0.24; make it a setting).
524. Add boss part icons on the boss health bar showing which parts remain.
525. Add boss phase ticks at 66%/33% on the boss bar.
526. Add incoming wave timer icon (item 304) at top-right, away from the pause button.
527. Add reserve pool pips as ship icons instead of only a number.
528. Add bomb stock icons per pilot already in panel — add bomb flash when a bomb is restocked.
529. Add score ticker already suggested (item 190) with pilot-colour text.
530. Add mission timer (elapsed) small at top-left under mission name.
531. Add FPS counter toggle in Settings (debug).
532. Add "damage taken" flash on the hit pilot's panel border.
533. Add low-hull heartbeat: panel pulses red at 1 hull (plus item 40 audio).
534. Add shield recharge progress arc on the ship ring (11 s timer visualised).
535. Add invulnerability timer ring depleting around the ship (respawn/warp).
536. Add parked-ship countdown already as HUD text — add ring on the ship itself (item 372).
537. Add joining-player progress already as ring — add pilot colour preview of the joining slot.
538. Add lobby countdown when Launch will auto-enable (all pads claimed) — optional auto-launch setting.
539. Add lobby "How to play" card cycling 3 tips while waiting.
540. Add title screen high-score table (best per campaign already; show top 5 local scores with names).
541. Add title screen mission/boss silhouettes attract art behind the logo.
542. Add settings preview: changing volume plays a test sound (hit already on vol change; add music preview).
543. Add settings: master / music / effects separate sliders (currently one volume + music toggle).
544. Add settings: reduce flashes toggle (see Accessibility).
545. Add settings: colour-blind palette selector (see Accessibility).
546. Add hangar ship comparison: two loadout states side by side before/after pick.
547. Add hangar timer (optional 60 s) to keep Board sessions moving, with pause on any input.
548. Add hangar pilot order randomisation so slot 1 does not always pick first visually.
549. Add hangar "auto-pick recommended" button per pilot.
550. Add hangar history: show what each pilot picked last mission (icon trail).
551. Add victory screen stats table per pilot (score, kills, accuracy, deaths, crates).
552. Add failed screen stats (item 335/446 combined view).
553. Add pause screen showing current loadouts and mission progress (waves/boss HP).
554. Add pause screen controls recap per connected device.
555. Add pause screen "Restart from boss" (Cadet checkpoint, item 320).
556. Add quit-to-title confirmation on Board (dwell) to avoid piece accidents.
557. Add save indicator: small "Saved" feather icon when persist succeeds.
558. Add save-failed persistent banner (item 409) with retry button on web.
559. Add version number and build date on title (bottom corner) for bug reports.
560. Add credits screen (Bates LLC, Board SDK note, PolyForm licence link).
561. Add language selector groundwork: all UI strings externalised to one strings file.
562. Add English string polish pass: consistent naming (arrow/pilot/ship used consistently).
563. Add icon consistency: badges for all 9 upgrades already — add bombs badge in hangar cards too.
564. Add pad labels in lobby showing input source icon (piece/finger/key/pad) already as text; add icons.
565. Add "Players: N" summary and "Press Launch" pulse when seats >0 (Launch already dims at 0).
566. Add screen transition wipes between title/lobby/intro/play (cloud wipe per theme).
567. Add animated title logo (letters soar upward with contrails).
568. Add menu music already (title track) — add menu hover tick volume tied to effects slider.
569. Add reduced-motion menu option (no wipes, instant transitions).
570. Add first-launch welcome screen (3 panels: fly, collect, bomb) skippable and re-openable from Settings.

## K. Visuals, sprites and backgrounds (571–630)

571. Add sprite detail pass: panel lines and rivets on bombers/blimps at 1920×1080 (sprites cached once; cost is paint time only).
572. Add distinct silhouettes for fighter vs jet at a glance (delta wing vs swept wing is codex-only today).
573. Add enemy paint schemes per theme (desert, naval, night, arctic, void) via palette swap in sprites.ts.
574. Add player ship canopy reflections that shift with aim angle.
575. Add pilot helmet colours visible in canopy per slot.
576. Add wing-tip navigation lights blinking (red/green) on player ships.
577. Add formation lights on formation enemies so the group reads as a unit.
578. Add supply plane livery with a crate icon and blinking beacon.
579. Add boss sprite damage stages: smoke, fire, and missing panels per part HP quartile.
580. Add Leviathan core iris that opens as armour breaks.
581. Add Twin Fangs individual liveries (fang stripes differ per jet).
582. Add Zeppelin envelope patches and gondola windows lit at night (city variant reuse).
583. Add background parallax second layer (far mountains/skyline) scrolling at 30% of ground speed (ground is 60/s, clouds 150/s).
584. Add foreground cloud shadows drifting over the ground layer.
585. Add Coast: animated wave foam at island edges (tile already draws islands; animate a foam ring).
586. Add Coast: boats with wakes crossing rarely (non-interactive).
587. Add Canyon: dust devils drifting across the tile.
588. Add Canyon: river glint animation (sun sparkle moving with time).
589. Add City: window light flicker and occasional rooftop beacon sweeps (searchlights exist; add variety).
590. Add City: elevated train crossing on a bridge every ~40 s.
591. Add Arctic: aurora ribbons at the top during Whiteout boss phase.
592. Add Arctic: blowing snow already (drawWeather) — add gusts that lean snow direction with wind events.
593. Add Strato: shooting stars and a distant station silhouette.
594. Add Strato: earth curvature glow at the bottom edge during Leviathan.
595. Add per-mission sky gradient overlays (dawn on mission 1 to dusk on mission 5 campaign arc).
596. Add vignette and subtle film grain toggle for a "cinematic" look (off default).
597. Add colour grading per theme (warm canyon, cold arctic) as a fullscreen tint pass.
598. Add ship shadows that scale with "altitude" bob (currently flat shadows in background pass).
599. Add enemy shadows offset by their mode (dive shadows shrink as they dive).
600. Add water reflection shimmer under ships in Coast.
601. Add heat distortion behind boss engines (draw with offset copies, cheap on cached sprites).
602. Add crate art: parachute that cuts away at 300 px altitude with a puff.
603. Add crate art: each upgrade kind gets a distinct crate lid glyph (tint already per kind; add glyph).
604. Add pickup magnet visual: faint line from crate to pulling ship when inside pull radius.
605. Add bullet casing and tracer glow already — add shell glints falling from bombers.
606. Add hostile bullet distinct shapes by kind already (orb/tracer/bomb/rocket/flak sprites) — add flak burst puffs when flak expires.
607. Add laser rendering: core beam with flickering edges and ground scorch mark after it passes.
608. Add mine art: blinking proximity light that speeds up as a ship nears.
609. Add homing missile art: blinking seeker eye that locks colour when targeted ship changes.
610. Add stealth shimmer: predator-style distortion outline when cloaked (item 176).
611. Add explosion variety: fuel fireball (orange) vs electrical (blue) by enemy kind.
612. Add debris that matches the destroyed kind (wing, rotor, balloon fabric).
613. Add burning wreck falling for size-3 enemies instead of instant explosion only.
614. Add water splash / dust burst when debris hits the "ground" (bottom of tile).
615. Add ship warp-in art: hexagonal unfold matching Board piece geometry.
616. Add respawn beacon column of light at the respawn point 0.5 s early.
617. Add smart-bomb shockwave distortion ring expanding at 2,400 px/s visual (damage is instant; ring is cosmetic).
618. Add low-hull ship art: cracked canopy (item 33), bent wing, leaking fuel trail.
619. Add maxed-ship prestige trim (item 150) drawn as gold piping on wings.
620. Add hangar turntable: ship slowly rotates (aim sweep) so players see all parts.
621. Add codex 3D-style sprite viewer (rotate with aim) reusing hangar turntable.
622. Add background tile variety: 2 tiles per theme alternating to break repetition (TH 1440 tile repeats visibly).
623. Add landmark tiles: one unique landmark per theme per mission (lighthouse, mesa arch, tower, ice arch, station).
624. Add day arc: the sky darkens 5% per mission within a campaign session.
625. Add weather front transition when entering Whiteout (clouds thicken over 5 s).
626. Add letterbox bars during boss intros (cinematic) that retract on fight start.
627. Add kill flash frame already via explosions — add a subtle owner-colour edge glow on the killer's ship.
628. Add performance art budget: sprite cache already — add cache size readout in debug overlay.
629. Add sprite outline thickness scaling with PIECE_SCALE (1.4x ships) so parts read around a physical piece.
630. Add high-contrast outlines toggle for bright themes (Arctic snow washes sprites).

## L. Effects, camera and readability (631–670)

631. Add camera: slight look-ahead toward the squad centroid (max 40 px) instead of a fixed frame.
632. Add camera: boss fights ease the view up 30 px so boss parts are not clipped at entry.
633. Add camera shake trauma system (shake builds/decays smoothly) replacing fixed shake decrements (fx shake is linear today).
634. Add optional camera zoom 1.05x during boss fights on Board (large screen) only.
635. Add dynamic difficulty of readability: when hostiles > 40, hostile bullets shrink 15% visually (damage unchanged).
636. Add bullet/hostile colour separation audit: player shots by pilot colour, hostiles pink/orange — add shape coding (hostiles round, player shots elongated) already partly; complete for flak/rockets.
637. Add hostile warning outlines: hostiles within 100 px of a ship get a white rim.
638. Add laser warning line already as beam telegraph — add edge-of-screen arrows pointing to off-screen laser origins.
639. Add crate off-screen indicator when a crate will arrive from a supply plane (plane icon at edge).
640. Add pickup priority sorting: repair crates get a halo, upgrade crates a ring, bomb crates a square (shape coding, colour-independent).
641. Add colour-independent upgrade identification: each badge already distinct — add badge shape echo on the crate.
642. Add damage direction indicator: arc at ship edge pointing to the shooter for 0.5 s.
643. Add death cause icon floating at wreck (orb/tracer/bomb/laser/collision) feeding item 446.
644. Add particle budget scaling: LIMIT 900 particles — scale by device (Board 900, low-end web 400) auto-detected.
645. Add particle pooling to avoid GC hitches during boss death (many explosions in outro).
646. Add explosion light: brief radial light already (glow) — add ground illumination spot under large explosions.
647. Add smoke that drifts with theme wind (arctic gusts, canyon dust).
648. Add rain streaks in Coast storms (if weather variant added) that do not obscure bullets (draw under hostiles).
649. Add screen flash limiter already suggested (item 23) implemented as a luminance cap in renderer.
650. Add photo-sensitivity safe mode: no full-screen flashes, shake halved, laser strobe removed (see Accessibility).
651. Add kill confirm sound tick rising with combo (pairs with item 27).
652. Add crate magnetic shimmer already (item 604) plus a soft ping when pull starts.
653. Add boss part focus reticle for the nearest part to each ship's aim line.
654. Add aim assist visual: targeted enemy gets corner brackets when inside aim cone.
655. Add target health micro-bar only on the bracketed enemy (readability without clutter).
656. Add formation dive telegraph already (item 210) as a blinking canopy light.
657. Add supply plane audibility: engine doppler pan so players hear which side it enters.
658. Add low-reserve warning: reserve icons flash and a klaxon once when reserves hit 1.
659. Add mission-clear slow banner already outro — add "MISSION CLEAR" stamp with grade preview.
660. Add failed banner with boss HP remaining % stamped ("Leviathan 23% left").
661. Add readability test: automated screenshot contrast check per theme in tests (headless screenshots exist; add assertions).
662. Add text scaling: all outlined text respects HUD scale setting.
663. Add minimum text size floor (20 px at 1080p) enforced in screens.ts.
664. Add icon + text pairing for every HUD message (no text-only alerts).
665. Add settings preview of readability toggles on a sample fight image.
666. Add spectator readability: in attract demo, add pilot name tags above bot ships.
667. Add replay readability: slow replay (0.5x) toggle after death to learn the pattern (pairs with item 465).
668. Add hitbox view toggle in practice (shows SHIP_HIT_R 22 circle and enemy radii).
669. Add graze radius faint circle in practice hitbox view (item 29).
670. Add damage flash on boss parts synchronised to a part HP pip decrement animation.

## M. Audio, music and mix (671–720)

671. Human listening pass on a real speaker for every effect/loop/tune (Roadmap Pathway 2) — schedule before 1.3.
672. Add separate Board speaker mix: less sub-bass, brighter tracers (Board speakers differ from headphones).
673. Add per-sound voice-limit audit during a dense 4-player boss fight (audio.ts limits exist; verify no dropouts).
674. Add master limiter already (ceiling) — add a loudness meter in debug to verify modest volume.
675. Add dynamic range: quiet menu, loud boss — add a "Night mode" compressor setting.
676. Add individual sliders already (item 543): implement music/effects/ambience three-bus mix in audio.ts.
677. Add engine loops that follow each pilot ship's speed (LOOPS exist; add per-ship pitch at Board distance).
678. Add doppler/pan already for enemies — add pan for crates descending near a ship.
679. Add distinct pickup sounds per upgrade kind (pickup event carries kind; give cannon a heavier clunk than magnet).
680. Add shield recharge complete chime when shield returns to full (11 s timer end).
681. Add hull-low alarm loop (soft beep every 1 s at 1 hull) with mute at Cadet.
682. Add bomb warning beep already suggested visually (item 55) — add 150 ms rising tone.
683. Add laser charge rising pitch already (item 255) implemented in synth.
684. Add boss phase stingers (66%/33%) as short brass hits in music.ts style.
685. Add boss intro sting per boss (5 unique 2 s stingers).
686. Add mission-clear jingle variants per theme (fanfare after outro; title returns after 3.5 s today).
687. Add failure sting that resolves into the title track without a hard cut.
688. Add hangar ambience: hangar room tone + distant engines while picking upgrades.
689. Add lobby ambience: airfield wind and radio chatter blips (synthesized, no samples per project rule).
690. Add radio voice-like blips for pilot callouts (item 283) using formant synth, no recorded voice.
691. Add music intensity layers: drums add when hostiles > 10, strip back when sky is clear.
692. Add boss music second layer at 50% HP (item 262) as added percussion, same tune.
693. Add supply plane music duck: music dips 2 dB when the supply plane crosses (callout clarity).
694. Add smart-bomb sound that scales with number of enemies destroyed.
695. Add combo pitch ladder: kill chain (item 27) raises a tick pitch per step, resets on damage.
696. Add graze whoosh already (item 28) as a filtered noise pass panned to the ship.
697. Add near-boss warning klaxon already visual — add two-tone horn at bossWarning start.
698. Add countdown beeps for launch 3-2-1 (item 401) and hangar auto-launch (item 130).
699. Add UI sound set completion: hover, confirm, back, error, dwell-complete each distinct (tick/join exist; add the rest).
700. Add dwell progress ticking (soft clicks accelerating) on Board menus.
701. Add music: second coastal theme variant for mission replays (same composer style, new melody in music.ts data).
702. Add music: canyon harmonica-style lead already synthesized — add a night-raid synthwave variant toggle.
703. Add adaptive music already layered (item 691) for hangar: calm version of the next mission's theme.
704. Add mute-on-focus-loss already via suspend — add gradual 200 ms fade instead of a hard suspend click.
705. Add audio latency calibration in Settings (offset test tone vs visual flash).
706. Add headphone vs speaker EQ preset toggle on web.
707. Add mono mix toggle (accessibility + Board single-speaker clarity).
708. Add left/right balance slider (accessibility).
709. Add "effects only, no music" quick toggle on pause (music toggle exists in Settings; surface it in pause).
710. Add sound test screen playing every SOUNDS entry by name for the listening pass (item 671).
711. Add tune test screen playing all 7 tracks (title, 5 themes, boss) with loop-join visual marker.
712. Verify every loop joins click-free after any synth change (tests/sound.test.ts already checks; add it to the release checklist gate).
713. Add explosion sound distance attenuation already partly — add low-pass by distance so far explosions muffle.
714. Add own-ship gun volume duck when 4 ships fire together (avoid masking boss cues).
715. Add priority audio queue: boss/laser/rescue cues never dropped by voice limits.
716. Add accessibility audio cues: distinct tones for crate types (repair high, upgrade mid, bomb low).
717. Add audio cue for a crate about to expire (item 330 beep) panned to its position.
718. Add audio cue when a co-op revive channel starts/completes (item 377).
719. Add end-of-mission audio summary sting keyed to grade (S grade brighter).
720. Add credits music (title track reprise at lower volume).

## N. Progression, campaign and saves (721–770)

721. Add campaign map already (item 337) as the hub between missions instead of immediate hangar after the first clear.
722. Add per-arrow pilot profile: total kills, missions, favourite upgrade, play time (persisted).
723. Add arrow retirement/hall of fame: completed arrows listed with stats on title.
724. Add campaign difficulty stamp on saves (leaderboards split by difficulty).
725. Add save versioning migration tests (parseCampaign tolerates damage; add v1→v2 fixture tests when v2 lands).
726. Add save backup: keep last-known-good copy; on corrupt load, offer restore instead of silent new campaign.
727. Add save export/import file on web (JSON) for moving between browsers.
728. Add Board save sync indicator already (item 557) plus last-saved timestamp in Settings.
729. Add multiple campaigns already (item 410) with rename via dwell keyboard.
730. Add campaign delete with hold-to-confirm (item 515).
731. Add "continue" that resumes at the exact next mission already (level clamped) — add hangar-state restore if quit during hangar.
732. Add mid-mission checkpoint save on web already (item 464) extended to Board (save on system pause).
733. Add settings persistence already in campaign — split settings from campaign so New Campaign keeps bindings/calibration.
734. Add per-glyph settings (calibration, colour, name) stored separately from slots (item 492/376/375 unified store).
735. Add first-time user flag per arrow so tutorials trigger per pilot, not per device.
736. Add campaign playtime and session count in profile.
737. Add best-score already (best) — add best per mission per pilot count.
738. Add best grade per mission already (item 317) persisted and shown on map.
739. Add completion percentage on title (missions, bosses, codex, achievements).
740. Add NG+ save flag already (item 455) with loop counter shown on map.
741. Add prestige already (item 150) persisted across NG+ loops.
742. Add seasonal reset option: archive current campaign to hall of fame and start fresh with a badge.
743. Add cloud save on web via batesai.org account (opt-in, privacy-reviewed; no personal data rule applies).
744. Add local network save transfer QR (encode save JSON) between Board and phone browser.
745. Add save data size guard and sanitize tests already (sanitizeLoadout) — add fuzz tests for parseCampaign.
746. Add recovery: if arrows array is damaged, rebuild missing arrows fresh instead of failing the whole save.
747. Add settings: auto-save indicator already; add manual save button in pause for certainty.
748. Add "last session" summary on title: "Last flight: Mission 3, 12,400".
749. Add streaks: days played counter (local date only) with a hangar badge.
750. Add pilot level (XP from score) per arrow, purely cosmetic ranks (Cadet → Ace) shown in lobby.
751. Add XP already as pilot level — add rank insignia drawn on the ship tail.
752. Add unlockables by pilot level: liveries, contrail colours, callsigns (cosmetic only).
753. Add callsign selection per arrow (list of 24) shown in HUD instead of only colour names.
754. Add ship name painting on the hull in hangar (callsign text tiny).
755. Add campaign branching already (item 321) persisted as map state in save v2.
756. Add mission replay unlocks already (item 318) stored per campaign.
757. Add codex unlock state persisted (enemies/bosses seen).
758. Add achievement state persisted (see next section) in save v2.
759. Add leaderboard local table already (item 540) persisted top-10 per mode.
760. Add ghost data storage (item 418) capped per mission (best run only).
761. Add settings migration: volume/music/shake already — add new settings defaulting safely in parse.
762. Add save checksum to detect partial writes on Board power loss.
763. Add atomic save on Board: write temp then swap via platform save API if available.
764. Add play-session auto-backup before New Campaign (item 516) stored as "Previous campaign".
765. Add restore-previous in Settings (one level deep).
766. Add data export already (item 727) including settings and profiles in one file.
767. Add privacy note in Settings: all data stays on device (matches project no-personal-info rule).
768. Add child profile flag: extra assists and no leaderboards, set in lobby per arrow.
769. Add family sharing: one Board, four arrows, each with its own campaign branch from a shared map.
770. Add campaign summary export as an image (stats card) generated on canvas for sharing.

## O. Score, stats, achievements and leaderboards (771–810)

771. Add end-of-mission stat sheet already (item 551): score, kills by kind, accuracy, deaths, crates, bombs used, time.
772. Add damage dealt/taken per pilot (world tracks score/kills; add damage accumulators).
773. Add boss damage share % per pilot (item 265 unified).
774. Add accuracy already from shots/hits (item 80) shown per weapon kind.
775. Add crate efficiency: crates collected / crates spawned per pilot.
776. Add survival time and deaths per mission in profile aggregates (item 722).
777. Add combo already (item 27): track max combo per pilot per mission.
778. Add graze already (item 28): track grazes per mission, award "Untouchable" at 25 grazes no-hit.
779. Add score breakdown screen: base kills + bonuses (formation, flawless, boss, combo) itemised.
780. Add local leaderboards per mission × pilot count × difficulty (top 10, initials entry).
781. Add local leaderboard per boss time-attack already (item 249).
782. Add endless/patrol leaderboard already (item 316/342).
783. Add daily challenge leaderboard (local table by date seed, item 341).
784. Add online leaderboards on batesai.org (opt-in initials only, no accounts required, anti-cheat seed check).
785. Add friend code leaderboard: share a code, compare local tables via exported JSON (no server).
786. Add achievement system: 40 achievements across combat, bosses, co-op, and challenges.
787. Add achievement: First Flight (clear mission 1).
788. Add achievement: Fully Loaded (any arrow reaches 14 upgrade levels / canard stage).
789. Add achievement: Maxed Cannon / Maxed Shield / Maxed Wingman (per upgrade at max).
790. Add achievement: Flawless Boss (item 243) per boss (5).
791. Add achievement: Squad Goals (clear a mission with 4 pilots, no deaths).
792. Add achievement: Lifesaver (3 revives in one mission, item 377).
793. Add achievement: Scavenger (collect 15 crates in one mission).
794. Add achievement: Bombardier (destroy 20 enemies with one smart bomb).
795. Add achievement: Untouchable already (item 778) and Glass Ace (clear Ace at 1 hull challenge).
796. Add achievement: Formation Perfect (item 220) and Golden Scout (item 219).
797. Add achievement: Boss Rush clear (item 266) and NG+ clear (item 455).
798. Add achievement toasts (corner, pilot-coloured) with sound, non-pausing.
799. Add achievements screen with progress (e.g. 12/15 crates toward Scavenger).
800. Add hidden achievements (3) for secrets (golden scout mission, pacifist phase, item 274).
801. Add stats-driven tips on failed screen ("Your squad takes most damage from mines — shoot them early").
802. Add weekly local summary on title ("This week: 3 missions, best 48,200").
803. Add score sharing image already (item 770) with grade and stats.
804. Add anti-cheat for online boards: submit seed + input hash; server replays with bot-difficulty world (deterministic sim exists).
805. Add replay-verified badge on online entries that pass server replay.
806. Add pilot-count fairness already (item 437 solo multiplier) applied in online sorting.
807. Add personal best ghosts already (item 144/760) racing the score ticker live ("+320 vs your best").
808. Add live delta to personal best during a mission (small +/- under score).
809. Add mission grade thresholds tuned from balance data and shown before launch ("S = 60,000+").
810. Add codex stats per enemy (times killed, times it killed you) feeding item 801 tips.

## P. Game modes and replayability (811–860)

811. Add Endless Patrol already (item 316/342) as a title mode.
812. Add Boss Rush already (item 266).
813. Add Time Attack per mission already (item 344 speedrun unified): medal by time.
814. Add Score Attack per mission: 3-minute maximised score, waves loop.
815. Add One-Hull Run already (item 440) as a named mode with its own board.
816. Add No-Upgrade Run already (item 441) as a named mode.
817. Add Glass Cannon already (item 442) as a named mode.
818. Add Pacifist Challenge: score only from grazes and crate collection for one mission (auto-fire disabled variant).
819. Add Bombers Only: damage only from smart bombs and collisions avoided — novelty weekly mode.
820. Add Formation Trial: only formation waves, Perfect Wave scoring (item 220).
821. Add Minefield Trial: mine/rush/missile waves only, survival time board.
822. Add Daily Patrol already (item 341) with a shared seed shown.
823. Add Weekly Boss already (item 267) with modifier.
824. Add Gauntlet campaign: all 5 missions, no hangar (fixed growing loadout), one reserve pool.
825. Add Ironman already (item 345) as Gauntlet's hard variant.
826. Add Co-op Versus: 2v2 pilots race parallel waves, first boss kill wins (split scoring, same world, friendly ghosts).
827. Add versus: crate steal — collecting a crate denies it to the opposing pair (shared crate pool).
828. Add Last Arrow Standing: 4 ships, shrinking safe zone, hostiles as hazards, last alive wins.
829. Add King of the Sky: hold the marked zone for 30 s total while waves attack.
830. Add Rescue Run: escort objective (item 309) as a standalone mode.
831. Add Bombing Run: ground targets only (item 326), score by targets destroyed in 2 minutes.
832. Add Training Range already (item 73) as a mode from title.
833. Add Boss Practice already (item 250) in the mode list.
834. Add Custom Patrol builder: pick theme, wave list, boss (from item 349 format) and share as JSON.
835. Add Random Patrol: fully randomised waves (seeded) with a share code.
836. Add Marathon: endless already — add loop boss every 5 waves.
837. Add Sprint campaign: missions at 70% wave counts for a 20-minute full clear.
838. Add Zen mode: no failure, enemies do not fire, fly and collect (for young kids / demo).
839. Add Demo/Attract already (item 407) selectable from title ("Watch demo").
840. Add Replay Theatre: watch saved replays/ghosts (item 465) with pause/slow controls.
841. Add Challenge of the Day on title (one card, one reward badge).
842. Add tournament already (item 420) with bracket for 4 arrows across modes.
843. Add handicap matches in versus: loadout levels capped per side.
844. Add mirror match in versus: identical loadouts and seed.
845. Add "second quest" NG+ already (item 455) with remixed bosses and new crate rarity.
846. Add permadeath arrow mode: an arrow that loses all reserves is wiped (separate hardcore save).
847. Add roguelite run: random offers after every wave (not only mission end), run ends on failure.
848. Add roguelite already — add run modifiers drawn from item 314 list.
849. Add draft mode: squad drafts upgrades from a shared pool in hangar (snake order).
850. Add auction-free already draft — add banter-free quick draft timer (item 547).
851. Add solo gauntlet leaderboard already; add squad gauntlet board.
852. Add mission randomiser in NG+: waves shuffled across themes with matching palettes.
853. Add boss randomiser in NG+: boss of mission N+1 guards mission N (announced on map).
854. Add seasonal event: December "Whiteout Festival" (arctic variants of all missions, cosmetic snow).
855. Add seasonal event already — add any-date manual event toggle in Settings for testing.
856. Add community challenge codes already (item 835 share code includes mode + seed + modifiers).
857. Add QR share for challenge codes on Board (display) / web (copy link with ?challenge=).
858. Add challenge link handling in web build (location.search parsing like demo/level today).
859. Add mode explanations (one line each) on the mode select screen.
860. Add "recommended for N players" tags on every mode.

## Q. Onboarding, tutorial and help (861–890)

861. Add a 60-second interactive tutorial mission (target drones item 207, one crate, one bomb) before first campaign.
862. Tutorial step: move (per connected device, contextual prompts).
863. Tutorial step: aim (rotate arrow / wheel / Q-E) at a marked target.
864. Tutorial step: collect a crate (magnet pull shown).
865. Tutorial step: drop a smart bomb (per device gesture, item 59).
866. Tutorial step: survive a laser telegraph (safe boss-part prop).
867. Tutorial step: hangar pick (choose 1 of 3, item 127 preview shown).
868. Add first-mission contextual tips already (item 340): first crate, first hit, first shield break each tip once.
869. Add tip: "Guns hold fire on an empty sky" when a new player looks for a fire button.
870. Add tip: "Armoured core takes reduced damage — break the guns first" at first boss.
871. Add tip: "Crates drift to you, but you still have to fly to them" on first missed crate.
872. Add tip: "Lift and set your arrow to bomb" shown only to piece pilots at first bomb stock >0.
873. Add contextual help card (item 520) with the player's actual bindings.
874. Add codex already (items 135/208/268) accessible from pause and title.
875. Add codex search/filter by name.
876. Add "How scoring works" codex page (breakdown item 779).
877. Add "How armour works" codex page (0.35x rule, item 254).
878. Add "How co-op scaling works" codex page (boss 0.62/pilot, counts 22%, HP rules from DESIGN.md).
879. Add glossary (arrow, pilot, ship, pad, reserve, hull, pip) on the welcome screen.
880. Add video-free animated diagrams in codex (canvas animations, no video files per project rules).
881. Add practice range tips that react ("You stood in the laser — watch for the warning line", item 868 style).
882. Add post-death tip already (item 801) keyed to the actual death cause (item 643).
883. Add new-player mission 1 pacing already (item 469) plus a "First flight" badge.
884. Add returning-player refresher: after 14 days away, offer the 20-second refresher (move/bomb only).
885. Add Board setup guide screen (place arrows, Launch, lift-to-bomb) with animations.
886. Add browser setup guide (click Take Off, click a pad, Launch — from README) as the welcome flow.
887. Add help for "my piece won't join": troubleshooting card (reseat, check pad, guest arrow item 411).
888. Add help for "aim runs backwards": link to calibration (item 362) from pause.
889. Add accessibility help page listing every assist and where to enable it.
890. Add credits/help version footer already (item 559) plus a "Report a problem" card showing version + seed (item 466).

## R. Accessibility and comfort (891–930)

891. Add colour-blind palettes: deuteranopia/protanopia/tritanopia pilot + hostile palettes (pilot colours are red/blue/gold/green today).
892. Add shape coding everywhere already (items 374/640/641) audited as a checklist.
893. Add high-contrast mode already (item 630) plus darker backgrounds toggle.
894. Add reduce flashes already (item 650 photo-sensitivity): cap flashes at 3 per second, no full-white frames.
895. Add reduce shake slider already (item 14) down to zero, independent of the on/off.
896. Add reduce motion already (item 569) plus disabling camera look-ahead (item 631).
897. Add text size already (item 662 HUD scale) extended to menus and codex.
898. Add dyslexia-friendly font option (heavier, wider-spaced sans in FONT stack).
899. Add subtitle/caption line for major audio cues ([Boss warning], [Laser charging], [Supply plane left]) at screen bottom.
900. Add visual cue captions already — add caption toggle and caption size.
901. Add mono audio already (item 707) and balance already (item 708) in an Audio accessibility group.
902. Add one-handed mouse mode already (item 475) and one-handed touch (move + auto-bomb assist item 459).
903. Add switch access already (item 497): menu scanning and a single-button bomb/move-assist in Zen.
904. Add hold-vs-toggle options for focus/precision mode (item 42).
905. Add input timing windows already (item 368 bomb gesture) extended to dwell (item 512) in one "Timing" group.
906. Add larger touch targets setting (bomb button +50%, item 480).
907. Add left-side HUD option (panels mirrored) for left-handed Board seating.
908. Add seating rotation: HUD panels rotate to the side of the Board where each pilot sits (Board is around-table; support 180-degree seats).
909. Add upside-down seat mode for pilots across the table (ship controls relative to their view) — Board-specific.
910. Add hearing cue alternative: every audio-only cue gets a visual twin (checklist audit item).
911. Add low-vision: enemy/hostile size +10% visual (hitboxes unchanged) toggle.
912. Add low-vision: bullet size +25% visual toggle (item 76 inverse).
913. Add screen reader friendly web menu (the canvas game gets an HTML overlay menu mirror for the web build).
914. Add keyboard-only full play already possible — audit: every mouse/piece action has a key equivalent (checklist).
915. Add remappable everything already (items 471–474) including menu confirm/back.
916. Add pause on demand already — add auto-pause when no input from any pilot for 60 s in play (Board idle safety).
917. Add session length reminder (gentle, every 30 min, title only, disable-able) for family play.
918. Add young-player mode already (item 768 child profile): Zen-like assists, no failure pressure, in lobby.
919. Add profanity-free guarantee already (project rule) — add a content note for parents on the website listing page.
920. Add photosensitivity warning on first launch (one screen, remembered).
921. Add volume starts modest already (0.5 default, ceiling) — add "first launch volume check" tone at low level.
922. Add comfort: disable screen-edge damage vignette (item 22) in reduce-flashes.
923. Add comfort: laser brightness cap in reduce-flashes.
924. Add alternative to flashing boss warning (item L): steady banner in reduce-flashes.
925. Add tutorial replay any time already (item 885/886 in Settings → Help).
926. Add "explain this screen" dwell/key (long-press ?) narrating the current menu via captions.
927. Add language: Spanish string pack (strings externalised item 561 enables it).
928. Add language: icon-first menus already — reduce text dependence (item 664 audit).
929. Add age-appropriate difficulty labelling (Cadet described as "For learning", Ace as "For experts").
930. Add accessibility presets (Low vision / Hearing / Motion / Motor) applying grouped settings in one tap.

## S. Performance, reliability and platforms (931–970)

931. Verify 60 fps at 1920×1080 on Board hardware (Roadmap Pathway 1.6) with the FPS counter (item 531) and fix hot spots.
932. Profile renderer: sprite cache already — add per-frame draw-call count in debug overlay.
933. Add dirty-rectangle HUD redraw (panels change rarely; full canvas redraws every frame today).
934. Add background tiles already pre-rendered — add GPU-composited layer split (ground/clouds/HUD canvases).
935. Add particle pooling already (item 645) and bullet array pooling in world.
936. Add spatial grid for bullets vs enemies (hitTargets is O(bullets × enemies) today) to hold 60 fps at cannon-5 ×4.
937. Add enemy update LOD already (item 217) extended to hostiles off-screen.
938. Add adaptive quality: if frame time >20 ms for 2 s, reduce particle limit and cloud density automatically.
939. Add quality settings (Auto / High / Low) overriding adaptive.
940. Add Board thermal guard: Low quality auto-engages if frame times rise mid-session.
941. Add web build size budget: single-file dist already — add a CI size check (fail if >X KB growth).
942. Add lazy music rendering already (rendered on first need) — add progress-free pre-render of the title track only.
943. Add audio buffer underrun guard: if Web Audio stalls, drop ambience loops before effects.
944. Add crash recovery on web: if a frame throws, auto-pause and offer reload with campaign intact (save already per mission).
945. Add error overlay already for save (item 558) extended to a general "Something went wrong — your progress is saved" card.
946. Add deterministic fixed-step already (STEP 1/60) — add spiral-of-death guard test (acc capped 0.2 s today; test it).
947. Add long-session memory test: 2-hour attract demo without growth (sprite/particle caches audited).
948. Add Board SDK version pin and upgrade checklist (devDeps are beta; document tested SDK versions in BOARD_DEVICE.md).
949. Add model.tflite version check at pack time (pack-board already needs it; fail loudly on mismatch).
950. Add macOS WKWebView app already (Roadmap Pathway 5) as a downloadable beta.
951. Add phone layout test pass (Roadmap Pathway 5): portrait letterbox (item 503) verified on 2 phone sizes.
952. Add PWA install for the web build (offline play, home-screen icon — new library icon asset reuse).
953. Add offline-first already (single file) — add a service worker only if PWA needs it, keeping the one-file rule for releases.
954. Add Safari WebKit test pass already (runs in WebKit) — add iOS Safari touch test with item 951.
955. Add Firefox test pass (canvas + Web Audio differences).
956. Add gamepad browser matrix test (Xbox/PlayStation/Switch pads) for nav mappings.
957. Add Board pause/resume soak test: 50 system pause cycles without losing seats (returning flow item 408).
958. Add piece rebind soak test: 100 lift/set cycles per glyph without seat loss (input tests extended).
959. Add save/load soak: 500 save cycles on Board without corruption (checksum item 762).
960. Add power-loss simulation test for Board saves (atomic write item 763).
961. Add version migration already (item 725) tested on every release candidate.
962. Add telemetry-free crash log already (item 466 input log) stored locally, export on demand only.
963. Add feature detection: if Canvas 2D unavailable, show the existing error as a friendly card (draw.ts throws today).
964. Add Web Audio unavailable fallback: silent play with captions (item 899) instead of failure.
965. Add reduced-data release zip already — add delta notes in RELEASING.md for what changed per release (docs only).
966. Add automated headless screenshot suite already — add per-release screenshot diff vs golden images.
967. Add balance gate already (balance.ts) in CI: fail a release if any mission cannot be cleared by bots at 1/2/4.
968. Add performance gate in CI: headless frame-time budget on mission 5 boss with 4 bot pilots.
969. Add accessibility gate in CI: contrast assertions (item 661) block release.
970. Add release checklist automation already (RELEASING.md) as a script printing pass/fail per gate.

## T. Code, tests, tooling and release (971–1000)

971. Add unit tests for every new enemy kind's fire/movement (rules.test.ts pattern per SPECS entry).
972. Add unit tests for every new boss attack (bosses.test pattern; coreArmored cases extended).
973. Add property test: sanitizeLoadout never returns out-of-range values for random inputs (fuzz, item 745).
974. Add property test: World never stalls — every mission reaches boss or failure within a time bound for random seeds.
975. Add golden-seed regression: fixed seeds produce identical event streams after refactors (determinism exists; lock it).
976. Add input fuzz: random piece lift/set/contact sequences never duplicate a seat (manager tests extended).
977. Add Board SDK stand-in already (board.test.ts) — add contact-flicker simulation (item 371 data).
978. Add audio tests already (sound.test.ts) extended to every new SOUNDS/LOOPS entry automatically by enumeration.
979. Add renderer smoke tests: every theme/boss screenshot loads with zero console errors (headless suite item 966 as a test).
980. Add type-check gate already (`npm run check`) in CI on every push (AGENTS rule: check + test + build before commit).
981. Add lint/format config (none in repo today) with the existing code style as the baseline, no mass reformat.
982. Add dead-code pass: platform-web.ts is 5 lines — keep, but add a comment test that web build contains no Board SDK (build assertion).
983. Add build assertion already (item 982) as a script failing if dist/index.html mentions the SDK.
984. Add bundle analysis already (item 941) printing the top contributors per build.
985. Add docs: IMPROVEMENTS-1000 cross-references in ROADMAP pathways (link item ranges per pathway).
986. Add docs: a "pick your first issue" guide mapping 20 beginner items (e.g. 519, 557, 559, 603, 616) to files.
987. Add docs: balance tuning guide (how to run balance.ts, read output, adjust levels/bosses numbers).
988. Add docs: adding-an-enemy checklist (spec, sprite, sound check, tests — Roadmap Pathway 4 expanded).
989. Add docs: adding-a-boss checklist (parts, armour, patterns, music phase, tests).
990. Add docs: adding-a-mission checklist (theme, waves, boss, landmark, playtest).
991. Add example community mission JSON already (item 350) shipped in docs/examples/ and validated in tests.
992. Add scripts: balance for 3 pilots already (item 450) plus per-boss time report.
993. Add scripts: screenshot tour generating all screens/themes/bosses into a review folder (extends soar-playtest manual shots).
994. Add scripts: pack-board dry run that validates model/config without hardware.
995. Add release: GitHub release per RELEASING.md with the one-file web zip and Board pack checksum listed.
996. Add release: batesai.org/soar/ deploy check (fetch the page, assert version string item 559 matches the release).
997. Add release: archive prior builds (project rule: exactly one current version live, old builds archived).
998. Add changelog for players on batesai.org/soar/ (public page carries no repo changelog per AGENTS; website news is separate).
999. Add issue templates referencing IMP numbers from this list so improvements are tracked.
1000. Re-run this list each release: mark items shipped, renumber nothing, and append new ideas as 1001+ in a "Wave 2" section.





## Wave 2 (1001+)

Added during the Batch 6 sweep and from live playtest reports. Nothing above
1000 is renumbered; shipped items are marked in PROGRESS-1000.md.

1001. Death costs the whole build: respawn flies factory-fresh; a co-op revive keeps every upgrade.
1002. Flak Cannon: a ranked alternate weapon lobbing slow shells that burst and splash (max rank X).
1003. Tesla Arc: a ranked alternate weapon whose lightning chains foe to foe (max rank X).
1004. Board arrows reclaim their own seat by glyph identity at any distance, so lifting a piece never changes its pilot's colour.
1005. Duplicate/shadow contacts of a seated arrow never spawn an extra plane at drop-in.
1006. Boss damage tallied per pilot and shown as a share column on the victory screen (with deaths and crates).
1007. Per-boss flawless achievements (one per boss) plus hidden achievements shown as ??? in the codex.
1008. Pacifist Patrol: a mode where guns never fire and only grazes and crates score, on a 3-minute board.
1009. Challenge links (?challenge=SEED) start everyone on the same Random Patrol seed.
1010. Release gates as scripts: check-dist, check-size, contrast-check, perf-gate, screenshot-tour, release-check, CI workflow.
1011. Title status line: % complete, day streak, weekly missions, last flight summary.
1012. Failed-screen tips keyed to the actual top damage cause (mines, lasers, bosses).
