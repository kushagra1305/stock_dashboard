// ============================================================
// StockVault — Portfolio Logic & Calculations
// ============================================================

const Portfolio = (() => {

  let portfolio = [];
  let watchlist = [];
  let transactions = [];

  // ── Initialize ───────────────────────────────────────────────

  function init() {
    portfolio = StockData.loadPortfolio();
    watchlist = StockData.loadWatchlist();
    transactions = StockData.loadTransactions();
  }

  // ── Getters ──────────────────────────────────────────────────

  function getPortfolio() {
    return portfolio;
  }

  function getWatchlist() {
    return watchlist;
  }

  function getTransactions() {
    return transactions;
  }

  // ── Portfolio Summary ────────────────────────────────────────

  function calculateSummary() {
    let totalValue = 0;
    let totalInvested = 0;
    let dayPL = 0;

    portfolio.forEach(stock => {
      const currentValue = stock.currentPrice * stock.qty;
      const investedValue = stock.avgPrice * stock.qty;
      const dayChange = (stock.currentPrice - stock.previousClose) * stock.qty;

      totalValue += currentValue;
      totalInvested += investedValue;
      dayPL += dayChange;
    });

    const totalPL = totalValue - totalInvested;
    const totalPLPercent = totalInvested > 0 ? (totalPL / totalInvested) * 100 : 0;
    const dayPLPercent = totalValue > 0 ? (dayPL / (totalValue - dayPL)) * 100 : 0;

    return {
      totalValue,
      totalInvested,
      totalPL,
      totalPLPercent,
      dayPL,
      dayPLPercent,
      holdingsCount: portfolio.length
    };
  }

  // ── Holdings (with calculated fields) ────────────────────────

  function getHoldings(sortBy = 'value', sortDir = 'desc') {
    const holdings = portfolio.map(stock => {
      const currentValue = stock.currentPrice * stock.qty;
      const investedValue = stock.avgPrice * stock.qty;
      const pl = currentValue - investedValue;
      const plPercent = investedValue > 0 ? (pl / investedValue) * 100 : 0;
      const dayChange = stock.currentPrice - stock.previousClose;
      const dayChangePercent = stock.previousClose > 0 ? (dayChange / stock.previousClose) * 100 : 0;

      return {
        ...stock,
        currentValue,
        investedValue,
        pl,
        plPercent,
        dayChange,
        dayChangePercent
      };
    });

    // Sort
    holdings.sort((a, b) => {
      let aVal, bVal;
      switch (sortBy) {
        case 'symbol': aVal = a.symbol; bVal = b.symbol; break;
        case 'price': aVal = a.currentPrice; bVal = b.currentPrice; break;
        case 'change': aVal = a.dayChangePercent; bVal = b.dayChangePercent; break;
        case 'pl': aVal = a.pl; bVal = b.pl; break;
        case 'plPercent': aVal = a.plPercent; bVal = b.plPercent; break;
        case 'value': default: aVal = a.currentValue; bVal = b.currentValue; break;
      }
      if (typeof aVal === 'string') {
        return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
    });

    return holdings;
  }

  // ── Top Movers ───────────────────────────────────────────────

  function getTopMovers() {
    const holdings = getHoldings('change', 'desc');
    const gainers = holdings.filter(h => h.dayChangePercent > 0).slice(0, 3);
    const losers = holdings.filter(h => h.dayChangePercent < 0)
      .sort((a, b) => a.dayChangePercent - b.dayChangePercent)
      .slice(0, 3);
    return { gainers, losers };
  }

  // ── Sector Allocation ────────────────────────────────────────

  function getSectorAllocation() {
    const sectorMap = {};
    let totalValue = 0;

    portfolio.forEach(stock => {
      const value = stock.currentPrice * stock.qty;
      totalValue += value;
      if (!sectorMap[stock.sector]) {
        sectorMap[stock.sector] = 0;
      }
      sectorMap[stock.sector] += value;
    });

    return Object.entries(sectorMap)
      .map(([sector, value]) => ({
        sector,
        value,
        percentage: totalValue > 0 ? (value / totalValue) * 100 : 0
      }))
      .sort((a, b) => b.value - a.value);
  }

  // ── Add Transaction ──────────────────────────────────────────

  function addTransaction(symbol, name, type, qty, price, date, sector = '', logo = '') {
    qty = parseInt(qty);
    price = parseFloat(price);

    if (!symbol || !qty || !price) return false;

    // Update portfolio
    const existingIndex = portfolio.findIndex(s => s.symbol === symbol);

    if (type === 'BUY') {
      if (existingIndex >= 0) {
        // Average up/down
        const existing = portfolio[existingIndex];
        const totalQty = existing.qty + qty;
        const totalCost = (existing.avgPrice * existing.qty) + (price * qty);
        portfolio[existingIndex].qty = totalQty;
        portfolio[existingIndex].avgPrice = Math.round((totalCost / totalQty) * 100) / 100;
      } else {
        // New holding
        portfolio.push({
          symbol,
          name: name || symbol,
          sector: sector || 'Other',
          qty,
          avgPrice: price,
          currentPrice: price,
          previousClose: price * (1 + (Math.random() - 0.5) * 0.02),
          logo: logo || '📊',
          historicalPrices: Utils.generateHistoricalPrices(price)
        });
      }
    } else if (type === 'SELL') {
      if (existingIndex >= 0) {
        const existing = portfolio[existingIndex];
        const remainingQty = existing.qty - qty;
        if (remainingQty <= 0) {
          // Remove holding entirely
          portfolio.splice(existingIndex, 1);
        } else {
          portfolio[existingIndex].qty = remainingQty;
        }
      }
    }

    // Add transaction record
    const transaction = {
      id: Utils.generateId(),
      symbol,
      name: name || symbol,
      type,
      qty,
      price,
      date: date || new Date().toISOString().split('T')[0],
      total: qty * price
    };
    transactions.unshift(transaction);

    // Save
    StockData.savePortfolio(portfolio);
    StockData.saveTransactions(transactions);

    return true;
  }

  // ── Remove Holding ───────────────────────────────────────────

  function removeHolding(symbol) {
    portfolio = portfolio.filter(s => s.symbol !== symbol);
    StockData.savePortfolio(portfolio);
  }

  // ── Watchlist Operations ─────────────────────────────────────

  function addToWatchlist(stock) {
    if (watchlist.find(s => s.symbol === stock.symbol)) return false;
    watchlist.push({
      symbol: stock.symbol,
      name: stock.name,
      sector: stock.sector || 'Other',
      currentPrice: stock.currentPrice || Math.round(Math.random() * 5000 + 500),
      previousClose: stock.previousClose || stock.currentPrice,
      logo: stock.logo || '📊'
    });
    StockData.saveWatchlist(watchlist);
    return true;
  }

  function removeFromWatchlist(symbol) {
    watchlist = watchlist.filter(s => s.symbol !== symbol);
    StockData.saveWatchlist(watchlist);
  }

  function isInWatchlist(symbol) {
    return watchlist.some(s => s.symbol === symbol);
  }

  function isInPortfolio(symbol) {
    return portfolio.some(s => s.symbol === symbol);
  }

  // ── Simulate Price Updates ───────────────────────────────────

  function simulateUpdate() {
    portfolio = portfolio.map(stock => ({
      ...stock,
      currentPrice: Utils.simulatePriceChange(stock.currentPrice, 0.002)
    }));
    watchlist = watchlist.map(stock => ({
      ...stock,
      currentPrice: Utils.simulatePriceChange(stock.currentPrice, 0.002)
    }));
  }

  // ── Historical Data for Charts ───────────────────────────────

  function getHistoricalValue(timeframe) {
    return StockData.getPortfolioHistoricalValue(portfolio, timeframe);
  }

  // ── Reset to demo ────────────────────────────────────────────

  function resetToDemo() {
    StockData.resetToDemo();
    init();
  }

  return {
    init,
    getPortfolio,
    getWatchlist,
    getTransactions,
    calculateSummary,
    getHoldings,
    getTopMovers,
    getSectorAllocation,
    addTransaction,
    removeHolding,
    addToWatchlist,
    removeFromWatchlist,
    isInWatchlist,
    isInPortfolio,
    simulateUpdate,
    getHistoricalValue,
    resetToDemo
  };

})();
