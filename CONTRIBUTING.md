# Reviewing Devu Drive changes

## Required images for every PR

For Devu Drive bug reports from Slack, keep the issue-first workflow and place repository-named task channels in the existing **Project Devu Drive** sidebar section whenever the host supports that action. Do not require the reporter to repeat the project placement request. If the host cannot edit the sidebar, report that limitation explicitly rather than claiming the channel was moved.

Before merge **or closure**, add real images directly to the description. Include before and after screenshots for UI changes and a phone screenshot for responsive work. For data, tests, or docs, show a map, diagram, rendered document, or actual check output. Caption each image and state any limitations. Do not use placeholders or only a comment.

Attach through GitHub’s description editor, or commit public, sanitized images under `docs/review/<topic>/` and use `![Descriptive caption](https://raw.githubusercontent.com/amitrathi2040/devudrive/FULL_COMMIT_SHA/docs/review/topic/file.jpg)`. Verify the preview and links. The Actions check validates Markdown image references on open, edit, and update. It cannot stop someone manually closing a PR, so the author must check before closing, too.

Start with [the Kachiguda roadmap](https://github.com/amitrathi2040/devudrive/issues/2). The first review covers the 500 metres from Kacheguda Railway Station. A successful browser test does not establish visual accuracy.

1. Search existing issues before opening one. Record the user-visible problem, evidence, and testable acceptance criteria. Link the work to the roadmap. Use public landmarks rather than personal addresses, photos, or ride histories.
2. Apply one priority (`priority: now` or `priority: next`) and at least one area: `geography`, `architecture`, `vehicles`, `characters`, `simulation`, `learning`, `audio`, `engineering`, or `validation`. Use `bug` for regressions and `release hold` for work awaiting owner approval.
3. Branch from the current base using `<area>/<issue>-<short-name>`. Keep changes focused. Open a draft PR with matching labels and `Refs #number` links. For stacked work, name the dependency and target its branch until it merges.
4. Record checks, failures, source rights and known gaps. For visual work, compare matching views and state what was inferred. Post decisions and follow-ups on the issue. Only use a closing reference when all criteria are satisfied.
5. Wait for the required checks. These must pass before merging, and the `main` ruleset (default-1) enforces them once the owner has applied [#304](https://github.com/amitrathi2040/devudrive/issues/304):
   - `check` — page and data checks in the [site workflow](.github/workflows/site.yml).
   - `python-tests` — the offline Python regression suite in the same workflow (`python -m unittest discover -s tools -p '*test*.py'` on Python 3.11).
   - `images` — the embedded-evidence check in the [PR visual evidence workflow](.github/workflows/evidence.yml).

   Fix failures rather than bypassing them. CodeQL must also report no high or error alerts. No human approval is required, so experimental work can still merge once checks pass. Renaming any of these jobs breaks the ruleset, so update the ruleset in the same change.
6. Mark the PR ready after checking its scope and testing. For browser checks, use the stable link in the PR's **Preview** comment ([PR previews](README.md#pr-previews)). Merge verified work unless an explicit release hold applies. Monitor the main workflow and verify the public site. Track geographic gaps across the neighborhood in #22 and visual recognition independently in #13.
