# IMPROVEMENTS-1000 — failures and blocked items

Every item in IMPROVEMENTS-1000.md ends in one of three states: shipped (in PROGRESS-1000.md), already covered by the shipped game, or listed here with the reason it cannot be completed in code now. Categories: Hardware (needs a Board console), Human (needs a person to listen, playtest or decide), Decision (needs a product/input choice first), Duplicate (covered by another shipped item), Rule (conflicts with AGENTS.md project rules: all art and sound made in code, no third-party assets, no emoji), Large (a whole new system; recorded so it is not silently dropped).

## Section A/B (combat feel, shooting)

- #15 Directional shake — Deferred. Screen shake is a magnitude in fx.ts applied on both axes; a directional first-axis kick needs a shake-vector rework with no reliable headless test. Cosmetic only.
- #24 Chromatic offset on boss death — Deferred. Canvas 2D cannot fringe a frame without re-drawing the scene through tinted copies; cost and risk outweigh one frame of effect.
- #38 Death-cam zoom — Blocked by design. The renderer maps pointer input with a fixed full-screen transform (`toGame`); zooming the view during respawn would desync piece/touch input from the drawn ship.
- #41 Manual fire option — Decision needed. Fire is automatic by design for every device; a manual-fire key binding has to be chosen per device (keyboard pair, gamepad, wheel, touch) before it can be built fairly.
- #42 Focus/precision mode — Decision needed. Same input-binding decision as #41; also changes cannon spread against the rank-10 pattern table.
- #43 Charged shot — Decision needed. Same binding decision as #41.
- #44 Spread toggle (wide/concentrated) — Rule-adjacent conflict. Cannon behaviour is defined by the rank-1-to-10 pattern table, and tests lock every upgrade kind to max rank 10; a per-pilot spread toggle needs a new loadout dimension first.
- #52 Owner-tinted missile trails — Deferred cosmetic. Missile trails are uncoloured smoke sprites from fx.ts; tinting per owner needs coloured trail sprites.
- #54 Smart-bomb shape variants per pilot — Deferred cosmetic. Bomb rings already tint by pilot colour; distinct ring shapes need new particle kinds.
- #69 Wingman formation choice — Decision needed. Drone stations are fixed by rank in `droneOffsets`; formations need a hangar choice UI and per-pilot storage.
- #70 Wingman drones prioritise missiles — By design. Wingman drones fire straight from fixed stations; homing priority would make them a second missile system. Item #71 ships the achievable part (recall pulse).
- #73 Firing-range hangar screen — Large. A new screen with stationary targets and a loadout lab; recorded, not silently dropped.
- #75 Friendly-fire pass-through shimmer — Not applicable. Player bullets never collide with ships, so there is no friendly fire to signal; the shimmer would be decoration on a non-event.
- #79 Dry-fire click — Blocked by #41. There is no manual trigger to click when the sky is empty.

## Later sections (recorded as classified)

- #361 Piece orientation on Board hardware — Hardware. Needs the console and the Arcade piece set; the recap test in the 1.2.0 session is the check.
- #671 Human listening pass — Human. Roadmap Pathway 2; a person must hear the mix on real speakers. Code-side test screens ship instead (#710, #711).

## Section C (upgrades)

- #87 Afterburner dash — Decision. Needs a double-tap gesture binding per device; same class as #41.
- #91 Crate scanner edge arrows — Deferred cosmetic. Crates enter on-screen from the supply plane; off-screen crate arrows only matter for epic drops near edges.
- #93 Salvage shards — Duplicate. Greed already pays more per kill; shards would be the same payout with travel animation.
- #94 Wingman formations — See #69.
- #103 Cursed crates — Decision. Drawback design (which penalty, rarity) is a balance call.
- #106 Loadout presets — Large. Needs per-arrow preset storage and hangar swap UI.
- #107 Respec for score — Decision/UI. Hangar flow change; recorded so the idea survives.
- #108 Upgrade trading — Large. Co-op negotiation UI between pilots.
- #118 Spread Nova temporary pickup — Duplicate. Nova is a permanent upgrade; a timed twin adds a second nova system for little gain.
- #121 Cannon-biased crate size — Deferred cosmetic.
- #125 Hangar synergy hints — Deferred. Card blurbs are static strings; per-loadout hints need layout work in the hangar cards.
- #127 Hover ship preview in hangar — Deferred. The current-loadout sprite already updates after a pick; preview-before-pick needs card focus tracking.
- #129 Undo hangar pick — Deferred. Needs pick history inside the countdown window.
- #131 Hangar ready-check — Decision. Auto-launch is the current flow; ready-check is an alternative flow, not an addition.
- #141 Distinct high-rank silhouettes — Deferred cosmetic. Rank growth already changes the sprite by part.
- #143 Shared half-effect crates — Decision. Host setting plus balance call.
- #146 Per-mission upgrade caps — Decision. Clamping loadouts at launch would break save integrity; a design call first.
- #148 Respawn-time upgrade — Decision. No free upgrade slot; needs a kind or a passive owner chosen first.
- #149 Reserve-choice hangar card — Large. Hangar flow redesign (a campaign-level card beside per-pilot cards).

