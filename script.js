// your code goes here
const KEY  = 'd81t2d1r01qrojfd3qh0d81t2d1r01qrojfd3qhg';
const BASE = 'https://finnhub.io/api/v1';

/* INIT AFTER DOM IS READY (because of defer you're safe now) */
document.addEventListener("DOMContentLoaded", () => {

  document.getElementById('today-date').textContent =
    new Date().toDateString();

  document.getElementById('go-btn').addEventListener('click', go);
  document.getElementById('back-btn').addEventListener('click', reset);

  document.getElementById('q').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') go();
  });

});

/* SCREEN SWITCH */
function show(id) {
  ['s-search','s-loading','s-brief'].forEach(s => {
    document.getElementById(s).style.display = (s === id ? '' : 'none');
  });
}

function reset() {
  document.getElementById('q').value = '';
  show('s-search');
}

/* API CALL */
async function api(path) {
  const hasQuery = path.includes("?");
  const url = `${BASE}${path}${hasQuery ? "&" : "?"}token=${KEY}`;

  console.log("REQUEST:", url);

  const r = await fetch(url);
  const text = await r.text();

  console.log("STATUS:", r.status);
  console.log("RAW:", text);

  if (!r.ok) throw new Error(text);

  return JSON.parse(text);
}

/* MAIN FUNCTION */
async function go() {
  const ticker = document.getElementById('q').value.trim().toUpperCase();
  if (!ticker) return;
  document.getElementById('l-ticker').textContent = ticker;
  document.getElementById('go-btn').disabled = true;
  show('s-loading');
  try {
    const [profile, quote, metrics] = await Promise.all([
      api(`/stock/profile2?symbol=${ticker}`),
      api(`/quote?symbol=${ticker}`),
      api(`/stock/metric?symbol=${ticker}&metric=all`)
    ]);
    if (!profile?.name) {
      throw new Error("No data found for " + ticker);
    }
    document.getElementById('brief-out').innerHTML =
      render(profile, quote, metrics, ticker);
    show('s-brief');
  } catch (err) {
    document.getElementById('brief-out').innerHTML =
      `<div style="color:red">${err.message}</div>`;
    show('s-brief');
  }
  document.getElementById('go-btn').disabled = false;
}

function grade(value, type) {
  if (value == null) return "N/A";
  let g = "C";
  if (type === "growth") {
    g = value > 20 ? "A" :
        value > 10 ? "B" :
        value > 0  ? "C" : "D";
  }
  if (type === "volatility") {
    g = value < 1 ? "A" :
        value < 2 ? "B" :
        value < 3 ? "C" : "D";
  }
  if (type === "valuation") {
    g = value < 20 ? "A" :
        value < 35 ? "B" :
        value < 50 ? "C" : "D";
  }
  return `<span class="grade grade-${g}">${g}</span>`;
}

