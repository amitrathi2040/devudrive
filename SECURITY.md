# Security policy

Devu Drive is a personal, open-source browser game. Please report security problems privately so they can be fixed before anyone else learns the details.

## Report privately

1. Go to [Security → Report a vulnerability](https://github.com/amitrathi2040/devudrive/security/advisories/new) and submit the private form. Only you and the maintainers can see the report.
2. If that page says private reporting is not enabled, [open an issue](https://github.com/amitrathi2040/devudrive/issues/new) titled **Security contact request** and write nothing else. Leave out the affected file, URL, behaviour or severity. The maintainer will open a private draft security advisory, add you to it and reply on the issue. Send the details there.

Never post vulnerability details, exploit code, tokens, keys or personal data in public issues, pull requests, discussions, commits or Slack.

## What to include

- The affected page, file or workflow, and the commit or release if you know it.
- Steps to reproduce and what an attacker could do.
- Your suggested fix, if you have one.

Describe any credential you find by where it appears and what kind it is, not by its value. If you have a working secret, do not use it further. Say in the report that you found it so it can be revoked.

## Scope

In scope:

- The code and data in this repository, including `public/` and `tools/`.
- The GitHub Actions workflows under `.github/workflows/` and how they handle secrets and permissions.
- The production site at <https://calm-meadow-00b30ae00.3.azurestaticapps.net/> as deployed from `main`.

Out of scope: services this project uses but does not run. These include OpenStreetMap, OpenFreeMap, OSRM, Photon, jsDelivr, Wikimedia Commons, MediaPipe, Dear Gormint, GitHub and Azure. Report problems with those services to their operators. Denial-of-service and volume testing, social engineering, and automated scan results with no demonstrated impact are also out of scope.

## Supported versions

Only the current production release built from `main` is supported. Fixes are shipped as a new production release, not backported.

## What to expect

This is a volunteer project with no bug bounty or guaranteed response time. The maintainer aims to acknowledge a report within 7 days. They will keep you updated in the private advisory and agree a disclosure date with you once a fix is live. Reporters are credited in the advisory unless they ask not to be.
