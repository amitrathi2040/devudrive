# Rehearse a release locally (#18)

Reviewed `7fb70dc6719abbdfa7dee178a7b26d48991a5708` (main after #114). Repeat on the proposed train head and record `git rev-parse HEAD`, browser versions, failures and any gaps on #18. Use a clean checkout and fresh browser contexts. Never include profiles, personal data, service tokens or generated packages in Git.

## Offline ride and CDN failures

From the repository root with Node 22 and Chrome installed, prepare disposable dependencies (network required once):

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" --ignore-scripts playwright-core@1.66.1 three@0.160.0 maplibre-gl@5.6.2
export NODE_PATH="$deps/node_modules" RELEASE_MODULES="$deps/node_modules" PLAYWRIGHT_BROWSERS_PATH="$deps/browsers"
"$NODE_PATH/.bin/playwright-core" install firefox webkit
```

These checks can then run disconnected:

```sh
node --check preview.cjs && node tools/check.cjs
node tools/release-check.cjs
```

The tool opens a temporary single HTML file outside the checkout, with the public Ward extract, Three.js and MapLibre JS/CSS embedded. A blank MapLibre style supplies the layer anchor without online tiles. Network access is blocked; the file is deleted on exit. This tests the default local Explore ride, **not** offline support for the hosted page, live basemap, search, routing, reports, photos, city picker or camera models. No library bundle is published. Retain upstream notices and review redistribution terms before shipping a download.

At 1024 × 768, Chrome 159.0.8154.113, Firefox 162.0.1 and Playwright WebKit 27.2 restored the toggled audio setting after a same-file reload, indexed the extract and moved over half a metre. Firefox and WebKit used Arrow Up. Chrome sent browser touch input and checked Drive and Brake press/release. File storage can vary by browser and path. Repeat on physical phones and tablets before claiming device coverage.

The Chrome outage cases serve the unmodified public files through Playwright interception, with external requests aborted and local Three.js supplied only for the MapLibre case. A nonzero exit means an assertion or launch failed. Review `GAP` lines even on success:

- If the movable display covers the brake center, the test drags it up by touch and prints a `GAP` line (#95). It did not trigger at the reviewed SHA.
- Blocking Three.js must show the “Can’t load the 3D engine” screen with a focused **Try again** button and an alert explaining the connection/script requirement, with no page errors. Blocking MapLibre must leave the internet/retry message.

## Hosting review and rollback

Devu Drive's deployed service worker is stamped with the release Git SHA. When verifying a PWA release, also check that `/sw.js` contains that SHA and revalidates (`Cache-Control: no-cache`), and `/manifest.webmanifest` responds with `application/manifest+json`. Use a fresh browser profile to check Chrome's installability, wait for the first service worker to control the page, then reload offline and start a local ride. Local automation for this scenario and the update prompt: `node tools/pwa.cjs`. Track actual Android and iOS home-screen launches and airplane-mode rides in #150.

Gameplay checks with their own HTTP server or Playwright interception can use `tools/game-fixture.cjs` to serve real files from `public/`, with explicit overrides for historical screens. It returns 404 for missing assets and deliberately does not serve the service worker. Use `tools/pwa.cjs` for browser cache and update behavior.

Read-only review at the SHA above: `public/` contains `index.html` and `kachiguda.json`. In `.github/workflows/site.yml`, production requires `check`, excludes PRs and requires `refs/heads/main`. Azure uploads `public` directly, skips app/API builds, references a repository secret and compares both live files to the release. `vercel.json` sets `framework` and `buildCommand` to null and `outputDirectory` to `public`. Recheck these paths and guards against the candidate. This does not verify remote project overrides, credentials or live service health.

### Confirm production matches main

A green check job is not a deployment. A push run can complete with conclusion `action_required` and zero jobs. In that case nothing was uploaded, even if it lists no pending deployments. After every main merge, confirm the run's `production` job succeeded, then compare the live files (read-only, no upload):

```sh
sha=$(git rev-parse origin/main)
for f in index.html kachiguda.json; do
  curl -fsSL "https://calm-meadow-00b30ae00.3.azurestaticapps.net/$f?rev=$sha" | cmp - <(git show "$sha:public/$f") && echo "$f matches $sha"
done
```

If a file differs or the run is `action_required`, report it on #91 for the owner or designated releaser. Do not approve, rerun or dispatch `site.yml` yourself.

### Rollback

1. On regression, notify the #91 train lead, pause further integrations by agreement and record the bad SHA, run and last verified good SHA. Keep the shared queue enabled.
2. From current main, prepare a rollback branch and reviewed PR reverting the offending change (`git revert -m 1 <merge-sha>` for a mainline merge, `git revert <sha>` for an ordinary commit). Check the diff against the good revision, especially both public files; preserve unrelated fixes. Repeat local checks and attach evidence.
3. The designated releaser coordinates the checked rollback through #91 and the normal main queue. Verify the production job, both byte comparisons and a fresh browser ride. Record the resulting SHA, run and outcome on #91 and the incident issue. For any separately connected Vercel project, have its owner confirm the corrected Git revision and both files there. No independent uploads or workflow dispatches.

### Release notes

The `release` job in `site.yml` runs only after `production` succeeds on main, including its deployed-file comparisons. It publishes a GitHub Release tagged `production-<full Git SHA>`, targeting that exact deployed revision rather than a moving branch. Its notes identify the revision and verification run, then use GitHub's generated PR notes since the latest published production release. The first release includes earlier project history rather than claiming those changes are all new.

Use descriptive, user-facing PR titles and label regressions `bug` and improvements `enhancement`; `.github/release.yml` groups them under Fixes and Improvements. Other PRs remain visible under Other changes. Generated notes describe merged PRs, not an independent gameplay or real-world accuracy audit. Add a manual note for changes committed without a PR, which GitHub's generated PR list may omit.

PR runs and failed deployments cannot reach publication. Weekly redeploys and retries of a published revision leave its notes unchanged. Only the release job receives `contents: write`; the deployment keeps read-only repository access. Run `node --test tools/publish-release.test.cjs` to check publication arguments, previous-release selection, retries and failure handling without credentials or network access.

If publication fails, the workflow fails visibly even though production may already be live. The designated releaser should inspect the `release` job and rerun **failed jobs** after fixing the reported error, without redeploying or dispatching a new build. Never publish notes for an unverified revision. Do not delete the production tags: they delimit the next release's change history.
