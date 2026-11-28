# card/compare — app

Mobile-first web app (Vite + React + TypeScript) for the design on the canvas
("Card Compare — Gen Z App Design"). It reads `../data/cards.app.json` directly.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build to dist/
```

- `src/lib/`        data types, ranking (DATA_SPEC.md "Ranking"), formatting, store
- `src/three/`      the 3D card: geometry, generated card faces, holo foil shader, stage
- `src/screens/`    Home, Spend, Matches, Card detail, Compare, Saved
- `src/components/` nav, sheet, toast, count-up numbers, mini cards

Ranking note: "Best value" ranks by what you keep after the yearly fee and hides
cards that cost more than they pay back; the big number shown is before fees.
