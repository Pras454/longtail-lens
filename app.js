const cfg = window.LONGTAIL_CONFIG || {};
// api.mainnet-beta.solana.com rejects some browser origins (403), so try a
// CORS-friendly public endpoint first, then fall back to the official one.
const RPC_URLS = cfg.solanaRpcUrl ? [cfg.solanaRpcUrl] : [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com"
];

const $ = (id) => document.getElementById(id);
const fmtUsd = (n) => (n === null || n === undefined || Number.isNaN(n)) ? "–" : "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 8 });
const fmtPct = (n) => (n === null || n === undefined || Number.isNaN(n)) ? "–" : (n >= 0 ? "+" : "") + Number(n).toFixed(2) + "%";
const short = (s) => !s ? "None" : (s.length > 14 ? s.slice(0, 6) + "…" + s.slice(-4) : s);

const FALLBACK = {
  So11111111111111111111111111111111111111112: { name: "Wrapped SOL", price: 72.37, change: -2.1 },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { name: "USD Coin", price: 1.0, change: 0.0 },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { name: "Tether USD", price: 1.0, change: 0.0 }
};

async function rpc(method, params) {
  let lastError = null;
  for (const url of RPC_URLS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
      });
      if (!res.ok) throw new Error("Solana RPC HTTP " + res.status);
      const json = await res.json();
      if (json.error) throw new Error(json.error.message || "Solana RPC error");
      return json.result;
    } catch (e) { lastError = e; }
  }
  throw lastError || new Error("Solana RPC unreachable");
}

async function fetchMintFacts(mint) {
  const info = await rpc("getAccountInfo", [mint, { encoding: "jsonParsed" }]);
  const parsed = info && info.value && info.value.data && info.value.data.parsed;
  if (!parsed || parsed.type !== "mint") throw new Error("Address is not a Solana mint account.");
  const d = parsed.info;
  return {
    decimals: d.decimals,
    supplyRaw: d.supply,
    mintAuthority: d.mintAuthority || null,
    freezeAuthority: d.freezeAuthority || null,
    isInitialized: d.isInitialized
  };
}

async function fetchCoinGecko(mint, apiKey) {
  if (!apiKey) return null;
  const url = "https://pro-api.coingecko.com/api/v3/onchain/simple/networks/solana/token_price/" +
    encodeURIComponent(mint) + "?include_24hr_price_change=true";
  const res = await fetch(url, { headers: { "x-cg-pro-api-key": apiKey } });
  if (!res.ok) throw new Error("CoinGecko HTTP " + res.status);
  const json = await res.json();
  const attrs = json && json.data && json.data.attributes;
  const prices = (attrs && attrs.token_prices) || {};
  const changes = (attrs && attrs.h24_price_change_percentage) || {};
  const key = Object.keys(prices)[0];
  if (!key) return null;
  return { price: Number(prices[key]), change: Number(changes[key]), live: true };
}

function scoreToken(facts, market) {
  let score = 100;
  const reasons = [];
  if (facts.mintAuthority) { score -= 30; reasons.push("Mint authority is still active: supply can increase."); }
  else reasons.push("Mint authority is revoked: supply cannot be inflated by the mint authority.");
  if (facts.freezeAuthority) { score -= 25; reasons.push("Freeze authority is active: token accounts can be frozen."); }
  else reasons.push("Freeze authority is revoked: accounts cannot be frozen by the freeze authority.");
  if (!facts.isInitialized) { score -= 20; reasons.push("Mint account is not initialized."); }
  if (!market || !market.live) { score -= 10; reasons.push("CoinGecko market data is fallback/demo in this run, so market depth is not verified live."); }
  else reasons.push("CoinGecko returned live market data for this mint.");
  if (market && Math.abs(market.change || 0) > 25) { score -= 10; reasons.push("24h move is larger than 25%: treat momentum as high risk."); }
  return { score: Math.max(0, Math.min(100, score)), reasons };
}

function badge(text, cls) {
  const el = document.createElement("span");
  el.className = "badge " + cls;
  el.textContent = text;
  return el;
}

async function scan() {
  const mint = $("mint").value.trim();
  const apiKey = $("apiKey").value.trim() || cfg.coingeckoApiKey || "";
  const card = $("resultCard");
  if (!mint) { alert("Paste a Solana mint address first."); return; }
  $("scanBtn").disabled = true;
  $("scanBtn").textContent = "Scanning…";
  try {
    const facts = await fetchMintFacts(mint);
    let market = null;
    try { market = await fetchCoinGecko(mint, apiKey); } catch (e) { market = null; }
    const fb = FALLBACK[mint];
    const marketView = market || (fb ? { price: fb.price, change: fb.change, live: false } : { price: null, change: null, live: false });
    const { score, reasons } = scoreToken(facts, marketView);
    const supply = Number(facts.supplyRaw) / Math.pow(10, facts.decimals);

    card.hidden = false;
    $("tokenName").textContent = (fb && fb.name) || "Solana token";
    $("tokenMint").textContent = mint;
    $("score").textContent = score;
    $("price").textContent = fmtUsd(marketView.price);
    $("priceSource").textContent = marketView.live ? "CoinGecko LIVE" : "FALLBACK demo data";
    $("change").textContent = fmtPct(marketView.change);
    $("changeSource").textContent = marketView.live ? "CoinGecko LIVE" : "FALLBACK demo data";
    $("supply").textContent = supply.toLocaleString("en-US", { maximumFractionDigits: 2 });
    $("decimals").textContent = facts.decimals;
    $("mintAuth").textContent = short(facts.mintAuthority);
    $("freezeAuth").textContent = short(facts.freezeAuthority);

    const badges = $("badges");
    badges.innerHTML = "";
    badges.appendChild(badge(facts.mintAuthority ? "Mint authority ACTIVE" : "Mint authority revoked", facts.mintAuthority ? "bad" : "good"));
    badges.appendChild(badge(facts.freezeAuthority ? "Freeze authority ACTIVE" : "Freeze authority revoked", facts.freezeAuthority ? "warn" : "good"));
    badges.appendChild(badge(marketView.live ? "CoinGecko LIVE" : "CoinGecko FALLBACK", marketView.live ? "good" : "warn"));
    badges.appendChild(badge("Solana RPC LIVE", "good"));

    const ul = $("reasons");
    ul.innerHTML = "";
    reasons.forEach((r) => { const li = document.createElement("li"); li.textContent = r; ul.appendChild(li); });
  } catch (e) {
    card.hidden = false;
    $("tokenName").textContent = "Scan failed";
    $("tokenMint").textContent = mint;
    $("score").textContent = "–";
    $("reasons").innerHTML = "";
    const li = document.createElement("li");
    li.textContent = e.message;
    $("reasons").appendChild(li);
  } finally {
    $("scanBtn").disabled = false;
    $("scanBtn").textContent = "Scan token";
  }
}

$("scanBtn").addEventListener("click", scan);
document.querySelectorAll("[data-mint]").forEach((b) => b.addEventListener("click", () => { $("mint").value = b.dataset.mint; scan(); }));

// Deep link: ?mint=<address> pre-fills and scans (used by the live demo link).
const deepMint = new URLSearchParams(location.search).get("mint");
if (deepMint) { $("mint").value = deepMint; scan(); }