/* RENDER */
function render(p, q, m, ticker) {
  const price = q.c || 0;
  const change = q.dp || 0;
  const marketCap = p.marketCapitalization || 0;
  const metric = m?.metric || {};

  const peRaw = metric.peTTM ?? metric.peAnnual ?? null;
  const pe = (typeof peRaw === 'number' && peRaw > 0) ? peRaw : null;

  // Historical fields from /stock/metric
  const high52 = metric['52WeekHigh'] ?? null;
  const low52  = metric['52WeekLow']  ?? null;
  const ret5d  = metric['5DayPriceReturnDaily']   ?? null;
  const ret13w = metric['13WeekPriceReturnDaily'] ?? null;
  const ret26w = metric['26WeekPriceReturnDaily'] ?? null;
  const retYtd = metric['ytdPriceReturnDaily']    ?? null;
  const ret52w = metric['52WeekPriceReturnDaily'] ?? null;
  const beta   = metric.beta ?? null;

  // Position within 52-week range (0% = at low, 100% = at high)
  let rangePos = null;
  if (high52 && low52 && price && high52 > low52) {
    rangePos = ((price - low52) / (high52 - low52)) * 100;
  }

  return `
    <h2>${p.name} (${ticker})</h2>

    <div class="metric">
      <div class="metric-title">Price</div>
      <div class="metric-value ${change >= 0 ? "up" : "down"}">
        $${price.toFixed(2)} (${change.toFixed(2)}%)
      </div>
    </div>

    <div class="metric">
      <div class="metric-title">Market Cap</div>
      <div class="metric-value">
        ${marketCap ? "$" + (marketCap / 1000).toFixed(2) + "B" : "N/A"}
      </div>
    </div>

    <div class="metric">
      <div class="metric-title">
        Valuation Score ${grade(pe, "valuation")}
      </div>
      <div class="metric-value">
        P/E: ${pe !== null ? pe.toFixed(2) : "N/A"}
      </div>
    </div>

    <div class="metric">
      <div class="metric-title">Sector</div>
      <div class="metric-value">
        ${p.finnhubIndustry || "N/A"}
      </div>
    </div>

    <div class="metric">
      <div class="metric-title">
        Volatility Grade ${grade(Math.abs(change), "volatility")}
      </div>
      <div class="metric-value">
        Daily swing: ${Math.abs(change).toFixed(2)}%
      </div>
    </div>

    ${renderHistorical({ high52, low52, rangePos, ret5d, ret13w, ret26w, retYtd, ret52w, beta })}

    ${renderInsights({ pe, ret52w, ret13w, rangePos, beta, change })}

    ${renderGlossary()}
  `;
}

function fmtPct(v) {
  if (v == null || isNaN(v)) return "N/A";
  const sign = v >= 0 ? "+" : "";
  const cls  = v >= 0 ? "up" : "down";
  return `<span class="${cls}">${sign}${v.toFixed(2)}%</span>`;
}

function fmtPrice(v) {
  return (v == null || isNaN(v)) ? "N/A" : "$" + v.toFixed(2);
}

function renderHistorical(h) {
  const barPos = h.rangePos == null ? null : Math.max(0, Math.min(100, h.rangePos));
  return `
    <div class="section-header">Historical Performance</div>

    <div class="metric">
      <div class="metric-title">52-Week Range</div>
      <div class="metric-value" style="font-size:14px;">
        Low ${fmtPrice(h.low52)} &nbsp; → &nbsp; High ${fmtPrice(h.high52)}
      </div>
      ${barPos == null ? "" : `
        <div class="range-bar-wrap">
          <div class="range-bar-fill" style="left:${barPos}%"></div>
        </div>
        <div class="range-bar-label">
          Currently at ${barPos.toFixed(0)}% of 52-week range
        </div>
      `}
    </div>

    <div class="metric">
      <div class="metric-title">Returns</div>
      <table class="returns-table">
        <tr><td>5 Day</td>   <td>${fmtPct(h.ret5d)}</td></tr>
        <tr><td>13 Week</td> <td>${fmtPct(h.ret13w)}</td></tr>
        <tr><td>26 Week</td> <td>${fmtPct(h.ret26w)}</td></tr>
        <tr><td>YTD</td>     <td>${fmtPct(h.retYtd)}</td></tr>
        <tr><td>52 Week</td> <td>${fmtPct(h.ret52w)}</td></tr>
      </table>
    </div>

    <div class="metric">
      <div class="metric-title">Beta (vs. market)</div>
      <div class="metric-value">
        ${h.beta != null ? h.beta.toFixed(2) : "N/A"}
      </div>
    </div>
  `;
}

