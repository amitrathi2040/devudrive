# #108 · Phone playability

Run `node tools/phone-touch.cjs` with Chrome, Playwright WebKit and `playwright-core`. It serves the working copy and bundled map on an ephemeral loopback port and drives the game with real touch input (CDP `Input.dispatchTouchEvent`), not synthetic pointer calls.

## What it checks

- **Android Chrome (Pixel 7 profile):**
  - One finger holds Drive while a second finger drags the steering wheel. The car accelerates and steers, and lifting both fingers releases gas and steering.
  - A long press opens no menu on Drive, Brake, the wheel, Cruise or ⋯.
  - Keyboard letters such as "· F" and "· U" are hidden on touch.
  - The phone starts at 1.25× resolution with cheaper `PCFShadowMap` shadows. Ninety slow frames (median over 26 ms) step the resolution down, then sustained slowness turns shadows off. Fast frames never raise it back above the stepped level.
- **iPhone WebKit (iPhone 13 profile):** ride controls compute `-webkit-user-select: none`, so holding a pedal or dragging the wheel can't start a text selection, magnifier or callout that cancels the touch. Inputs remain selectable.
- **Desktop:** unchanged, at 1.6× resolution with soft shadows and the "Walk · F" hint.

`before-pixel7-controls.jpg` and `after-pixel7-controls.jpg` show the same Pixel 7 pose with ⋯ open. Before, the controls showed keyboard letters and the game rendered at the desktop 1.6×. After, the letters are gone and it renders at 1.25×. `phone-touch-output.png` is the regression output.

## Limits

Emulation can't reproduce iOS long-press selection or a real phone GPU. Headless Chrome on a Mac reports 60 fps regardless of load. #108 stays open until the owner confirms on a real iPhone and a real Android phone.
