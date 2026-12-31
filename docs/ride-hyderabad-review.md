# Ride Hyderabad: what helps riders learn Kachiguda?

For the [Kachiguda roadmap](https://github.com/amitrathi2040/devudrive/issues/2), test whether riders can find the controls, notice a landmark and remember the next turn. Keep Explore quiet and leave Test my memory free of prompts.

## Evidence and limits

The [initial source review](https://github.com/amitrathi2040/devudrive/issues/78#issuecomment-8251013735) recorded access failures. A [later browser session on 31 December 2026](https://github.com/amitrathi2040/devudrive/issues/78#issuecomment-8252065814) reached the [listing](https://playtabcade.com/game/ride-hyderabad) and [game](https://ride-hyderabad.pages.dev/). This note summarizes that session, not a new playthrough.

The reviewer used Chrome on macOS with keyboard and mouse at 1366 × 800 and emulated Pixel 7 touch. Input hints appeared while loading. A skippable lesson covered movement, braking, the bell and recovery. The reviewer opened the map, selected a destination, inspected guidance and pause settings, then tried the photo controls. Readiness took about 16 seconds on desktop and 30 seconds in emulation. Both used the same Mac GPU; neither measures physical phone performance.

## Decisions by mode

| Reference evidence | Devu Drive fit | Recommendation and cost |
| --- | --- | --- |
| Observed: input hints, guided first ride and compact touch menu | Explore and academy Free drive, keyboard and touch | Test discovery of the existing More menu and optional tips first. A short opt-in lesson is low effort but can interrupt play. |
| Observed: vehicle and camera selection. Walking unconfirmed | Explore already supports switching, parking, walking and recovery | Keep existing controls and bounded off-road movement. Check touch parity before adding another gesture scheme. |
| Observed: searchable map, directions and instant travel | Plan my own and Learn already support destinations and guidance | Keep position and heading visible. Do not let instant travel bypass practice or reveal answers in Test my memory. |
| Observed: places journal and photo controls. Jobs and hidden finds only documented | Explore or post-ride Learn review on either device | Investigate one public-landmark recall prompt. No speed reward or photo upload. Medium effort; a checklist may distract from the road. Leave timed activities in the academy. |
| Observed: audio, quality and weather settings. Weather rendering and crowd design goals unverified | All modes for captions and audio; Explore for atmosphere | Check independent mute and caption access. Defer weather and extra effects: rendering cost and lower contrast may hide street cues on phones. |

## Ranked checks before new features

1. **Touch access.** Recheck the [compact HUD](https://github.com/amitrathi2040/devudrive/pull/106) against [#92](https://github.com/amitrathi2040/devudrive/issues/92). At 360 × 780 and 412 × 915 aim for 44 × 44 CSS pixel targets and at most 35% persistent panel coverage. Check Brake at 1024 × 768. Repeat on a physical phone and record load time and sustained responsiveness.
2. **First ride.** Under [#9](https://github.com/amitrathi2040/devudrive/issues/9), test starting within 30 seconds on desktop and phone, finding recovery and switching vehicles. Any optional lesson must be skippable in two actions. Preserve [#76](https://github.com/amitrathi2040/devudrive/issues/76) boundaries.
3. **Recognition.** In [#13](https://github.com/amitrathi2040/devudrive/issues/13) and [#16](https://github.com/amitrathi2040/devudrive/issues/16), compare rides with and without a public-landmark review. Look for one more place recalled without lowering first-choice turn scores. Use no private addresses or identifying photos.
4. **Sound.** Under [#1](https://github.com/amitrathi2040/devudrive/issues/1), verify captions match speech, dialogue defaults to quiet and muting speech leaves other audio usable.

These checks fit existing issues. No implementation or new dependency is required for this comparison. The [upstream project](https://github.com/Saimanish123/ride-hyderabad) documents AGPL-3.0 code and ODbL data; third-party media have separate terms. No upstream assets, screenshots, code or map data are included. Review rights and attribution separately before any reuse.