## Section D (enemies)

- #151 Kamikaze Dart, #152 Mine-layer carrier, #153 Turret platform, #156 Weaver, #157 Sniper jet, #159 Decoy, #160 Tanker, #161 Minelayer bomber, #163 Swarm Mother, #164 Orbit Guard, #165 Dive Bomber — Large. Each is a new enemy kind (spec, sprite, AI, waves, tests, balance). Recorded as a content backlog; variants on existing kinds shipped instead (#154, #155, #158, #162, #166).
- #168 Rotating formations — Large. Formation slots are absolute anchors; rotation needs a group transform in updateEnemy.
- #171 Jet dive-path avoidance — Large. Dive paths are fixed beziers chosen at dive start; deconfliction needs path retiming.
- #180 Orbiting drones — Large. Needs a new movement mode between path and homing.
- #183 Flare-by-looping — Decision. Missile lock uses pure pursuit; a shed-lock rule is a design choice.
- #184 Spawn warning arrows, #185 Off-screen heavy indicators — Deferred cosmetic. Enemies enter from edges on fixed paths; arrows would decorate brief moments.
- #189 Hit-flash by damage source — Deferred cosmetic. Hit events do not carry the bullet kind.
- #192 Score popups on large kills — Deferred cosmetic. Kill feed (#190) covers the same information.
- #197 Ace mini-bosses — Large. Named variants with unique patterns; elites (#166) are the shipped compromise.
- #200 Airliner crossings — Large cosmetic. New sprite and event with a no-fire rule that the collision system would need to honour.
- #201 Wildlife — Deferred cosmetic. Pure ambience; revisit in a visual pass.
- #203 Canyon rockfall — Large. Needs a hazard spawner tied to cliff art.
- #204 Searchlight exposure — Blocked. Searchlights are background decoration with no world-space beam state to test against.
- #207 Training target-drone — Blocked by #73 (firing range screen).
- #215 Respawn spawn-fairness — Deferred minor. Rush spawns already clamp near the closest ship; guaranteeing a fair cell needs spawn-cell reservation rules.
- #217 Off-screen update LOD — Deferred perf micro. Enemy counts are small; the separations pass costs more than it saves.
- #218 Theme-tinted enemies — Deferred cosmetic. Sprites are cached per kind; per-theme palettes multiply the cache.

## Section E (bosses)

- #221 Sixth boss — Large. New boss kind + mission; NG+ remixes (#222/#290) are the cheaper sequel hook.
- #223 Zeppelin deflating segments — Large cosmetic. Needs per-segment sprite states.
- #224 Zeppelin repair drones at 50% — Deferred. Scout launches already scale (#258); a mid-fight repair beat needs boss-phase scripting.
- #227 Carrier laser interrupt — Blocked by design. Carrier lasers originate from the core, not a destructible gun part.
- #238 Skip boss warning — Deferred. Warning time is a breather by design; shortening it for formed-up squads is a pacing call.
- #239 Entrance variants — Deferred. Entering state drives armour and spawn timing; side/below entrances need per-kind entering paths.
- #245 Boss-kill flyby cinematic — Large cosmetic. Outro already slows time (#3).
- #251 Extra boss part at 4 pilots — Decision. Adding parts changes bossHealth denominators and the armour rule; needs a balance pass.
- #255 Laser charge pitch by direction — Deferred minor. The charge sound exists; pitch-by-sweep needs the sweep on the event.
- #256 Laser safe-zone shadow — Deferred cosmetic. Wedge rendering over the live beam.
- #262 Boss music second layer — Deferred. Music gain staging per boss fraction needs an intensity channel in Audio.music.
- #263 Boss-specific screen effects — Large cosmetic.
- #264 Boss-death confetti — Deferred cosmetic. Outro explosions already fill the beat.
- #274 Pacifist phase bonus — Blocked by design. Auto-fire means not firing is not a stance the game offers (see #41).
- #276 Alternate boss colours by difficulty — Deferred cosmetic.
- #283 Pilot callsign audio responses — Large. Needs a callout text/audio system.

