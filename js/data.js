// ============================================================
// StockVault — Stock Data & Persistence Layer
// ============================================================

const StockData = (() => {

  const STORAGE_KEYS = {
    PORTFOLIO: 'stockvault_portfolio',
    WATCHLIST: 'stockvault_watchlist',
    TRANSACTIONS: 'stockvault_transactions'
  };

  // ── Demo Portfolio Stocks (Indian Market — NSE) ──────────────
  const DEMO_PORTFOLIO = [
    {
      symbol: 'RELIANCE',
      name: 'Reliance Industries Ltd',
      sector: 'Energy',
      qty: 15,
      avgPrice: 2450.00,
      currentPrice: 2892.50,
      previousClose: 2875.30,
      logo: '🛢️'
    },
    {
      symbol: 'TCS',
      name: 'Tata Consultancy Services',
      sector: 'IT',
      qty: 10,
      avgPrice: 3200.00,
      currentPrice: 3756.80,
      previousClose: 3780.15,
      logo: '💻'
    },
    {
      symbol: 'HDFCBANK',
      name: 'HDFC Bank Ltd',
      sector: 'Banking',
      qty: 25,
      avgPrice: 1520.00,
      currentPrice: 1735.45,
      previousClose: 1718.90,
      logo: '🏦'
    },
    {
      symbol: 'INFY',
      name: 'Infosys Ltd',
      sector: 'IT',
      qty: 20,
      avgPrice: 1380.00,
      currentPrice: 1612.30,
      previousClose: 1625.80,
      logo: '🖥️'
    },
    {
      symbol: 'BHARTIARTL',
      name: 'Bharti Airtel Ltd',
      sector: 'Telecom',
      qty: 30,
      avgPrice: 820.00,
      currentPrice: 1285.60,
      previousClose: 1270.25,
      logo: '📡'
    },
    {
      symbol: 'ITC',
      name: 'ITC Ltd',
      sector: 'FMCG',
      qty: 50,
      avgPrice: 340.00,
      currentPrice: 465.75,
      previousClose: 462.10,
      logo: '🏭'
    },
    {
      symbol: 'SBIN',
      name: 'State Bank of India',
      sector: 'Banking',
      qty: 40,
      avgPrice: 580.00,
      currentPrice: 752.90,
      previousClose: 748.35,
      logo: '🏛️'
    },
    {
      symbol: 'WIPRO',
      name: 'Wipro Ltd',
      sector: 'IT',
      qty: 35,
      avgPrice: 420.00,
      currentPrice: 485.20,
      previousClose: 490.55,
      logo: '⌨️'
    },
    {
      symbol: 'SUNPHARMA',
      name: 'Sun Pharmaceutical',
      sector: 'Pharma',
      qty: 18,
      avgPrice: 1050.00,
      currentPrice: 1542.60,
      previousClose: 1528.40,
      logo: '💊'
    },
    {
      symbol: 'TATAMOTORS',
      name: 'Tata Motors Ltd',
      sector: 'Auto',
      qty: 22,
      avgPrice: 620.00,
      currentPrice: 945.30,
      previousClose: 958.75,
      logo: '🚗'
    }
  ];

  // ── Demo Watchlist Stocks ────────────────────────────────────
  const DEMO_WATCHLIST = [
    {
      symbol: 'ADANIENT',
      name: 'Adani Enterprises',
      sector: 'Conglomerate',
      currentPrice: 2845.60,
      previousClose: 2820.15,
      logo: '⚡'
    },
    {
      symbol: 'BAJFINANCE',
      name: 'Bajaj Finance Ltd',
      sector: 'Finance',
      currentPrice: 7125.40,
      previousClose: 7180.60,
      logo: '💳'
    },
    {
      symbol: 'MARUTI',
      name: 'Maruti Suzuki India',
      sector: 'Auto',
      currentPrice: 12450.80,
      previousClose: 12380.25,
      logo: '🚙'
    },
    {
      symbol: 'NESTLEIND',
      name: 'Nestle India Ltd',
      sector: 'FMCG',
      currentPrice: 2512.30,
      previousClose: 2498.75,
      logo: '🍫'
    },
    {
      symbol: 'LTIM',
      name: 'LTIMindtree Ltd',
      sector: 'IT',
      currentPrice: 5680.90,
      previousClose: 5720.35,
      logo: '🔧'
    }
  ];

  // ── Persistence ──────────────────────────────────────────────

  function loadPortfolio() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PORTFOLIO);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Re-generate historical prices for loaded data
        return parsed.map(stock => ({
          ...stock,
          historicalPrices: stock.historicalPrices || Utils.generateHistoricalPrices(stock.currentPrice)
        }));
      }
    } catch (e) {
      console.warn('Failed to load portfolio from localStorage:', e);
    }
    // Return demo data with generated historicals
    return DEMO_PORTFOLIO.map(stock => ({
      ...stock,
      historicalPrices: Utils.generateHistoricalPrices(stock.currentPrice)
    }));
  }

  function savePortfolio(portfolio) {
    try {
      // Save without historicalPrices to save space
      const toSave = portfolio.map(({ historicalPrices, ...rest }) => rest);
      localStorage.setItem(STORAGE_KEYS.PORTFOLIO, JSON.stringify(toSave));
    } catch (e) {
      console.warn('Failed to save portfolio:', e);
    }
  }

  function loadWatchlist() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.WATCHLIST);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to load watchlist:', e);
    }
    return [...DEMO_WATCHLIST];
  }

  function saveWatchlist(watchlist) {
    try {
      localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(watchlist));
    } catch (e) {
      console.warn('Failed to save watchlist:', e);
    }
  }

  function loadTransactions() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to load transactions:', e);
    }
    return generateDemoTransactions();
  }

  function saveTransactions(transactions) {
    try {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    } catch (e) {
      console.warn('Failed to save transactions:', e);
    }
  }

  function generateDemoTransactions() {
    const transactions = [];
    DEMO_PORTFOLIO.forEach(stock => {
      const daysAgo = Math.floor(Math.random() * 300) + 30;
      const date = new Date();
      date.setDate(date.getDate() - daysAgo);
      transactions.push({
        id: Utils.generateId(),
        symbol: stock.symbol,
        name: stock.name,
        type: 'BUY',
        qty: stock.qty,
        price: stock.avgPrice,
        date: date.toISOString().split('T')[0],
        total: stock.qty * stock.avgPrice
      });
    });
    return transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  // ── Portfolio Historical Data (for the main chart) ──────────

  function getPortfolioHistoricalValue(portfolio, timeframe = '1Y') {
    const now = new Date();
    let daysBack;
    switch (timeframe) {
      case '1D': daysBack = 1; break;
      case '1W': daysBack = 7; break;
      case '1M': daysBack = 30; break;
      case '3M': daysBack = 90; break;
      case '6M': daysBack = 180; break;
      case '1Y': daysBack = 365; break;
      case 'ALL': daysBack = 365; break;
      default: daysBack = 365;
    }

    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - daysBack);
    const startStr = startDate.toISOString().split('T')[0];

    // Collect all unique dates across all stocks
    const dateMap = new Map();

    portfolio.forEach(stock => {
      if (!stock.historicalPrices) return;
      stock.historicalPrices.forEach(hp => {
        if (hp.date >= startStr) {
          if (!dateMap.has(hp.date)) dateMap.set(hp.date, 0);
          dateMap.set(hp.date, dateMap.get(hp.date) + (hp.close * stock.qty));
        }
      });
    });

    // Sort by date and return
    return Array.from(dateMap.entries())
      .map(([date, value]) => ({ date, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  // ── Simulate live price updates ──────────────────────────────

  function simulatePriceUpdates(portfolio) {
    return portfolio.map(stock => ({
      ...stock,
      previousClose: stock.currentPrice,
      currentPrice: Utils.simulatePriceChange(stock.currentPrice, 0.003)
    }));
  }

  function simulateWatchlistUpdates(watchlist) {
    return watchlist.map(stock => ({
      ...stock,
      currentPrice: Utils.simulatePriceChange(stock.currentPrice, 0.003)
    }));
  }

  // ── All Available Stocks (for search/add) ────────────────────

  function getAllAvailableStocks() {
    return [
      ...DEMO_PORTFOLIO.map(s => ({ symbol: s.symbol, name: s.name, sector: s.sector, logo: s.logo })),
      ...DEMO_WATCHLIST.map(s => ({ symbol: s.symbol, name: s.name, sector: s.sector, logo: s.logo })),
      { symbol: 'ASIANPAINT', name: 'Asian Paints Ltd', sector: 'Consumer', logo: '🎨' },
      { symbol: 'AXISBANK', name: 'Axis Bank Ltd', sector: 'Banking', logo: '🏦' },
      { symbol: 'BAJAJFINSV', name: 'Bajaj Finserv Ltd', sector: 'Finance', logo: '📊' },
      { symbol: 'COALINDIA', name: 'Coal India Ltd', sector: 'Mining', logo: '⛏️' },
      { symbol: 'DRREDDY', name: 'Dr Reddys Labs', sector: 'Pharma', logo: '💊' },
      { symbol: 'HCLTECH', name: 'HCL Technologies', sector: 'IT', logo: '💻' },
      { symbol: 'HINDALCO', name: 'Hindalco Industries', sector: 'Metals', logo: '🔩' },
      { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', sector: 'FMCG', logo: '🧴' },
      { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd', sector: 'Banking', logo: '🏦' },
      { symbol: 'JSWSTEEL', name: 'JSW Steel Ltd', sector: 'Metals', logo: '🔩' },
      { symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank', sector: 'Banking', logo: '🏦' },
      { symbol: 'LT', name: 'Larsen & Toubro', sector: 'Infrastructure', logo: '🏗️' },
      { symbol: 'M&M', name: 'Mahindra & Mahindra', sector: 'Auto', logo: '🚗' },
      { symbol: 'NTPC', name: 'NTPC Ltd', sector: 'Energy', logo: '⚡' },
      { symbol: 'ONGC', name: 'Oil & Natural Gas Corp', sector: 'Energy', logo: '🛢️' },
      { symbol: 'POWERGRID', name: 'Power Grid Corp', sector: 'Energy', logo: '⚡' },
      { symbol: 'TECHM', name: 'Tech Mahindra Ltd', sector: 'IT', logo: '💻' },
      { symbol: 'TITAN', name: 'Titan Company Ltd', sector: 'Consumer', logo: '⌚' },
      { symbol: 'ULTRACEMCO', name: 'UltraTech Cement', sector: 'Cement', logo: '🏗️' }
    ];
  }

  // ── Reset to demo data ───────────────────────────────────────

  function resetToDemo() {
    localStorage.removeItem(STORAGE_KEYS.PORTFOLIO);
    localStorage.removeItem(STORAGE_KEYS.WATCHLIST);
    localStorage.removeItem(STORAGE_KEYS.TRANSACTIONS);
  }

  return {
    loadPortfolio,
    savePortfolio,
    loadWatchlist,
    saveWatchlist,
    loadTransactions,
    saveTransactions,
    getPortfolioHistoricalValue,
    simulatePriceUpdates,
    simulateWatchlistUpdates,
    getAllAvailableStocks,
    resetToDemo
  };

})();
