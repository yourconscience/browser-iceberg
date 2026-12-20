# UI fonts for the browser simulations

Open-licensed stand-ins for the original interface fonts. Each license text sits next to the files. Checked 2026-12-17.

Changes made here: "subset" means cut to Latin, Latin Extended-A/B, Cyrillic, punctuation, arrows, math and geometric shapes (box drawing too for the Fixed fonts), with hinting dropped. "woff2" means converted to WOFF2 only, with no other change. "Instanced" means the variable axes were narrowed with fontTools.

| File | Family | License | License file | Source | Cyrillic | Changes |
| --- | --- | --- | --- | --- | --- | --- |
| arimo-wght.woff2 | Arimo (variable wght 400-700) | SIL OFL 1.1 | OFL-Arimo.txt | https://github.com/google/fonts/tree/main/ofl/arimo (upstream https://github.com/googlefonts/Arimo) | yes | subset |
| noto-sans-wdth-wght.woff2 | Noto Sans (variable wdth 87.5-100, wght 400-700) | SIL OFL 1.1 | OFL-NotoSans.txt | https://github.com/google/fonts/tree/main/ofl/notosans (upstream https://github.com/notofonts/latin-greek-cyrillic) | yes | instanced, subset |
| fira-sans-bold.woff2 | Fira Sans Bold | SIL OFL 1.1 | OFL-FiraSans.txt | https://github.com/google/fonts/tree/main/ofl/firasans (upstream https://github.com/mozilla/Fira) | yes | subset |
| open-sans-wght.woff2 | Open Sans (variable wght 300-700, wdth 100) | SIL OFL 1.1 | OFL-OpenSans.txt | https://github.com/google/fonts/tree/main/ofl/opensans (upstream https://github.com/googlefonts/opensans) | yes | instanced, subset |
| inter-opsz-wght.woff2 | Inter 4 (variable opsz 14-32, wght 100-900) | SIL OFL 1.1 | OFL-Inter.txt | https://github.com/google/fonts/tree/main/ofl/inter (upstream https://github.com/rsms/inter) | yes | subset |
| adwaita-sans-wght.woff2 | Adwaita Sans 51.0 (variable opsz 14-32, wght 300-800) | SIL OFL 1.1 | OFL-AdwaitaSans.txt | https://gitlab.gnome.org/GNOME/adwaita-fonts/-/tree/51.0/sans | yes | instanced, subset |
| cantarell-wght.woff2 | Cantarell 0.303.1 (variable wght 100-800) | SIL OFL 1.1 | OFL-Cantarell.txt | https://download.gnome.org/sources/cantarell-fonts/0.303/cantarell-fonts-0.303.1.tar.xz (repo https://gitlab.gnome.org/GNOME/cantarell-fonts) | yes | subset |
| roboto-wght.woff2 | Roboto 3 (variable wght 300-700, wdth 100) | SIL OFL 1.1 | OFL-Roboto.txt | https://github.com/google/fonts/tree/main/ofl/roboto (upstream https://github.com/googlefonts/roboto-3-classic) | yes | instanced, subset |
| tinos-regular.woff2 | Tinos Regular | SIL OFL 1.1 | OFL-Tinos.txt | https://github.com/googlefonts/tinos | yes | subset |
| selawik-regular.woff2, selawik-semibold.woff2, selawik-bold.woff2 | Selawik 1.01 | SIL OFL 1.1, Reserved Font Name "Selawik" | OFL-Selawik.txt | https://github.com/microsoft/Selawik (release 1.01) | no | none: Microsoft's own WOFF2 files, unchanged |
| w95fa-grid.woff2 | W95FA Grid (derived from W95FA 1.002) | SIL OFL 1.1 | OFL-W95FA.txt | https://fontsarena.com/w95fa-by-alina-sava/ (https://fontsarena.com/wp-content/uploads/2020/01/W95FA.zip) | no | outlines snapped to the font's own pixel grid (80 units), 50-unit left offset removed, unitsPerEm set to 960 so pixels land on whole CSS pixels at 12px; renamed W95FA Grid. Upstream OFL.txt still has template placeholders instead of a copyright line; the font names FontsArena.com as designer, and the FontsArena page credits Alina Sava. |
| ark-pixel-10px.woff2 | Ark Pixel 10px Proportional (latin build) 2026.11.10 | SIL OFL 1.1 | OFL-ArkPixel.txt | https://github.com/TakWolf/ark-pixel-font (release 2026.11.10) | yes | subset |
| ark-pixel-12px.woff2 | Ark Pixel 12px Proportional (latin build) 2026.11.10 | SIL OFL 1.1 | OFL-ArkPixel.txt | https://github.com/TakWolf/ark-pixel-font (release 2026.11.10) | yes | subset |
| pixel-operator.woff2, pixel-operator-bold.woff2 | Pixel Operator 2018.10.04-1 | CC0 1.0 | CC0-PixelOperator.txt | https://www.dafont.com/pixel-operator.font (author: Jayvee Enaguas; the old source repo at notabug.org/HarvettFox96/ttf-pixeloperator returns 404) | no | woff2 |
| chicago-kare.woff2 | Chicago Kare 1.001 | MIT (repository LICENSE). The font's name table says "SIL Open Font License" and "Susan Kare" as copyright. | MIT-ChicagoKare.txt | https://github.com/KingDuane/Chicago-Kare | no | woff2 |
| pxplus-ibm-vga-8x16.woff2 | PxPlus IBM VGA 8x16 (Oldschool PC Font Pack 2.2) | CC BY-SA 4.0 | CC-BY-SA-4.0-int10h.txt | https://int10h.org/oldschool-pc-fonts/ (readme: https://int10h.org/oldschool-pc-fonts/readme/) | yes | woff2 |
| fixed-6x13.woff2, fixed-6x13-bold.woff2 | Fixed 6x13 (X11 misc-fixed 6x13 and 6x13B, ucs-fonts) | public domain | PD-Fixed.txt | https://gitlab.freedesktop.org/xorg/font/misc-misc (6x13.bdf, 6x13B.bdf, COPYING) | yes | converted from BDF bitmaps to square-pixel outlines (unitsPerEm 1300, one pixel = 100 units), then subset |
| glass-tty-vt220.woff2 | Glass TTY VT220 001.3 | Unlicense (public domain dedication) | Unlicense-GlassTTY.txt | https://github.com/svofski/glasstty | yes | woff2 |

## Attribution the licenses ask for

- PxPlus IBM VGA 8x16: CC BY-SA 4.0 needs visible credit. Suggested credit on the site: "PxPlus IBM VGA 8x16 by VileR, int10h.org, CC BY-SA 4.0". The file is distributed under the same license.
- OFL fonts: keep the OFL-*.txt files next to the fonts and keep the copyright and license fields in the files (they are kept).
- Chicago Kare: the MIT notice in MIT-ChicagoKare.txt must travel with the font.

## Pixel sizes that stay crisp

Use these as `font-size` (or whole multiples) with `line-height` in whole pixels.

| Font | 1:1 font-size |
| --- | --- |
| W95FA Grid | 12px |
| Ark Pixel 12px | 12px |
| Ark Pixel 10px | 10px |
| Pixel Operator, Pixel Operator Bold | 16px |
| Chicago Kare | 16px |
| PxPlus IBM VGA 8x16 | 16px |
| Fixed 6x13 | 13px |
| Glass TTY VT220 | 20px (dots and scanlines sit on a 50-unit grid) |

When a pixel font falls back to another pixel font at a different size, set `size-adjust` in the fallback's `@font-face`, for example Ark Pixel 12px under a 16px Chicago Kare: `size-adjust: 75%`.
