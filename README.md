# Pool Afterlife
A read-only Solana pool research dashboard for the Superteam Earn Long Tail Analytics, Data & Media track. No wallets, swaps, private user data or trading advice.

## Run on Node 22+
1. npm test
2. npm run refresh
3. npm run serve, then open http://127.0.0.1:4173.

Without a key, the refresh shows a live recent-pool discovery sample. It deliberately does not show a day-7 rate.
For an historical cohort, copy .env.example to .env, set your own CG_PRO_API_KEY, then use node --env-file=.env collect.mjs. Never commit your key. The server serves only an explicit static allowlist; it does not serve .env or collector files.

Run node build.mjs to produce dist/, a static exhibit with derived verdicts and source links but no downloadable API dataset or credential. Only publish the generated exhibit, never public/snapshot.json or qa/. The exhibit works without a visitor API key.

## How CoinGecko API is used
Megafilter enumerates Solana pools in an age band without value or volume filters. CoinGecko Trades within Time Range supplies indexed trades (non-anomalous), deduplicated by provider trade ID. The keyless discovery path uses CoinGecko's GeckoTerminal public New Pools API. Each pool links to its CoinGecko/GeckoTerminal evidence page.

## How Solana is used
Pool creation, traded volumes, current USD reserves and DEX identity are derived from indexed Solana on-chain pools, not centralized exchanges. Use DEX IDs as reported rather than attributing them to launchpads.

## Method and limitations
- Historical cohort: six preselected Solana DEXs sampled independently in four non-overlapping 6-hour age buckets (193–217 hours old). Up to two pages per stratum, spread up to six picks over captured records. No liquidity filter. Missing strata and pagination caps are recorded; no market-wide inference or venue ranking.
- Day 7 starts 168 hours after creation rounded up to the next whole UTC hour and lasts 24 hours. The API range is fully paginated (cap eight pages per pool), excludes flagged anomalous trades and requires launch-hour evidence to label an empty window no indexed swaps. Unknown, page caps and request errors are not zeros. USD 100 is a descriptive threshold. Suppress rates below 12 measured.
- Reserve and rolling 24-hour trade volume are measured at capture, not at age seven days. Indexed swaps do not measure historical liquidity; do not interpret the dashboard as estimating investment returns or detecting fraud.
- Initial build for December 2026 Long Tail. No prior contest source was copied.

## Entry checklist (not submitted)
Keyed snapshot and QA; public GitHub repository; hosted demo; <=3 minute video; two to four screenshots or GIFs; sponsor attribution and web form. See https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/.


## Screenshots
See [desktop](submission/screenshots/desktop.png), [mobile](submission/screenshots/mobile.png), and the [submission brief](submission/README.md).
