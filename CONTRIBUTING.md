# Reviewing Devu Drive changes

Start with [the Kachiguda roadmap](https://github.com/amitrathi2040/devudrive/issues/2). The first review covers the 500 metres from Kacheguda Railway Station. A successful browser test does not establish visual accuracy.

1. Search existing issues before opening one. Record the user-visible problem, evidence, and testable acceptance criteria. Link the work to the roadmap. Use public landmarks rather than personal addresses, photos, or ride histories.
2. Apply one priority (`priority: now` or `priority: next`) and at least one area: `geography`, `architecture`, `vehicles`, `characters`, `simulation`, `learning`, `audio`, `engineering`, or `validation`. Use `bug` for regressions and `release hold` for work awaiting owner approval.
3. Branch from the current base using `<area>/<issue>-<short-name>`. Keep changes focused. Open a draft PR with matching labels and `Refs #number` links. For stacked work, name the dependency and target its branch until it merges.
4. Record checks, failures, source rights and known gaps. For visual work, compare matching views and state what was inferred. Post decisions and follow-ups on the issue. Only use a closing reference when all criteria are satisfied.
5. Mark the PR ready after checking its scope and testing. Merge verified work unless an explicit release hold applies. Monitor the main workflow and verify the public site. Track geographic gaps across the neighborhood in #22 and visual recognition independently in #13.
