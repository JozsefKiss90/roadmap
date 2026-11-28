# Black-glass specimen

`black-glass-specimen.png` stands for the material the plan in `figma/prompt.md` describes. It shows one chamfered slab with a dark core, a polished edge and a readable side face.

## How it was made

It is a three.js render, not a photograph. `render-specimen.mjs` draws it in a headless browser with the three.js the map already depends on. Run it from the repository root to make the image again:

```
node .scratch/framework-map/redesign/render-specimen.mjs
```

The image is 3200 × 2000 pixels, a 1600 × 1000 frame at two device pixels to one. It was rendered with Chromium 158.

| Part | Value |
|---|---|
| Stage | `#0D0D0E` |
| Top face | `#1A1B20` |
| Side faces and chamfer | `#101116` |
| Slab | 9 × 1.1 × 4.2 units, with one flat chamfer of 0.07 round the top and the bottom |
| Surface | Roughness 0.16, under a clear coat of roughness 0.05 |
| Light | One softbox to the upper left, colour `#E6EBF2` |
| Tone mapping | three.js "Neutral", exposure 1 |

The three colours are the starting values the plan names. Every value is in the `SPECIMEN` object at the top of the script.

## What to read from it, and what not to

- The front chamfer reflects the softbox, and gives the polished edge.
- The top face reflects a dimmer strip beyond the softbox, and gives one soft band across a dark face.
- The front side face reflects a dim fill panel, low at the front left. Without the fill, the side face is darker than the stage and cannot be read.
- Away from the band, the top face looks more blue than `#1A1B20`. That comes from the reflected room and is not a colour to copy.
- The slab's proportions are not a plate's. Plate geometry comes from the baseline record in `../design-loop/baseline/baseline.json`.
- The image holds no cells and no marks. It is a study of the plate material alone.
