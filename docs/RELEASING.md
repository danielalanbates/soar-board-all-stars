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
