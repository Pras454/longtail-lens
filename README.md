# LongTail Lens

A Solana long-tail token risk screener built for the **Long Tail: a CoinGecko API Hackathon on Solana** (Superteam × CoinGecko API, 1–15 Dec 2026).

Paste any Solana mint address and LongTail Lens combines:

- **CoinGecko API market data** — live price and 24h change for long-tail Solana tokens (Analyst plan endpoint).
- **Solana JSON-RPC trust facts** — mint authority, freeze authority, supply and decimals read directly from the mint account.

The result is a 0–100 risk score with plain-language reasons, designed for a phone user deciding whether a newly minted token deserves trust.

Data by CoinGecko API

Live demo: https://pras454.github.io/longtail-lens/

Deep link example (auto-scan): https://pras454.github.io/longtail-lens/?mint=So11111111111111111111111111111111111111112

## Why this is distinct

LongTail Lens is a pre-trade safety tool, not a trading dashboard. It answers one question — "can this token's supply or my account still be controlled by its issuer?" — by joining CoinGecko's market layer with Solana's mint-account layer. It is a new build for Long Tail and does not reuse any earlier hackathon entry.

## Run it

Static site, no build step:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

For live CoinGecko data, paste an Analyst API key into the page (kept only in the tab) or copy `config.example.js` to `config.js` and set `coingeckoApiKey` locally. **Never commit a real key** — leaked keys disqualify Long Tail entries. Without a key, Solana RPC data is still live and CoinGecko numbers are clearly labelled FALLBACK demo data.

## How it works

1. `getAccountInfo` (jsonParsed) on the mint → mint/freeze authority, supply, decimals.
2. CoinGecko `onchain/simple/networks/solana/token_price/{mint}` with `x-cg-pro-api-key` → price + 24h change.
3. Scoring: active mint authority −30, active freeze authority −25, uninitialized mint −20, unverified market data −10, extreme 24h move −10.

## Track fit

Analytics, data and media — a research/safety tool built on CoinGecko market data with a meaningful Solana integration.

## License

MIT
