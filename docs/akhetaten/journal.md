# Akhetaten · development journal

- Began on `experiment/akhetaten` from clean `main` at `3f2b04b`. Keep that commit for visual comparison. Local commits only. Use Workers **versions upload** after checks, never a production deploy.
- Read the movement, diary, renderer and fixed tick challenge paths. Preserve 3 m/s route, 18,000 updates, 9 × 30 s, gate at 270 s, ascent bonus at 288 s. Separate real elapsed time from eased gate distance so the sun reaches everyone.
- Researched the [Amarna Project](https://www.amarnaproject.com/amarna-the-place/central-city/), [Met](https://www.metmuseum.org/art/collection/search/558139), [Luxor](https://egymonuments.gov.eg/en/monuments/luxor-temple), [Karnak](https://www.memphis.edu/hypostyle/tour_hall/clerestory_roof.php) and Nebamun's garden. Design around the change from shadow to open sky, with the royal gesture of offering life as the final close-up.
- Baseline in `.local/akhetaten/before`, Edge WebGL high, AMD Radeon 780M, 960 × 540. 24 views, 45 RAF intervals per view after warmup. Display limited at about 144 fps, up to 1,189,492 submitted triangles and 154 calls. Old river and temple are very flat in colour and light. The gate and follow-through to the stars cut abruptly between unrelated palettes.
- Reproduce with Vite at 127.0.0.1:5189 and `python scripts/egypt-review.py before --profile 45`. Frames are real canvas captures without HUD. Review with `--ride sealed`, `--ride chamber`, `--ride explore`, `--quality low`, `--reduced` or `--times 60,120,180,240,300`.