function renderInsights(d) {
  const bulls = [];
  const bears = [];

  // P/E reasoning
  if (d.pe != null) {
    if (d.pe < 15)       bulls.push(`P/E of ${d.pe.toFixed(1)} is low — stock may be undervalued relative to earnings.`);
    else if (d.pe > 40)  bears.push(`P/E of ${d.pe.toFixed(1)} is high — market is pricing in significant future growth that must be delivered.`);
  } else {
    bears.push("No positive P/E available — company may be unprofitable on a trailing basis.");
  }

  // 52-week return
  if (d.ret52w != null) {
    if (d.ret52w > 25)       bulls.push(`Up ${d.ret52w.toFixed(1)}% over the past year — strong momentum.`);
    else if (d.ret52w < -15) bears.push(`Down ${Math.abs(d.ret52w).toFixed(1)}% over the past year — sustained weakness.`);
  }

  // 13-week (recent quarter) return
  if (d.ret13w != null) {
    if (d.ret13w > 15)       bulls.push(`Up ${d.ret13w.toFixed(1)}% in the last quarter — short-term strength.`);
    else if (d.ret13w < -10) bears.push(`Down ${Math.abs(d.ret13w).toFixed(1)}% in the last quarter — recent selling pressure.`);
  }

  // Position in 52-week range
  if (d.rangePos != null) {
    if (d.rangePos > 85)      bears.push(`Trading near 52-week high — limited room before resistance, watch for pullback.`);
    else if (d.rangePos < 15) bulls.push(`Trading near 52-week low — potential value entry if fundamentals hold.`);
  }

  // Beta
  if (d.beta != null) {
    if (d.beta > 1.5)        bears.push(`Beta of ${d.beta.toFixed(2)} means this stock amplifies market moves — higher risk in downturns.`);
    else if (d.beta < 0.7)   bulls.push(`Beta of ${d.beta.toFixed(2)} means lower correlation with market swings — defensive characteristic.`);
  }

  // Today's swing
  if (Math.abs(d.change) > 4) {
    bears.push(`Large single-day move of ${d.change.toFixed(2)}% — elevated short-term volatility.`);
  }

  if (bulls.length === 0) bulls.push("No clearly bullish signals from current metrics.");
  if (bears.length === 0) bears.push("No clearly bearish signals from current metrics.");

  return `
    <div class="section-header">Bull & Bear Case</div>
    <div class="insight-grid">
      <div class="insight-col bull">
        <div class="insight-header">Bull Case</div>
        <ul>${bulls.map(b => `<li>${b}</li>`).join("")}</ul>
      </div>
      <div class="insight-col bear">
        <div class="insight-header">Bear Case</div>
        <ul>${bears.map(b => `<li>${b}</li>`).join("")}</ul>
      </div>
    </div>
    <div class="insight-note">
      Rule-based interpretation of the metrics above. Not a recommendation.
    </div>
  `;
}

function renderGlossary() {
  const entries = [
    ["P/E Ratio", "Stock price divided by annual earnings per share. A P/E of 25 means investors pay $25 for every $1 of yearly profit. Lower can mean cheaper or troubled; higher implies expected growth."],
    ["Market Cap", "Total value of all outstanding shares. Large-cap = $10B+, mid-cap = $2–10B, small-cap = under $2B."],
    ["Daily Swing", "Percent change from the previous day's close. Large swings (>3–4%) often signal earnings, macro events, or thin liquidity."],
    ["Volatility", "How much the price moves. Higher volatility means bigger swings — more risk, more potential reward."],
    ["Beta", "Movement relative to the market. Beta 1.0 moves with the market, 1.5 amplifies it by 50%, 0.5 dampens by half."],
    ["52-Week Range", "Lowest and highest price over the past year. Position in the range shows proximity to recent peaks or troughs."],
    ["YTD Return", "Year-to-date. Percent price change from January 1 of the current year to today."],
    ["Bull / Bear Case", "Bull = reasons to be optimistic. Bear = reasons to be cautious. Most stocks have both; weighing them is the job."]
  ];
  return `
    <div class="section-header">Glossary</div>
    <div class="glossary-grid">
      ${entries.map(([k, v]) => `
        <div class="glossary-card">
          <div class="glossary-term">${k}</div>
          <div class="glossary-def">${v}</div>
        </div>
      `).join("")}
    </div>
  `;
}
