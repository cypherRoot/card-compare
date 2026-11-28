# Card Compare — data scrapers

Personal (non-commercial) credit card comparison app for me and friends.
This folder fetches public card data from Indian bank websites and merges it
into one comparable file.

## Run

```bash
pip install -r requirements.txt
python scripts/sbi.py && python scripts/icici.py && python scripts/hdfc.py && python scripts/axis.py
python scripts/normalize.py
python scripts/enrich.py      # merge with cardadvisor -> data/cards.app.json
```

```
scripts/          scrapers (sbi, icici, hdfc, axis), common.py, normalize.py, textclean.py
data/raw/         <bank>_cards.json from each scraper + cardadvisor.json (CC BY 4.0)
data/cards.json   merged, normalised cards (bank sites only)
data/cards.app.json       THE FILE THE APP READS: bank data + cardadvisor rewards, flags
data/cards.sections.json  full page text per card id, for the detail screen
data/enrich_report.md     coverage, conflicts, unmatched cards
data/card_matches.json    hand-made links: our card id -> cardadvisor cardKey
```

Each bank script writes `data/raw/<bank>_cards.json` (raw, bank-specific).
`normalize.py` merges them into **`data/cards.json`**. Scripts work from any
current directory.
Pass a number to any bank script except `sbi.py` to fetch only that many cards
while testing, e.g. `python scripts/hdfc.py 3` — note this overwrites that
bank's raw file with just those cards.

| Script | Source | How |
|---|---|---|
| `sbi.py` | sbicard.com | JSON catalogue + per-card JSON |
| `hdfc.py` | hdfc.bank.in | JSON listing feed (has `compareData`) + card pages |
| `icici.py` | icici.bank.in | Card tiles on the listing page + card pages |
| `axis.py` | axis.bank.in | Card tiles (with fees) on the listing page + card pages |

`common.py` holds shared fetching (honours robots.txt, 1 request/second per
site) and page parsing (JSON-LD + text split by heading).

## `cards.json` schema

```jsonc
{
  "generated_on": "YYYY-MM-DD",
  "card_count": 185,
  "cards": [{
    "id": "hdfc:millennia-credit-card",   // "<bank>:<slug>", unique
    "bank": "hdfc",                        // sbi | icici | hdfc | axis
    "bank_name": "HDFC Bank",
    "name": "Millennia Credit Card",
    "url": "https://…",                    // card page on the bank site
    "image_url": "https://…",
    "description": "…",
    "segment": "personal",                 // or "business"
    "networks": ["Visa"],                  // may be [] when not stated clearly
    "fees": {
      "joining_inr": 1000,                 // number, 0 = free, null = unknown
      "annual_inr": 1000,                  // renewal / 2nd-year fee
      "joining_text": "₹1,000/- + Applicable Taxes",
      "annual_text": "₹1,000/- + Applicable Taxes",
      "waiver_text": "…spend ₹1 lakh…",    // fee-waiver condition if found
      "offer_text": null,                  // Axis: promo fee shown on the list tile, if different
      "conflict": false,                   // HDFC: card list and card page disagree on the fee
      "conflict_text": null                // plain-words explanation; show "check with bank"
    },
    "forex_markup_pct": 3.5,               // null = unknown
    "forex_markup_text": "…",
    "lounge_text": "…",                    // first lounge-related line
    "key_benefits": ["5% cashback on …"],
    "bank_categories": ["Everyday Rewards"],   // the bank's own labels
    "tags": ["cashback", "shopping"],          // our canonical tags (see TAG_KEYWORDS)
    "eligibility": {
      "occupation": ["Salaried"],
      "min_annual_income_inr": 420000,     // HDFC only for now
      "min_income_text": "…"
    },
    "apr_text": "23.88% to 43.2%*",        // HDFC only for now
    "sections": { "Heading": ["line", …] } // full page text, for detail view/search
  }]
}
```

### Data quality notes

- Fees come from structured data where possible (SBI fee fields, HDFC
  `compareData`, Axis tiles); otherwise they are pattern-matched from page
  text. Every number keeps its source text (`*_text`) — show that in the app.
- `networks` is deliberately conservative: only from structured data, the card
  name, or lines that mention a "variant"/"network". Empty means "not stated",
  not "none".
- Bank sites change layout; if a script prints "Found no cards", its CSS
  selector needs updating.
- Extra source to consider: cardadvisor.in publishes CC BY 4.0 datasets
  (card facts, point valuations, transfer partners) — credit them if used.

## Mobile app (React Native / Expo)

`mobile/` is a native port of the web app (Expo SDK 58, Expo Router, Reanimated,
three.js on expo-gl, Skia-drawn card faces). It reads the same `data/cards.app.json`.

```bash
cd mobile
npm install
npx expo run:android          # local dev build (needs Android SDK)
npm run build:apk             # cloud APK via EAS (profile "preview")
```