## Section F (missions)

- #291–#295 New missions 6–10 — Large. Each needs a theme, wave script and boss reuse pass; recorded as the content backlog behind the custom-mission loader (#350).
- #297 Choice beacons — Large. Branching routes need a between-wave choice UI and divergent wave trees.
- #298 Early-clear bonus wave — Deferred. Pacing redesign; waves already compress when the sky empties.
- #303 Siege turrets — Blocked by #153 (turret kind).
- #313 Pacifist window — Blocked by design (#41 auto-fire).
- #315 Weekly seeded mission — Batch 6 (modes).
- #316 Endless patrol — Batch 6 (modes).
- #318 Mission select — Batch 6 (title flow).
- #321 Branching campaign map — Batch 6 (progression screens).
- #323 Day/night mission variants — Deferred cosmetic. Theme palettes exist; a lighting variant pass is art work.
- #326 Ground targets — Large. Needs ground-target entities and their own hit rules.
- #328 Parachute rescue — Large. New entity + rescue rules.
- #333 Intermission repair choice — Large. Pause-and-choose UI between waves.
- #334 Risk corridor — Large. A scored detour system (spawn routing by choice).
- #337 Campaign map screen — Batch 6.
- #339 Enemy preview icons — Batch 6 (codex).
- #341 Daily patrol, #342 Endless scaling, #343 Boss replay, #344 Speedrun, #345 Ironman — Batch 6 (modes).
- #346 Lobby mission voting — Large. Co-op negotiation UI.
- #351 Reversed scroll sections — Large. Scroll direction is baked into the background scrollers.
- #353 Unified theme hazards — Partial by construction: wind (#202) and meteors (#205) shipped; rockfall (#203) and searchlights (#204) failed above.
- #354 Supply shortage NG+ — Batch 6.
- #356 Map par times — Batch 6 (par data shipped).
- #357 Practice from mission select — Batch 6 (modes).

## Section G (co-op and pieces)

- #361 Piece orientation calibration — Hardware. Needs Board test time with physical arrows.
- #362 Board calibration screen — Hardware. The browser input test screen is #490 (batch 5).
- #374 Per-slot ship-ring shapes — Deferred cosmetic. Slot shapes would help deuteranopia pilots; needs a shape pass in shipRing.
- #375 Pilot name entry on Board — Large UI. Dwell keyboard is a new widget system.
- #376 Custom pilot colours — Large. Ship sprite caching is keyed by slot with fixed palettes.
- #381 Reserve-spend animation — Deferred cosmetic. HUD reserve count is stateless; a pop needs renderer-side tracking.
- #382 Bomb-to-reserve donation — Decision. Needs a gesture and an economy call.
- #386 Crate ping for allies — Decision. Double-tap gesture binding.
- #387 Ally edge indicators — Not applicable. Warp-ins always land on-screen.
- #396 Spectator mode — Large. Camera/input role split.
- #398 Two-finger touch bomb — Partial. Touch bomb button exists; a second gesture binding is a controls decision (batch 5).
- #400 Full-lobby fanfare — Deferred minor. Join sounds already mark arrivals.
- #402 Input latency debug — Deferred. Needs per-seat frame timestamps exposed in the debug line.
- #408 Pause-resume connection check — Hardware-adjacent. Returning flow exists; a checklist needs Board session state.
- #410 Multiple save slots — Large. Storage schema redesign.
- #414 Arrow-swap gesture — Large. Hold-two-arrows negotiation UI.
- #415 Self-rescue tap — Decision. Gesture binding.
- #417 Auto-tune opt-out UI — Done in batch 4 (Adapt toggle in settings).
- #418 Async ghost arrows — Large. Needs ghost recording/serialization.
- #419 Pass-and-play — Large. Turn-taking flow design.
- #420 Tournament mode — Batch 6 (modes).

