# Chapel Gate HOA proposals

A static website for proposals to the Chapel Gate HOA board (Rock Hill, SC). No build step: plain HTML, CSS and JavaScript, ready for GitHub Pages.

## Pages
- `index.html`: home page, the community by the numbers: lots, build years, last sales and street segments from York County / Rock Hill GIS
- `proposals.html`: cards for each proposal
- `community.html`: redirects to `index.html`
- `proposals/road-plan.html`: funding the 2027–2036 road resurfacing, with a calculator

## Publish on GitHub Pages
Settings → Pages → Build and deployment → Deploy from a branch → `main` / root.

## Add a proposal
Copy `proposals/road-plan.html`, rename it, edit the text, and add a card to the list in `proposals.html`.

## Data
`assets/data.js` holds lot and street data pulled from public GIS records on Nov 29, 2026. Owner names and appraised values are deliberately left out.
