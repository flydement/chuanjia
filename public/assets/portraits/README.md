# Character Portrait Asset Slot Guide

Drop generated `512×640` (`.webp`, `4:5` bust-and-shoulders framing) portraits into this folder using the exact filenames listed in `manifest.json`, then add each ready filename to `AVAILABLE_PORTRAITS` in `src/ui/portraitManifest.ts`.

## Visual Style Target (Reference: `1000160234.webp`)
- Clean semi-realistic digital illustration
- Crisp dark lineart, natural facial proportions, expressive eyes, delicate hair detail
- Soft warm daylight lighting
- Subtle era-appropriate courtyard or interior bokeh background
- Cohesive warm wood/paper palette to sit harmoniously inside the pixel-art UI frames

## Fallback Behavior
Until filenames are registered in `AVAILABLE_PORTRAITS`, `PortraitFrame` renders an inline warm-daylight courtyard bokeh + clean-lineart silhouette SVG fallback so the app ships with **zero 404 requests** and **zero broken image icons**.

## Currently Wired Assets (8 / 32)
All 8 `prime` (18–39) portraits across all 4 era buckets are converted to `512×640` WebP and registered in `AVAILABLE_PORTRAITS`:
- `qing_f_prime.webp`, `qing_m_prime.webp`
- `republic_f_prime.webp`, `republic_m_prime.webp`
- `midcentury_f_prime.webp`, `midcentury_m_prime.webp`
- `contemporary_f_prime.webp`, `contemporary_m_prime.webp`

Note: The 1950–1978 era bucket key in `manifest.json` and `src/engine/life.ts` is `midcentury` (not `construction`).