## Section H (solo, bots, difficulty)

- #424 Custom difficulty sliders — Large. Needs a settings rework plus per-value persistence and balance guardrails.
- #435 Skill rating — Decision. Per-pilot telemetry with privacy implications; not shipped silently.
- #436 Recommended pilot counts — Batch 6 (campaign map).
- #438 Practice mode per mission — Batch 6 (modes).
- #439 Challenge seeds on title — Batch 6 (modes/title flow).
- #448 Mixed-difficulty display, #449 Per-pilot difficulty — Large/decision. Difficulty is a squad-wide world property; per-pilot values need a world rules redesign.
- #451 Balance telemetry export — Decision. Privacy-sensitive; skipped deliberately.
- #455 NG+, #456 Daily fixed pilot — Batch 6 (modes).
- #457 Assist auto-dodge — Done in batch 4 as part of the assist toggle (nudge implemented in stepShip).
- #460 Practice invulnerability toggle — Batch 6 (modes).
- #464 Mid-mission autosave/resume — Large. World serialization in full.
- #465 Deterministic replay — Large. Input recording + playback system.
- #466 Input log export — Decision. Same privacy/size concerns as #451.
- #467 Balance notes in codex — Batch 6 (codex).

## Section I (controls and input)

- #471 Full key rebinding — Partial. WASD bomb key cycles; movement/aim keys and the arrows scheme are fixed.
- #472 Gamepad button rebinding — Deferred. Pad buttons are hardcoded in manager pollPads.
- #473 Stick curves — Deferred minor. Deadzone (#474) shipped; curve shaping did not.
- #475 Left-handed mouse — Batch 6 (R902).
- #479 Touch aim gesture — Deferred. Second-finger aim needs a touch-role split in pointer handling.
- #480 Touch bomb size/position options — Batch 6 (R906 big-touch toggle covers size only).
- #481 Virtual stick — Large. Alternative touch scheme alongside drag.
- #482 Aim-key rebinding — Deferred with #471.
- #483 Bomb double-tap — Deferred. Twist gesture (batch 4, unnumbered extra) covers the same need for pieces.
- #484 Pause rebinding — Deferred minor. Esc/P and pad Start are fixed.
- #486/#487 Pad index display — Deferred cosmetic. Lobby pads label sources as text.
- #489 Keyboard ghosting warning — Deferred minor.
- #492/#493 Piece calibration storage/reset — Hardware-adjacent. Needs Board sessions to validate (see #361).
- #494 Mouse leave-window park — Deferred minor. Blur releases keys; the mouse ship holds its last cursor spot.
- #495 Pointer lock — Deferred. Fullscreen flow works without it.
- #497 One-switch scanning — Batch 6 (R903, deferred there too).
- #499/#500/#501 Latency prediction, 120 Hz interpolation, reduced-latency mode — Deferred. Fixed-step sim is the current contract.
- #503 Resize/ultrawide test — Partial. Resize handler exists; portrait letterbox art not done.
- #505 Safe-area insets — Deferred. Panels use fixed canvas margins.
- #506 Multi-touch limit toast — Partial. Extra fingers are ignored by seat-pointer rules; no toast.
- #511 Widget haptic tap — Deferred minor. Rumble fires on game events, not menu widgets.
- #512 Dwell-time setting — Batch 6 (R905).
- #513 Dwell cancel drain — Partial. Ring progress is shown while dwelling.
- #515 Hold-to-confirm destructive — Deferred. New Campaign is a plain button today.
- #516 Undo-new-campaign backup — Batch 6 (N764).
- #517 Input profiles — Large. Bindings storage per slot/glyph.
- #518 Export/import bindings JSON — Batch 6 (N727 covers the save file).
- #519 Controller icons in HUD — Deferred cosmetic. Lobby shows sources; panels do not.
- #520 H controls overlay — Batch 6 (Q873).

