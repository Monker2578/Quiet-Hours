# Quiet Hours

Quiet Hours is a 2D browser game designed for desktop keyboard play and built as a static site.

## Requirements

- Node.js LTS (v20.x or v22.x)

## Setup

1. `git clone <repo-url>`
2. `cd quiet-hours`
3. `npm install`

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm test` | Run unit tests once |
| `npm run lint` | Run ESLint |
| `npm run format` | Run Prettier across the repo |

## Deployment

Pushes to `main` deploy automatically via GitHub Actions to GitHub Pages.

## Project Layout

- [docs/architecture.md](docs/architecture.md) — copy of the technical plan
- [docs/design.md](docs/design.md) — copy of the design spec