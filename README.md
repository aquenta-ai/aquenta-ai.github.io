# aquenta_web

Static site for Aquenta, served by GitHub Pages at aquenta.ai. No build step.

| Path | What it is |
|---|---|
| `index.html` | Home: the desk, the products, evidence, contact |
| `concord/`, `verbasignal/`, `skyweave/`, `interpres/` | One page per product |
| `assets/css/style.css` | Tokens, layout and page styles |
| `assets/css/demos.css` | The simulated consoles on the product pages |
| `assets/js/site.js` | Menu, theme and contact form, on every page |
| `assets/js/desk.js` | The hold-to-talk desk on the home page |
| `assets/js/<product>.js` | That product's demo. Shared helpers are in `lib.js` |
| `assets/fonts/` | Self-hosted fonts and their licences |

The header, footer and `<head>` are repeated in each page, so change them in all five.
Figures on the site carry their conditions. If a number changes, update the evidence
table on the home page and the product page together.

Preview locally (paths are absolute, so open it through a server):

```
python3 -m http.server 8000
```