## Section J (HUD, menus, lobby, hangar)

- #521 Minimal HUD mode — Deferred. Panels already fade when covered; a dedicated mode is a settings addition.
- #522 HUD scale — Batch 6 (R897, partial there).
- #523 HUD opacity setting — Deferred minor. Covered-fade is fixed at 0.24.
- #527 Reserve ship-icon pips — Partial (pop animation shipped; pips not).
- #528 Bomb-restock flash — Deferred cosmetic.
- #530 Mission elapsed timer — Deferred minor. Next-wave and boss clocks exist.
- #532 Panel hit flash — Deferred cosmetic.
- #535 Invulnerability ring — Deferred cosmetic. Warp-blink communicates it today.
- #538 Lobby auto-launch — Decision. Manual Launch is the flow.
- #539 Lobby tips card — Partial (static hint at 3+ pilots; no cycling card).
- #540 Title high-score table — Batch 6 (N759/O780 boards land; table display there).
- #541 Title attract silhouettes — Deferred cosmetic.
- #543 Separate mix sliders — Batch 6 (M676).
- #545 Colour-blind selector — Batch 6 (R891).
- #546 Hangar comparison — Large UI.
- #547 Hangar 60 s timer — Deferred. All-picked countdown exists; a hard timer does not.
- #548 Hangar order randomisation — Decision.
- #549 Auto-pick recommended — Deferred minor.
- #550 Hangar pick history — Deferred cosmetic.
- #553 Pause loadout screen — Batch 6 (Q874 codex from pause; full loadout sheet deferred).
- #554 Pause controls recap — Batch 6 (Q873 overlay).
- #556 Board quit confirmation — Hardware-adjacent.
- #557 Save indicator — Batch 6 (N728 timestamp lands; icon deferred).
- #560 Credits screen — Batch 6 (small screen lands there).
- #561 Strings externalisation — Large refactor. Enables #927.
- #562 String polish pass — Deferred editorial.
- #566 Transition wipes — Deferred cosmetic.
- #567 Animated logo — Partial (title ships bob; letters static).
- #568 Hover tick tied to effects bus — Partial (UI ticks exist; bus split is #543).
- #569 Reduced-motion menus — Batch 6 (R896).
- #570 Welcome screen — Batch 6 (Q885/Q886 setup pages).

## Section K (visuals)

- #571–#630 Sprite/background detail items — Deferred as a cosmetic backlog (rivets, liveries, parallax layer, foam, boats, landmarks, day arc, letterbox, silhouettes). Two shipped early: #603 crate glyphs, #604 magnet lines. #618 cracked canopy already existed. None block play; recorded so the art pass has a scoped list.

## Section L (effects, camera, readability)

- #631 Camera look-ahead — Deferred. Fixed frame is the current contract (also #896).
- #632/#634 Boss camera ease/zoom — Deferred cosmetic.
- #633 Trauma shake — Deferred. Linear shake + hit-stop read well today.
- #635 Hostile shrink at density — Deferred. Cap (#195) already bounds density.
- #636 Shape-coding completion — Partial (player shots elongated, hostiles round/pink already).
- #638 Laser edge arrows — Deferred cosmetic.
- #640/#641 Pickup shape coding — Deferred. Tints + crate labels carry identification today.
- #643 Death-cause wreck icon — Deferred. Causes reach the debrief (batch 4) without the in-world icon.
- #644/#645 Particle budget/pooling — Batch 6 (S938 adaptive budget lands; pooling deferred).
- #646 Explosion ground light — Deferred cosmetic (no ground plane).
- #647 Wind-drift smoke — Deferred cosmetic.
- #648 Coast rain — Done in batch 4 as weather (#324 in F numbering); listed here as covered.
- #649 Flash limiter — Partial (Calm FX dims; no luminance cap).
- #651 Combo pitch tick — Batch 6 (M695).
- #652 Magnet ping — Deferred minor.
- #653–#655 Aim brackets/target bars — Deferred. Assist snap (batch 5 extra) has no visual.
- #656 Formation canopy blink — Covered by batch 3 dive blink (#210 in D numbering).
- #657 Supply doppler — Batch 6 (M678 adjacent).
- #658 Low-reserve klaxon — Deferred minor.
- #659 Mission-clear stamp — Deferred cosmetic.
- #661 Contrast test — Batch 6 (S969 gate).
- #662/#663 Text scaling/floor — Batch 6 (R897).
- #664 Icon+text pairing — Partial (most alerts already pair shape/text).
- #665 Readability preview — Deferred.
- #666 Demo name tags — Deferred cosmetic.
- #667 Slow replay — Deferred with #465.
- #668/#669 Hitbox/graze view — Batch 6 (practice range S/P832).
- #671 is M-section (human listening), not L.

