# AC Pixel Studio project format

Project files use UTF-8 JSON and the recommended filename suffix `.acpixel.json`.

## Version 1

Top-level fields:

- `format`: always `ac-pixel-studio`
- `version`: currently `1`
- `createdAt`: ISO 8601 timestamp
- `template`: `dress-front`, `dress-back`, or `dress-sleeves` (`pro-shirt` is accepted as a legacy alias for `dress-front`)
- `grid`: `{ "width": 32, "height": 41 }` for front/back or `{ "width": 30, "height": 22 }` for sleeves
- `sourcePreview`: optional image data URL for the Review comparison
- `pixels`: row-major pixel records (`1312` for front/back or `660` for sleeves)

Each pixel contains `x`, `y`, `hex`, `r`, `g`, `b`, `HUE`, `VIVIDNESS`,
`BRIGHTNESS`, and `masked`.

The importer rejects unsupported versions, incomplete grids, invalid color
parameters, modified mask geometry, and projects containing more than 15
drawable colors. Imported files are treated as untrusted local input.
