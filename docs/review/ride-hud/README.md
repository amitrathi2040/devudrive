# #95 · A quieter ride panel and mini-map

Run `node tools/ride-hud.cjs` with Chrome and `playwright-core`. Append `--capture 981ae8771430e12961b5e8ec181b9de132976b66` to regenerate the views.

- `before-desktop.jpg`, `before-phone.jpg`: the old top-left panel, with camera, walk, vehicle, horn, drag and street-compare controls, plus multi-line landmark text.
- `after-desktop.jpg`, `after-phone.jpg`: only the street, **Map** and **⋯**. A tip such as "Press V to switch vehicle" appears 14 s into a ride and then every 75 s, with touch wording on phones. **Hide tips**, or Profile › "Show tips about controls", turns tips off.
- `after-*-more.jpg`: everything else is still one tap away behind **⋯**.

The small mini-map no longer labels every road and place, and drops its third caption line. On touch screens, the dashboard slides clear of the pedals; at 1024×768 it used to cover Brake. The test checks that **⋯**, Brake, Drive and Cruise can be reached at 412×915, 360×780, 915×412 and 1024×768.
