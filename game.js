/**
 * Founders — Startup Simulation Engine
 */

class GameEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      cash: 1000000,
      revenue: 0,
      costs: 0,
      netIncome: 0,
      cumulativeProfit: 0,
      engineers: 4,
      sales: 2,
      quality: 50,
      quarter: 1,
      year: 1,
      competitors: 2,
      status: 'playing',
      history: [],
      lastDecisions: null,
    };
  }

  get totalQuarter() {
    return (this.state.year - 1) * 4 + this.state.quarter;
  }

  get headcount() {
    return this.state.engineers + this.state.sales;
  }

  get quarterLabel() {
    return `Q${this.state.quarter} · Year ${this.state.year}`;
  }

  /**
   * Preview projected financials without advancing state
   */
  preview(decisions) {
    const s = this.state;
    const { price, newEngineers, newSales, salaryPct } = decisions;

    const engAfter = s.engineers + newEngineers;
    const salesAfter = s.sales + newSales;
    const hiringCost = (newEngineers + newSales) * 15000;

    const qualityGrowth = engAfter * 3 / (1 + s.quality / 30);
    const qualityDecay = s.quality * 0.05;
    const projQuality = Math.min(100, Math.max(0, s.quality + qualityGrowth - qualityDecay));

    const qualityFactor = projQuality / 50;
    const demandMult = Math.max(0, (500 - price) / 500);
    const salaryMod = salaryPct / 100;
    const salesEff = Math.max(0.5, Math.min(1.3, 0.7 + 0.3 * salaryMod));
    const unitsSold = Math.floor(salesAfter * 400 * qualityFactor * demandMult * salesEff);
    const revenue = unitsSold * price;

    const engineerCost = engAfter * 35000 * salaryMod;
    const salesCost = salesAfter * 28000 * salaryMod;
    const opCost = 20000 + (engAfter + salesAfter) * 2000;
    const totalCosts = engineerCost + salesCost + opCost + hiringCost;

    const netIncome = revenue - totalCosts;
    const projCash = s.cash + netIncome;

    return {
      revenue, totalCosts, netIncome, projCash, projQuality,
      unitsSold, hiringCost, engineerCost, salesCost, opCost,
      engAfter, salesAfter
    };
  }

  /**
   * Advance one quarter with given decisions
   */
  advanceQuarter(decisions) {
    const s = this.state;
    if (s.status !== 'playing') return s;

    const { price, newEngineers, newSales, salaryPct } = decisions;

    // Apply hires
    s.engineers += newEngineers;
    s.sales += newSales;
    const hiringCost = (newEngineers + newSales) * 15000;

    // Quality
    const qualityGrowth = s.engineers * 3 / (1 + s.quality / 30);
    const qualityDecay = s.quality * 0.05;
    s.quality = Math.min(100, Math.max(0, s.quality + qualityGrowth - qualityDecay));

    // Revenue
    const qualityFactor = s.quality / 50;
    const demandMult = Math.max(0, (500 - price) / 500);
    const salaryMod = salaryPct / 100;
    const salesEff = Math.max(0.5, Math.min(1.3, 0.7 + 0.3 * salaryMod));
    const unitsSold = Math.floor(s.sales * 400 * qualityFactor * demandMult * salesEff);
    s.revenue = unitsSold * price;

    // Costs
    const engineerCost = s.engineers * 35000 * salaryMod;
    const salesCost = s.sales * 28000 * salaryMod;
    const opCost = 20000 + (s.engineers + s.sales) * 2000;
    s.costs = engineerCost + salesCost + opCost + hiringCost;

    // Net
    s.netIncome = s.revenue - s.costs;
    s.cash += s.netIncome;
    s.cumulativeProfit += s.netIncome;

    s.lastDecisions = { ...decisions };

    // History
    s.history.push({
      quarter: this.totalQuarter,
      label: this.quarterLabel,
      cash: s.cash,
      revenue: s.revenue,
      costs: s.costs,
      netIncome: s.netIncome,
      quality: Math.round(s.quality),
      engineers: s.engineers,
      sales: s.sales,
      headcount: this.headcount,
      decisions: { ...decisions },
    });

    // Advance time
    if (s.quarter === 4) {
      s.quarter = 1;
      s.year += 1;
    } else {
      s.quarter += 1;
    }

    // Check end conditions
    if (s.cash <= 0) {
      s.cash = 0;
      s.status = 'lost';
    } else if (s.year > 10) {
      s.status = 'won';
    }

    return s;
  }

  getRecentHistory(n = 8) {
    return this.state.history.slice(-n);
  }

  getFinalScore() {
    const s = this.state;
    return {
      cumulativeProfit: s.cumulativeProfit,
      finalCash: s.cash,
      peakHeadcount: Math.max(...s.history.map(h => h.headcount), this.headcount),
      peakRevenue: Math.max(...s.history.map(h => h.revenue), 0),
      quartersPlayed: s.history.length,
      finalQuality: Math.round(s.quality),
    };
  }
}
