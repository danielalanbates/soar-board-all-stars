# Releasing

## Versions

Versions follow `MAJOR.MINOR.PATCH` in `package.json`. A tag `vX.Y.Z` on GitHub marks each release.

- A full release is tested on the platform it targets.
- A pre-release is published while a platform is still untested. The Board build stays a pre-release until it passes [BOARD_DEVICE.md](BOARD_DEVICE.md).

## Steps

1. Update `version` in `package.json`.
2. Run `npm run check`, `npm test` and `npm run build`. All must pass.
3. Confirm the web build has no SDK code: `grep -c BoardSDK dist/index.html` must print `0`.
4. Zip the web build: `dist/index.html` alone, named `soar-board-all-stars-web-X.Y.Z.zip`.
5. Commit, tag and push.
6. Create the GitHub release, attach the zip, and mark it as a pre-release if any platform is untested.
7. Update the copy on batesai.org (below).

## batesai.org

The website lives in the `danielalanbates/website` repository (Astro, Cloudflare Pages).

- Copy the web build to `public/soar/index.html` in a branch.
- Add the game to `sitemap.xml`.
- Open a pull request. Merging to `main` starts a Cloudflare build that publishes the site, so review the diff first.
- After the build finishes, check that https://batesai.org/soar/ loads and plays.


## Delta notes per release

Add one block per release so players and future maintainers can see what
changed without reading git history:

### 1.4.0

- Quick startup airplane characterization in the lobby: callsign, 4 airframe silhouettes, 6 wing liveries, and 6 flame/motto crests saved per arrow.
- Level 1 bond milestones, custom-named HUD & callouts, wingtip contrails, and dynamic pilot titles in the Hangar and Victory screens.
- Complete synthesized action/reaction sound effects for flak, nova pulses, flare intercepts, shield full charge, grazes, bomb warnings, revives, boss phases/kills, perfect waves, and customization.
- Pre-mission arrow upgrades preserved on retry after a mission failure; faint crate drift guides on incoming supplies; Codex upgrades grid split cleanly across two columns.
- Board push script pauses for first render before capturing screenshot.

### 1.3.0

- Colossus boss parts wear hull paint; the bay reads as hull, not gray.
- Jets rotate a full 360 degrees from arrow, keys, wheel and stick.
- Prop loop re-synthesized as air wash; Colossus boost cut.
- Boss tune rewritten faster with driving arp and bass.
- Missiles guaranteed first crate, laser second; laser fires twice as often.
- Board launch verified to install and launch; on-device play still to verify.

### Unreleased (next)

- Death now costs the whole upgrade build; a co-op revive keeps it.
- New ranked weapons: Flak Cannon (splash shells) and Tesla Arc (chaining lightning).
- Board arrows keep their colour seat by glyph through lifts and flickers; shadow contacts no longer spawn extra planes.
- Victory screen adds deaths, crates and boss-damage share per pilot.
- Pacifist Patrol mode, Watch Demo from Modes, ?challenge= seed links.
- Release gates: typecheck, tests, balance, size/contrast/perf checks, screenshot tour.
