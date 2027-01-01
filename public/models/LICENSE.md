# Vehicle model credits

These artist-made models are not certified manufacturer replicas, and no
manufacturer endorsement is implied. `swift-gen4.glb` and `jupiter-grande.glb`
are used in gameplay (#275). `swift.glb` and `ola.glb` are the
preview candidates shown in `model-review.html`.

## `swift-gen4.glb` (gameplay, slot 0)

- Adapted from `swift.glb` below: "Swift 2024" by **@ShreyanshChaurasia_13**,
  [original model](https://sketchfab.com/3d-models/swift-2024-07cf082bab4d430a8a764a23590e35fa),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Identified as a fourth-generation (2024) Swift body from its rear door handles
  on the doors, its bonnet-mounted badge above a wide honeycomb grille, and its
  C-shaped tail lamps. The trim is unverified.
- Changes, by `tools/prepare-scan.py`:
  - Levelled, turned front to −z and scaled uniformly to the published 3.86 m length.
  - Split the four wheels into separate nodes about their axles.
  - Painted over the "SWIFT" novelty plates (in dark grey at the front, to match the bumper opening, and body red at
    the rear), the front and rear Suzuki badges, and a rear decal.
  - The original author, source and licence metadata are kept in
    `asset.extras`, with a description of the changes.

## `jupiter-grande.glb` (gameplay, slot 6)

- Original: photogrammetry scan "TVS Jupiter Grande Scooter" by **Shyam Barange**
  ([creator profile](https://sketchfab.com/shyam11)),
  [original model](https://sketchfab.com/3d-models/tvs-jupiter-grande-scooter-ec06d06938f24660bb244712ac82f1ad),
  published 24 October 2019, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Input: the Objaverse mirror,
  `https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-036/ec06d06938f24660bb244712ac82f1ad.glb`
  (SHA-256 `e41c7a197da3e863db38ed094d9aa6d48ee0b48073506688d9c1aca7127692fd`).
- Changes, by `tools/prepare-scan.py`:
  - Removed the scanned ground patch and detached fragments.
  - Levelled, turned front to −z and scaled uniformly to the published 1.834 m length.
  - Split the wheels into separate nodes.
  - Painted over the real front and rear registration plates and the front TVS badge.
  - The original metadata is kept, as for `swift-gen4.glb`.

## `swift.glb`

- Original creator title: **Swift 2024**. This is not a verified model-year or
  generation specification. Displayed as **Suzuki Swift (generation unverified)**;
  the rendered body has not been established as the fourth-generation Swift.
- Author: **@ShreyanshChaurasia_13**
  ([creator profile](https://sketchfab.com/shreyanshchaurasia13)).
- [Original model](https://sketchfab.com/3d-models/swift-2024-07cf082bab4d430a8a764a23590e35fa).
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Pinned input file](https://github.com/yaitskeshav/sparsh-flat-3d/blob/a71bf637f31286adcd94e88724eeeb2397ba6e64/assets/vehicles/swift.glb).
- Distributed unchanged, including embedded original author/source/licence metadata.
  The preview reorients, uniformly scales and positions it at runtime.

## `ola.glb`

- Original title: **OLA Electric Activa**. This is the creator's title, **not**
  a claim that the scooter is a Honda Activa. The description identifies an Ola
  electric scooter. Displayed as **Ola S1-family**; exact trim/generation remains
  unverified.
- Author: **nijjar creative**
  ([creator profile](https://sketchfab.com/nijjarcreative)).
- [Original model](https://sketchfab.com/3d-models/ola-electric-activa-e1f193f3097344df851db30d07332257).
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Pinned adapted input](https://github.com/forbesayush/odisha-simulator/blob/3e22c6b79ca65831c4d08b89d1ed201925601058/play/assets/collection/ola.glb)
  by forbesayush. That adaptation includes geometry reduction, material
  conversion, texture resizing and prepared wheel pivots.
- Devu Drive expands the meshopt-compressed buffer views with
  `tools/unpack-vehicle.cjs`. Geometry, materials and textures are retained, as
  are the original author/source/licence metadata. This avoids a runtime
  WebAssembly decoder in the preview. Runtime changes are orientation, uniform
  scaling and positioning only.

The page links these credits and each original work. CC BY 4.0 permits reuse and
adaptation with attribution and an indication of changes. The vehicle models
retain their own licences; the application's licence does not replace them.
