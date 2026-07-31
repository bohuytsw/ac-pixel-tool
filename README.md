# AC Pixel Tool

A browser-based image converter and pixel editor for creating
Animal Crossing: New Horizons clothing pattern references.

AC Pixel Tool converts an image into Front, Back, and Sleeves pixel grids,
matches colors against the full in-game palette, and remaps all three parts
to one shared palette of up to 15 colors.

NOTE: This is an unofficial community project and is not affiliated with Nintendo
or the Animal Crossing brand.

![Preview](docs/screenshots/preview.png)

## Features

- Three-stage workflow: Preparation, Review, and Grid Workspace
- Shared primary crop for Front, Back, and Sleeves
- Independent secondary crop positioning for each clothing part
- Touch, mouse, and pointer-based crop selection
- Keyboard controls for precise crop-box positioning
- Native output dimensions:
  - Front: `32 × 41`
  - Back: `32 × 41`
  - Sleeves: `30 × 30`
- Template-specific drawable masks
- Full Animal Crossing game-palette matching
- Perceptual color comparison using Oklab
- One shared palette of up to 15 colors across all three parts
- Compact palette inspection with HEX and in-game color parameters
- Editable pixel grid with:
  - Paint
  - Eyedropper
  - Replace Color
  - Same-color highlighting
  - Contrast mode
  - Hover coordinates
  - Zoom controls
  - Undo/Redo for each clothing part
- Live pixel preview
- PNG, enlarged preview PNG, Pattern CSV, and project-file export

## Workflow

### 1. Preparation Page

Upload an image and select one primary crop area.

The primary crop is shared by Front, Back, and Sleeves. Each part then keeps
its own secondary crop box so the design can be positioned independently.

Prepare all three parts before generating the final design.

### 2. Review Page

Compare the cropped source image with the generated pixel result.

Use the Front, Back, and Sleeves tabs to inspect each part. The palette shown
on this page is shared across the complete design.

### 3. Grid Workspace Page

Edit each clothing part on a dedicated pixel grid.

The editor supports painting, color inspection, same-color highlighting,
contrast display, zooming, and independent Undo/Redo history.

## Color Pipeline

The conversion pipeline processes the design in the following order:

1. Resize each prepared part to its native grid dimensions.
2. Apply the corresponding clothing mask.
3. Match every drawable pixel against the complete game palette.
4. Preserve the full pre-compression match result for each part.
5. Merge all drawable pixels from Front, Back, and Sleeves.
6. Generate one deterministic shared palette of up to 15 colors.
7. Remap each part to that shared palette.

Masked pixels never participate in palette statistics or color selection.

Color distance is calculated in Oklab instead of directly in sRGB, providing
a closer perceptual match between source colors and game colors.

## Palette data

The ACNH color palette data used in this project is based on the
community-maintained ACNH Custom Design Color Palette.
Source:
- ACNH Custom Design Color Palette by LukasIpssum from Reddit:
  https://www.reddit.com/r/AnimalCrossing/comments/ga0znf/acnh_custom_design_color_palette/

The original palette data has been processed to:
- remove duplicate RGB entries
- preserve in-game color parameters
- generate the optimized runtime palette used by this project

## Project Structure

```bash
src/
├── components/
├── pages/
├── utils/
├── data/
└── scripts/
```

## Run locally

Requirements:
- Node.js 20+
- npm

```bash
npm install
npm run dev
```