## Section M (audio)

- #672 Board speaker mix — Hardware. Needs Board listening time.
- #673 Voice-limit audit — Deferred to the #671 listening pass.
- #674 Loudness meter — Deferred debug cosmetic.
- #675 Night-mode compressor — Deferred.
- #676 Three-bus mix — Batch 6 (partial: mono/balance land; full bus split deferred).
- #677 Per-ship engine pitch — Deferred minor.
- #678 Crate pan — Covered-ish (crateDrop plays panned by x).
- #679 Per-kind pickup sounds — Deferred minor. Repair/upgrade/epic voices exist.
- #680 Shield-full chime — Deferred minor.
- #681 Low-hull alarm — Deferred minor. Visual vignette + heartbeat are J533-class.
- #684/#685 Boss stingers — Deferred to #671 pass.
- #686/#687 Clear/fail jingles — Partial (fanfare/sting sounds exist; per-theme variants not).
- #688/#689 Hangar/lobby ambience — Deferred cosmetic.
- #690 Formant blips — Deferred with callouts (#283).
- #691 Intensity layers — Deferred. Music gain staging exists per screen.
- #692 Boss second layer — Deferred (see #262 in E).
- #693 Supply duck — Deferred minor.
- #694 Bomb scaling sound — Partial (smartBomb thump exists; kill-count scaling not).
- #695 Combo pitch ladder — Batch 6 (small synth change; may land).
- #696 Graze whoosh — Covered-ish (graze tick exists).
- #697 Boss klaxon — Deferred minor.
- #698 Countdown beeps — Deferred minor (visual countdowns shipped).
- #699 UI sound set — Partial (tick/join/confirm exist).
- #700 Dwell ticking — Deferred minor.
- #701–#703 Music variants — Deferred composition work.
- #704 Focus fade — Deferred minor.
- #705 Latency calibration — Deferred.
- #706 EQ presets — Deferred with #676.
- #707 Mono — Batch 6 (R901 partial).
- #708 Balance — Batch 6 (R901 partial).
- #709 Pause music toggle — Deferred minor (Settings toggle exists).
- #710/#711 Sound/tune test screens — Batch 6 (codex-adjacent screens; may land as codex audio page).
- #712 Loop-join gate — Covered by tests/sound.test.ts (release checklist in S970).
- #713 Distance low-pass — Deferred minor.
- #714 Own-gun duck — Deferred minor.
- #715 Priority queue — Deferred. Voice limits already prioritise by recency in practice.
- #716 Crate-type tones — Deferred with #679.
- #719 Grade sting — Deferred with #686.
- #720 Credits music — Deferred with credits screen (J560).

## Section N-P (batch 6)

