/**
 * Founders — UI Controller
 */

const game = new GameEngine();
let currentScreen = 'login';
let onboardStep = 0;

// Decisions state
let decisions = { price: 250, newEngineers: 0, newSales: 0, salaryPct: 100 };

// ---- Screen Management ----
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(`screen-${name}`).classList.add('active');
  currentScreen = name;
  if (name === 'dashboard') renderDashboard();
  if (name === 'decisions') renderDecisions();
  if (name === 'win') renderWin();
  if (name === 'lose') renderLose();
}

// ---- Format Helpers ----
function fmt(n) {
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (Math.abs(n) >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
  return '$' + n.toFixed(0);
}
function fmtFull(n) {
  return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}
function pct(n) { return n + '%'; }

// ---- Login ----
function handleLogin(e) {
  e.preventDefault();
  showScreen('onboarding');
  renderOnboarding();
}

// ---- Onboarding ----
function renderOnboarding() {
  const steps = document.querySelectorAll('.onboard-step');
  steps.forEach((s, i) => s.classList.toggle('active', i === onboardStep));
  const dots = document.querySelectorAll('.onboard-dots span');
  dots.forEach((d, i) => d.classList.toggle('active', i === onboardStep));
}

function nextOnboard() {
  onboardStep++;
  if (onboardStep >= 3) {
    game.reset();
    showScreen('dashboard');
  } else {
    renderOnboarding();
  }
}

function prevOnboard() {
  if (onboardStep > 0) { onboardStep--; renderOnboarding(); }
}

// ---- Dashboard ----
function renderDashboard() {
  const s = game.state;
  const hist = game.getRecentHistory(8);

  // Topbar
  document.getElementById('topbar-quarter').textContent = game.quarterLabel;
  document.getElementById('topbar-cash').textContent = fmtFull(s.cash);

  // KPIs
  const prevH = hist.length > 1 ? hist[hist.length - 2] : null;
  setKPI('cash', fmt(s.cash), s.cash, prevH ? prevH.cash : null);
  setKPI('revenue', fmt(s.revenue), s.revenue, prevH ? prevH.revenue : null);
  setKPI('income', fmt(s.netIncome), s.netIncome, prevH ? prevH.netIncome : null);
  setKPI('quality', Math.round(s.quality).toString(), s.quality, prevH ? prevH.quality : null, false);
  setKPI('headcount', game.headcount.toString(), null, null, false);

  // Sparklines
  if (hist.length > 1) {
    drawSparkline('spark-cash', hist.map(h => h.cash), var_color('--success'));
    drawSparkline('spark-revenue', hist.map(h => h.revenue), var_color('--accent-light'));
    drawSparkline('spark-income', hist.map(h => h.netIncome), var_color('--warning'));
    drawSparkline('spark-quality', hist.map(h => h.quality), var_color('--info'));
  }

  // Chart
  renderChart(hist);

  // Office
  renderOffice(s.engineers, s.sales);
}

function var_color(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function setKPI(id, valueText, value, prevValue, isMoney = true) {
  const el = document.getElementById(`kpi-${id}`);
  if (!el) return;
  const valEl = el.querySelector('.kpi-value');
  const changeEl = el.querySelector('.kpi-change');

  valEl.textContent = valueText;
  valEl.className = 'kpi-value';
  if (value !== null && isMoney) {
    valEl.classList.add(value >= 0 ? 'positive' : 'negative');
  } else {
    valEl.classList.add('neutral');
  }

  if (changeEl && prevValue !== null && prevValue !== undefined) {
    const diff = (typeof value === 'number' ? value : 0) - prevValue;
    if (diff !== 0) {
      const arrow = diff > 0 ? '↑' : '↓';
      const label = isMoney ? fmt(Math.abs(diff)) : Math.abs(Math.round(diff));
      changeEl.innerHTML = `${arrow} ${label}`;
      changeEl.className = 'kpi-change ' + (diff > 0 ? 'up' : 'down');
    } else {
      changeEl.innerHTML = '— No change';
      changeEl.className = 'kpi-change';
    }
  }
}

// ---- Sparklines ----
function drawSparkline(canvasId, data, color) {
  const el = document.getElementById(canvasId);
  if (!el || data.length < 2) return;

  const w = el.width = el.clientWidth * 2;
  const h = el.height = el.clientHeight * 2;
  const ctx = el.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const padY = 4;

  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';

  data.forEach((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - padY - ((v - min) / range) * (h - padY * 2);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Fill gradient
  const lastX = w;
  const lastY = h - padY - ((data[data.length - 1] - min) / range) * (h - padY * 2);
  ctx.lineTo(lastX, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, color.replace(')', ',0.15)').replace('rgb', 'rgba'));
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fill();
}

// ---- Main Chart ----
function renderChart(hist) {
  const canvas = document.getElementById('main-chart');
  if (!canvas || hist.length === 0) return;

  const w = canvas.width = canvas.clientWidth * 2;
  const h = canvas.height = canvas.clientHeight * 2;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const pad = { top: 20, right: 20, bottom: 40, left: 10 };
  const cw = w - pad.left - pad.right;
  const ch = h - pad.top - pad.bottom;

  const maxVal = Math.max(...hist.map(h => Math.max(h.revenue, h.costs)), 1);

  const barW = Math.min(cw / hist.length * 0.65, 40);
  const gap = cw / hist.length;

  hist.forEach((d, i) => {
    const x = pad.left + i * gap + gap / 2;

    // Revenue bar
    const rH = (d.revenue / maxVal) * ch;
    ctx.fillStyle = 'rgba(124,108,240,0.6)';
    roundedRect(ctx, x - barW - 1, pad.top + ch - rH, barW, rH, 4);
    ctx.fill();

    // Costs bar
    const cH = (d.costs / maxVal) * ch;
    ctx.fillStyle = 'rgba(248,113,113,0.4)';
    roundedRect(ctx, x + 1, pad.top + ch - cH, barW, cH, 4);
    ctx.fill();

    // Labels
    ctx.fillStyle = '#5c6370';
    ctx.font = `${Math.max(16, w * 0.015)}px Inter`;
    ctx.textAlign = 'center';
    ctx.fillText(d.label.split('·')[0].trim(), x, h - 10);
  });

  // Cash line
  const cashMax = Math.max(...hist.map(h => h.cash), 1);
  ctx.beginPath();
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  ctx.setLineDash([]);
  hist.forEach((d, i) => {
    const x = pad.left + i * gap + gap / 2;
    const y = pad.top + ch - (d.cash / cashMax) * ch;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Cash dots
  hist.forEach((d, i) => {
    const x = pad.left + i * gap + gap / 2;
    const y = pad.top + ch - (d.cash / cashMax) * ch;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#34d399';
    ctx.fill();
  });
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ---- Office Visualization ----
function renderOffice(eng, sales) {
  const engGrid = document.getElementById('office-eng');
  const salesGrid = document.getElementById('office-sales');
  const countEl = document.getElementById('office-headcount');
  if (!engGrid || !salesGrid) return;

  countEl.textContent = `${eng + sales} people`;

  engGrid.innerHTML = '';
  for (let i = 0; i < eng; i++) {
    const el = document.createElement('div');
    el.className = 'person eng';
    el.style.animationDelay = `${i * 0.04}s`;
    el.textContent = '⌨';
    engGrid.appendChild(el);
  }

  salesGrid.innerHTML = '';
  for (let i = 0; i < sales; i++) {
    const el = document.createElement('div');
    el.className = 'person sales';
    el.style.animationDelay = `${i * 0.04}s`;
    el.textContent = '📞';
    salesGrid.appendChild(el);
  }
}

// ---- Decisions Panel ----
function openDecisions() {
  decisions = { price: 250, newEngineers: 0, newSales: 0, salaryPct: 100 };
  showScreen('decisions');
}

function renderDecisions() {
  document.getElementById('price-slider').value = decisions.price;
  document.getElementById('price-val').textContent = '$' + decisions.price;
  document.getElementById('salary-slider').value = decisions.salaryPct;
  document.getElementById('salary-val').textContent = decisions.salaryPct + '%';
  document.getElementById('hire-eng-val').textContent = decisions.newEngineers;
  document.getElementById('hire-sales-val').textContent = decisions.newSales;
  updateProjection();
}

function onPriceChange(val) {
  decisions.price = parseInt(val);
  document.getElementById('price-val').textContent = '$' + decisions.price;
  updateProjection();
}

function onSalaryChange(val) {
  decisions.salaryPct = parseInt(val);
  document.getElementById('salary-val').textContent = decisions.salaryPct + '%';
  updateProjection();
}

function hireMore(role) {
  if (role === 'eng') decisions.newEngineers++;
  else decisions.newSales++;
  renderDecisions();
}

function hireLess(role) {
  if (role === 'eng') decisions.newEngineers = Math.max(0, decisions.newEngineers - 1);
  else decisions.newSales = Math.max(0, decisions.newSales - 1);
  renderDecisions();
}

function updateProjection() {
  const proj = game.preview(decisions);
  setProj('proj-revenue', fmt(proj.revenue), proj.revenue >= 0);
  setProj('proj-costs', fmt(proj.totalCosts), false);
  setProj('proj-net', fmt(proj.netIncome), proj.netIncome >= 0);
  setProj('proj-cash', fmt(proj.projCash), proj.projCash > 0);
  setProj('proj-quality', Math.round(proj.projQuality).toString(), proj.projQuality >= game.state.quality);
  setProj('proj-headcount', proj.engAfter + proj.salesAfter, true);
}

function setProj(id, text, isPositive) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = 'proj-val ' + (isPositive ? 'positive' : 'negative');
}

function advanceQuarter() {
  game.advanceQuarter(decisions);
  const s = game.state;

  if (s.status === 'won') showScreen('win');
  else if (s.status === 'lost') showScreen('lose');
  else showScreen('dashboard');
}

function cancelDecisions() {
  showScreen('dashboard');
}

// ---- Win / Lose ----
function renderWin() {
  const score = game.getFinalScore();
  document.getElementById('win-score').textContent = fmtFull(score.cumulativeProfit);
  document.getElementById('win-cash').textContent = fmtFull(score.finalCash);
  document.getElementById('win-peak-hc').textContent = score.peakHeadcount;
  document.getElementById('win-peak-rev').textContent = fmt(score.peakRevenue);
  document.getElementById('win-quality').textContent = score.finalQuality;
  document.getElementById('win-quarters').textContent = score.quartersPlayed;
  spawnConfetti();
}

function renderLose() {
  const score = game.getFinalScore();
  document.getElementById('lose-quarters').textContent = score.quartersPlayed;
  document.getElementById('lose-peak-rev').textContent = fmt(score.peakRevenue);
  document.getElementById('lose-peak-hc').textContent = score.peakHeadcount;
  document.getElementById('lose-quality').textContent = score.finalQuality;
}

function spawnConfetti() {
  const container = document.getElementById('confetti-container');
  if (!container) return;
  container.innerHTML = '';
  const colors = ['#7c6cf0', '#34d399', '#fbbf24', '#f87171', '#60a5fa', '#a29bfe'];
  for (let i = 0; i < 50; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + '%';
    piece.style.top = (60 + Math.random() * 30) + '%';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = Math.random() * 1 + 's';
    piece.style.animationDuration = (1 + Math.random() * 1.5) + 's';
    piece.style.width = (4 + Math.random() * 8) + 'px';
    piece.style.height = (4 + Math.random() * 8) + 'px';
    container.appendChild(piece);
  }
}

function playAgain() {
  game.reset();
  onboardStep = 0;
  showScreen('dashboard');
}

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  showScreen('login');
});