- #721 Map-as-hub replacing hangar — Partial. The map screen exists (replay + boss practice + grades), but the flow still goes mission → hangar → next. Making the map the hub is a flow redesign, deferred deliberately (hangar picks bank immediately, so nothing is lost).
- #723 Hall of fame / arrow retirement — Decision. There is no retirement concept in the campaign model; inventing one (what retires an arrow?) is a product call.
- #727/#766 Save export/import file — Large. The canvas app has no DOM file UI; needs platform file pickers on web (+ Board equivalent unclear). Serialize/parse halves are tested and ready.
- #729/#730 Multiple campaigns + delete — Large. The game stores one campaign plus one previous-campaign backup. A campaign library (list, rename via dwell keyboard, hold-to-delete) is a storage-model change, not a screen.
- #734 Per-glyph settings store — Decision. Calibration/colour/name keyed by glyph (not slot) needs a store migration and a conflict rule when two arrows share a slot history.
- #741 Prestige — Decision. No prestige currency or sink exists; designing one is balance work beyond a sweep.
- #742 Seasonal reset to hall of fame — Blocked by #723 (no hall) and #729 (no campaign library to archive between).
- #743 Cloud save via batesai.org — Decision + Large. Needs a backend and an account story; the privacy rule (no personal data) makes opt-in design mandatory first.
- #744/#857 QR save/challenge transfer — Large. A QR encoder must be written in code (no third-party assets rule); festival-sized work for a rare path.
- #751 Rank insignia on ship tails — Deferred cosmetic. Ship sprites are cached per loadout; rank variants multiply the cache for a detail players cannot read at speed.
- #752 Pilot-level unlockables (liveries/contrails/callsigns) — Large. Needs an unlock store plus sprite/fx variants per unlock.
- #754 Ship-name hull painting — Deferred cosmetic. Tiny canvas text on a 60px sprite is illegible at play distance; hangar callsigns shipped instead (#753 partial).
- #755 Campaign branching map state — Decision. Missions are linear (+ secret sky); branch design first, persistence second.
- #760/#807/#808/#840 Ghost data + replay theatre — Large. No input recording/replay system exists; ghosts are a subsystem (record, cap, deterministic playback, delta UI), recorded so it is not silently dropped.
- #763 Atomic Board save swap — Blocked by SDK. platform-board save updates in place; the SDK exposes no temp-file/rename swap. Checksum + backup (#726/#762) mitigate power loss instead.
- #769 Family-sharing campaign branches — Blocked by #729/#755 design decisions.
- #770/#803 Stats-card/share image — Deferred. Needs a share surface (download/social) the one-file build intentionally lacks.
- #774 Accuracy per weapon kind — Partial behind it. Only aggregate shots/hits are tallied; per-kind ledgers are a world.ts change with no screen home yet.
- #784/#804/#805 Online leaderboards + anti-cheat + verified badges — Decision + Large. No server/accounts per privacy rule; deterministic sim makes replay-verification possible later (seed + input hash), noted for that design.
- #785 Friend-code boards — Blocked by #727 export/import being built first.
- #795 Glass Ace — Decision. "1 hull challenge" needs a definition (a modifier run? a ship at hull 1?) before it can be an achievement.
- #819 Bombers Only, #820 Formation Trial, #821 Minefield Trial — Deferred. Pacifist (#818) shipped the restriction pattern; these wave-filtered variants share one themed-launch helper worth building once, with playtest.
- #823 Weekly Boss — Deferred. Daily Patrol exists; a weekly boss rotation needs its own board/medal design.
- #826/#827/#828/#829 Versus, crate-steal, Last Arrow Standing, King of the Sky — Large. Each needs new win conditions and scoring in the world; versus also needs the ghost/split work from #760.
- #830 Rescue Run standalone — Partial behind it. Escort objectives exist inside missions (#309); the standalone wrapper mode is not built.
- #831 Bombing Run — Large. Ground-target-only scoring set does not exist as a mode.
- #836 Marathon boss every 5 waves — Large. Endless termination is boss-death; looping bosses need endless-flow surgery in app/world.
- #837 Sprint campaign (70% waves) — Deferred. Wave-count scaling for campaign missions is a launch option worth doing with the #819-821 helper.
- #842 Tournament bracket — Large. Bracket state across modes/sessions.
- #843/#844 Versus handicaps/mirror — Blocked by #826.
- #846 Permadeath hardcore arrow — Decision. Separate hardcore save + wipe rules are a product call (and grind).

## Section Q-R (batch 6)

- #866 Tutorial laser-survive step — Partial behind it. Flight School ends at the boss-intro step; a scripted laser telegraph needs a safe boss-part prop in the tutorial world.
- #867 Tutorial hangar-pick step — Partial behind it. The tutorial exits to title at the boss warning; teaching the pick needs the hangar flow inside the tutorial.
- #871 First-missed-crate tip — Deferred minor. Needs a missed-crate detector (crate expires unclaimed near a new player).
- #881 Reactive practice tips — Deferred. Training Range is a sandbox; coaching lines need target-laser context tracking.
- #885/#886 Dedicated setup-guide screens — Partial behind it. Codex HELP text + lobby hints ship the words; animated guide screens not built.
- #904 Precision-mode hold-vs-toggle — Blocked by #41/#42 (precision mode itself undecided).
- #908/#909 Seat rotation / upside-down seat — Large. HUD mirroring (#907) shipped; true 180-degree seating needs per-seat view transforms that fight the fixed toGame mapping (see #38 failure).
- #913 Screen-reader HTML menu mirror — Large. A parallel DOM UI for the web build; canvas-first design makes this a second front-end.
- #921 First-launch volume check tone — Deferred minor. Default volume is a modest 0.5; a calibration tone needs an audio-unlock gesture slot.
- #926 Explain-this-screen narration — Deferred. Dwell-narration needs caption text per screen; captions for gameplay cues shipped (#899).
- #927 Spanish string pack — Blocked by #561 (strings are not externalised; screen text is inline in render code).

## Section S-T (batch 6)

- #931 Board-hardware 60 fps verification — Hardware. Needs the console; perf-gate covers sim cost (0.17 ms/step at M5 boss ×4) and the FPS counter exists for the hardware pass.
- #932 Draw-call debug overlay — Deferred minor. Renderer does not count draw calls; FPS + lifts counters exist.
- #933 Dirty-rectangle HUD — Deferred. Full-canvas redraw is the current architecture; HUD caching is a renderer project with regression risk (see §K batch 5 notes).
- #934 GPU-composited layer split — Rule-adjacent. Canvas 2D single-surface is the renderer contract (Board + web); splitting canvases desyncs the fixed input mapping (#38 class).
- #935 Bullet pooling — Partial behind it. Particles pool (fx); bullet arrays are rebuilt/filtered per step. Sim headroom (perf-gate) makes this non-urgent.
- #942 Title-track pre-render at load — Partial behind it. Music renders lazily on first need by design; pre-rendering trades startup jank risk for load time.
- #943 Audio underrun guard — Deferred. No ctx.state watchdog in synth.ts; voices are short synthesized bursts, so underruns self-heal next note.
- #947 Two-hour memory soak as a test — Partial behind it. Caches are bounded by catalog (sprites keyed by kind/rank/skin, fx pooled with budgetScale); a literal 432k-step CI test was judged too slow for its signal. Perf gate + counts bound the risk.
- #950 WKWebView macOS app — Large. No macOS app target exists in this repo; the web build plays in any browser meanwhile.
- #952/#953 PWA/service worker — Decision. Conflicts with the one-file release rule (RELEASING.md); revisit only if offline installs become a goal.
- #954 iOS Safari touch pass — Hardware/Human. No device lab here; touch code paths are shared with the Board/browser tests.
- #955 Firefox pass — Human. No Firefox in this environment or CI image; Chrome tour covers the canvas/WebAudio paths in CI-adjacent runs locally.
- #956 Gamepad browser matrix — Hardware. Needs physical pads of each family.
- #962 Crash-log export UI — Partial behind it. Local counters (lifts, FPS) exist; crash capture is the main.ts notice. An export button is a small DOM-platform add later.
- #964 Silent play without Web Audio — Partial behind it. No-AudioContext currently lands on the friendly card (#963) instead of degraded silent play; captions exist if built.
- #971/#972 Exhaustive per-kind/per-attack unit tests — Partial behind it. Enumeration smoke spawns every boss; kind tests cover fire/movement/score for the kinds with unique behaviour (8 kinds driven directly, the rest via waves). A mechanical per-kind matrix test is the remaining polish.
- #979 Renderer smoke as an automated test — Partial behind it. screenshot-tour.mjs produces the shots (verified locally incl. boss entries); pixel-diff goldens in CI need a Chrome action and golden management (#966).
- #981 Lint/format config — Decision. No linter dependency exists; adding ESLint/Prettier is a tooling decision (network install + mass-style risk). tsc strict is the current gate.
- #995 GitHub release publication — Human. Process + checksums ready (release-check prints sha256); creating the release/publishing is the user's call per standing rules.
- #998 Website changelog — Rule/scope. batesai.org lives in the website repo; release delta notes now live in RELEASING.md here and copy over at publish time.
