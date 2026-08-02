// ============================================================
// StockVault — Main Application Controller
// ============================================================

const App = (() => {

  let currentSort = { by: 'value', dir: 'desc' };
  let currentTimeframe = '1Y';
  let priceUpdateInterval = null;

  // ── Initialize ───────────────────────────────────────────────

  function init() {
    Charts.setDefaults();
    Portfolio.init();

    renderSummaryCards();
    renderHoldingsTable();
    renderTopMovers();
    renderWatchlist();
    renderAllocationLegend();

    // Init charts after DOM is ready
    requestAnimationFrame(() => {
      Charts.initPerformanceChart('performanceChart');
      Charts.initAllocationChart('allocationChart');
    });

    setupEventListeners();
    startClock();
    updateMarketStatus();
    startPriceSimulation();
  }

  // ── Summary Cards ────────────────────────────────────────────

  function renderSummaryCards() {
    const summary = Portfolio.calculateSummary();

    const totalValueEl = document.getElementById('totalValue');
    const dayPLEl = document.getElementById('dayPL');
    const totalInvestedEl = document.getElementById('totalInvested');
    const overallReturnEl = document.getElementById('overallReturn');

    // Animate count-up
    Utils.animateCount(totalValueEl, 0, summary.totalValue, 1500);

    // Day P&L
    dayPLEl.textContent = Utils.formatCurrency(summary.dayPL);
    dayPLEl.className = 'card-value ' + Utils.getChangeClass(summary.dayPL);
    const dayPLSub = document.getElementById('dayPLSub');
    dayPLSub.innerHTML = `<span class="change-badge ${Utils.getChangeClass(summary.dayPL)}">${Utils.getChangeArrow(summary.dayPL)} ${Utils.formatPercent(summary.dayPLPercent)}</span> today`;

    // Total Invested
    totalInvestedEl.textContent = Utils.formatCurrency(summary.totalInvested);
    const holdingsCountEl = document.getElementById('holdingsCount');
    holdingsCountEl.textContent = `${summary.holdingsCount} stocks in portfolio`;

    // Overall Return
    overallReturnEl.textContent = Utils.formatPercent(summary.totalPLPercent);
    overallReturnEl.className = 'card-value ' + Utils.getChangeClass(summary.totalPL);
    const returnAmountEl = document.getElementById('returnAmount');
    returnAmountEl.innerHTML = `${Utils.getChangeArrow(summary.totalPL)} ${Utils.formatCurrency(summary.totalPL)}`;
    returnAmountEl.className = 'card-sub ' + Utils.getChangeClass(summary.totalPL);
  }

  // ── Holdings Table ───────────────────────────────────────────

  function renderHoldingsTable() {
    const holdings = Portfolio.getHoldings(currentSort.by, currentSort.dir);
    const tbody = document.getElementById('holdingsBody');
    if (!tbody) return;

    tbody.innerHTML = holdings.map((stock, index) => {
      const sparklineId = `sparkline-${stock.symbol}`;
      const sparklineData = Charts.getSparklineData(stock.historicalPrices, 30);
      const isPositive = stock.dayChangePercent >= 0;

      return `
        <tr style="animation: fadeInUp 0.4s ease ${index * 0.05}s both;">
          <td>
            <div class="stock-cell">
              <div class="stock-logo">${stock.logo || '📊'}</div>
              <div class="stock-details">
                <span class="stock-symbol-cell">${stock.symbol}</span>
                <span class="stock-name-cell">${stock.name}</span>
              </div>
            </div>
          </td>
          <td class="price-cell">${Utils.formatCurrency(stock.currentPrice)}</td>
          <td class="change-cell ${Utils.getChangeClass(stock.dayChangePercent)}">
            ${Utils.getChangeArrow(stock.dayChangePercent)} ${Utils.formatPercent(stock.dayChangePercent)}
          </td>
          <td class="price-cell">${stock.qty}</td>
          <td class="price-cell">${Utils.formatCurrency(stock.avgPrice)}</td>
          <td>
            <span class="pl-amount ${Utils.getChangeClass(stock.pl)}">${Utils.formatCurrency(stock.pl)}</span>
            <span class="pl-percent ${Utils.getChangeClass(stock.plPercent)}">${Utils.formatPercent(stock.plPercent)}</span>
          </td>
          <td class="price-cell">${Utils.formatCurrencyCompact(stock.currentValue)}</td>
          <td class="sparkline-cell">
            <canvas id="${sparklineId}" width="70" height="28"></canvas>
          </td>
          <td class="actions-cell">
            <button class="btn-icon" onclick="App.openTransactionModal('SELL', '${stock.symbol}')" title="Sell">📤</button>
          </td>
        </tr>
      `;
    }).join('');

    // Render sparklines after DOM update
    requestAnimationFrame(() => {
      holdings.forEach(stock => {
        const data = Charts.getSparklineData(stock.historicalPrices, 30);
        if (data.length > 0) {
          Charts.createSparkline(`sparkline-${stock.symbol}`, data, stock.pl >= 0);
        }
      });
    });

    // Update sort indicators
    document.querySelectorAll('.holdings-table thead th[data-sort]').forEach(th => {
      th.classList.remove('sorted');
      const arrow = th.querySelector('.sort-arrow');
      if (arrow) arrow.textContent = '↕';
      if (th.dataset.sort === currentSort.by) {
        th.classList.add('sorted');
        if (arrow) arrow.textContent = currentSort.dir === 'asc' ? '↑' : '↓';
      }
    });
  }

  // ── Watchlist ────────────────────────────────────────────────

  function renderWatchlist() {
    const watchlist = Portfolio.getWatchlist();
    const container = document.getElementById('watchlistItems');
    if (!container) return;

    if (watchlist.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">👀</div>
          <div class="empty-title">Watchlist is empty</div>
          <div class="empty-text">Search for stocks to add them here</div>
        </div>
      `;
      return;
    }

    container.innerHTML = watchlist.map(stock => {
      const change = stock.currentPrice - stock.previousClose;
      const changePct = stock.previousClose > 0 ? (change / stock.previousClose) * 100 : 0;
      const changeClass = Utils.getChangeClass(change);

      return `
        <div class="watchlist-item">
          <div class="wl-left">
            <div class="wl-logo">${stock.logo || '📊'}</div>
            <div class="wl-info">
              <div class="wl-symbol">${stock.symbol}</div>
              <div class="wl-name">${stock.name}</div>
            </div>
          </div>
          <div class="wl-right">
            <div>
              <div class="wl-price">${Utils.formatCurrency(stock.currentPrice)}</div>
              <span class="wl-change bg-${changeClass === 'neutral' ? 'positive' : changeClass}">${Utils.getChangeArrow(change)} ${Utils.formatPercent(changePct)}</span>
            </div>
            <button class="wl-remove" onclick="App.removeFromWatchlist('${stock.symbol}')" title="Remove">✕</button>
          </div>
        </div>
      `;
    }).join('');
  }

  // ── Top Movers ───────────────────────────────────────────────

  function renderTopMovers() {
    const { gainers, losers } = Portfolio.getTopMovers();
    const gainersEl = document.getElementById('topGainers');
    const losersEl = document.getElementById('topLosers');

    if (gainersEl) {
      gainersEl.innerHTML = gainers.map(stock => `
        <div class="mover-item">
          <span class="mover-symbol">${stock.logo} ${stock.symbol}</span>
          <span class="mover-change bg-positive">${Utils.getChangeArrow(stock.dayChangePercent)} ${Utils.formatPercent(stock.dayChangePercent)}</span>
        </div>
      `).join('') || '<div class="mover-item"><span style="color: var(--text-muted); font-size: 0.8rem;">No gainers today</span></div>';
    }

    if (losersEl) {
      losersEl.innerHTML = losers.map(stock => `
        <div class="mover-item">
          <span class="mover-symbol">${stock.logo} ${stock.symbol}</span>
          <span class="mover-change bg-negative">${Utils.getChangeArrow(stock.dayChangePercent)} ${Utils.formatPercent(stock.dayChangePercent)}</span>
        </div>
      `).join('') || '<div class="mover-item"><span style="color: var(--text-muted); font-size: 0.8rem;">No losers today</span></div>';
    }
  }

  // ── Allocation Legend ────────────────────────────────────────

  function renderAllocationLegend() {
    const allocation = Portfolio.getSectorAllocation();
    const container = document.getElementById('allocationLegend');
    if (!container) return;

    const colors = Charts.getSectorColors();
    container.innerHTML = allocation.map((item, i) => `
      <div class="legend-item">
        <div class="legend-label">
          <span class="legend-color" style="background: ${colors[i % colors.length]}"></span>
          ${item.sector}
        </div>
        <span class="legend-value">${item.percentage.toFixed(1)}%</span>
      </div>
    `).join('');
  }

  // ── Event Listeners ──────────────────────────────────────────

  function setupEventListeners() {
    // Sort headers
    document.querySelectorAll('.holdings-table thead th[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        const sortKey = th.dataset.sort;
        if (currentSort.by === sortKey) {
          currentSort.dir = currentSort.dir === 'asc' ? 'desc' : 'asc';
        } else {
          currentSort.by = sortKey;
          currentSort.dir = 'desc';
        }
        renderHoldingsTable();
      });
    });

    // Timeframe buttons
    document.querySelectorAll('.timeframe-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.timeframe-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTimeframe = btn.dataset.timeframe;
        Charts.updatePerformanceChart(currentTimeframe);
      });
    });

    // Add Transaction button
    const addBtn = document.getElementById('addTransactionBtn');
    if (addBtn) {
      addBtn.addEventListener('click', () => openTransactionModal('BUY'));
    }

    // Modal close
    const overlay = document.getElementById('modalOverlay');
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal();
      });
    }

    const closeBtn = document.getElementById('modalCloseBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeModal);
    }

    // Transaction type toggle
    document.querySelectorAll('.type-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.type-toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    // Transaction form submit
    const form = document.getElementById('transactionForm');
    if (form) {
      form.addEventListener('submit', handleTransactionSubmit);
    }

    // Search
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', Utils.debounce(handleSearch, 200));
      searchInput.addEventListener('focus', () => {
        if (searchInput.value.trim().length > 0) handleSearch();
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
          const results = document.getElementById('searchResults');
          if (results) results.classList.remove('active');
        }
      });
    }

    // Reset button
    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Reset portfolio to demo data? This will clear all your changes.')) {
          Portfolio.resetToDemo();
          refreshAll();
          showToast('Portfolio reset to demo data', 'info');
        }
      });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
      if (e.key === '/' && !e.target.closest('input, textarea, select')) {
        e.preventDefault();
        searchInput?.focus();
      }
    });
  }

  // ── Search ───────────────────────────────────────────────────

  function handleSearch() {
    const input = document.getElementById('searchInput');
    const resultsContainer = document.getElementById('searchResults');
    if (!input || !resultsContainer) return;

    const query = input.value.trim().toLowerCase();
    if (query.length === 0) {
      resultsContainer.classList.remove('active');
      return;
    }

    const allStocks = StockData.getAllAvailableStocks();
    const filtered = allStocks.filter(s =>
      s.symbol.toLowerCase().includes(query) ||
      s.name.toLowerCase().includes(query)
    ).slice(0, 8);

    if (filtered.length === 0) {
      resultsContainer.innerHTML = `<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 0.85rem;">No stocks found</div>`;
    } else {
      resultsContainer.innerHTML = filtered.map(stock => {
        const inPortfolio = Portfolio.isInPortfolio(stock.symbol);
        const inWatchlist = Portfolio.isInWatchlist(stock.symbol);
        let badge = '';
        if (inPortfolio) badge = '<span style="font-size:0.65rem; color:var(--color-positive); background:var(--color-positive-dim); padding:2px 6px; border-radius:99px;">HOLDING</span>';
        else if (inWatchlist) badge = '<span style="font-size:0.65rem; color:var(--accent-primary); background:var(--accent-primary-dim); padding:2px 6px; border-radius:99px;">WATCHING</span>';

        return `
          <div class="search-result-item" data-symbol="${stock.symbol}" data-name="${stock.name}" data-sector="${stock.sector}" data-logo="${stock.logo}">
            <div class="stock-info">
              <span>${stock.logo}</span>
              <div>
                <span class="stock-symbol">${stock.symbol}</span>
                <span class="stock-name">${stock.name}</span>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
              ${badge}
              <span class="stock-sector">${stock.sector}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    resultsContainer.classList.add('active');

    // Click handler on results
    resultsContainer.querySelectorAll('.search-result-item').forEach(item => {
      item.addEventListener('click', () => {
        const symbol = item.dataset.symbol;
        const name = item.dataset.name;
        const sector = item.dataset.sector;
        const logo = item.dataset.logo;

        if (!Portfolio.isInPortfolio(symbol) && !Portfolio.isInWatchlist(symbol)) {
          Portfolio.addToWatchlist({
            symbol, name, sector, logo,
            currentPrice: Math.round(Math.random() * 4000 + 200),
            previousClose: 0
          });
          renderWatchlist();
          showToast(`${symbol} added to watchlist`, 'success');
        } else if (Portfolio.isInPortfolio(symbol)) {
          showToast(`${symbol} is already in your portfolio`, 'info');
        } else {
          showToast(`${symbol} is already in your watchlist`, 'info');
        }

        resultsContainer.classList.remove('active');
        input.value = '';
      });
    });
  }

  // ── Modal ────────────────────────────────────────────────────

  function openTransactionModal(type = 'BUY', symbol = '') {
    const overlay = document.getElementById('modalOverlay');
    if (overlay) {
      overlay.classList.add('active');

      // Set type toggle
      document.querySelectorAll('.type-toggle-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.type === type) btn.classList.add('active');
      });

      // Pre-fill symbol if provided
      const symbolInput = document.getElementById('txnSymbol');
      if (symbolInput && symbol) {
        symbolInput.value = symbol;
      }

      // Set today's date
      const dateInput = document.getElementById('txnDate');
      if (dateInput) {
        dateInput.value = new Date().toISOString().split('T')[0];
      }

      // Focus first empty field
      setTimeout(() => {
        if (symbol) {
          document.getElementById('txnQty')?.focus();
        } else {
          symbolInput?.focus();
        }
      }, 100);
    }
  }

  function closeModal() {
    const overlay = document.getElementById('modalOverlay');
    if (overlay) {
      overlay.classList.remove('active');
      // Reset form
      const form = document.getElementById('transactionForm');
      if (form) form.reset();
    }
  }

  function handleTransactionSubmit(e) {
    e.preventDefault();

    const activeType = document.querySelector('.type-toggle-btn.active');
    const type = activeType ? activeType.dataset.type : 'BUY';
    const symbol = document.getElementById('txnSymbol')?.value?.trim().toUpperCase();
    const qty = document.getElementById('txnQty')?.value;
    const price = document.getElementById('txnPrice')?.value;
    const date = document.getElementById('txnDate')?.value;

    if (!symbol || !qty || !price) {
      showToast('Please fill all required fields', 'error');
      return;
    }

    // Find stock info
    const allStocks = StockData.getAllAvailableStocks();
    const stockInfo = allStocks.find(s => s.symbol === symbol);

    const success = Portfolio.addTransaction(
      symbol,
      stockInfo?.name || symbol,
      type,
      qty,
      price,
      date,
      stockInfo?.sector || '',
      stockInfo?.logo || ''
    );

    if (success) {
      showToast(`${type} ${qty} ${symbol} @ ${Utils.formatCurrency(parseFloat(price))}`, 'success');
      closeModal();
      refreshAll();
    } else {
      showToast('Transaction failed. Please check the details.', 'error');
    }
  }

  // ── Watchlist Operations ─────────────────────────────────────

  function removeFromWatchlist(symbol) {
    Portfolio.removeFromWatchlist(symbol);
    renderWatchlist();
    showToast(`${symbol} removed from watchlist`, 'info');
  }

  // ── Toast Notifications ──────────────────────────────────────

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const icons = { success: '✅', error: '❌', info: 'ℹ️' };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
      <span class="toast-message">${message}</span>
      <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
    `;

    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
  }

  // ── Clock & Market Status ────────────────────────────────────

  function startClock() {
    function update() {
      const timeEl = document.getElementById('headerTime');
      if (timeEl) {
        timeEl.textContent = Utils.formatTime(new Date());
      }
    }
    update();
    setInterval(update, 1000);
  }

  function updateMarketStatus() {
    const dot = document.getElementById('marketDot');
    const label = document.getElementById('marketLabel');
    const open = Utils.isMarketOpen();
    if (dot) {
      dot.className = 'status-dot' + (open ? ' open' : '');
    }
    if (label) {
      label.textContent = open ? 'Market Open' : 'Market Closed';
    }
  }

  // ── Live Price Simulation ────────────────────────────────────

  function startPriceSimulation() {
    // Update prices every 5 seconds for a "live" feel
    priceUpdateInterval = setInterval(() => {
      Portfolio.simulateUpdate();
      renderSummaryCardsQuiet();
      renderWatchlistQuiet();
      renderTopMovers();
    }, 5000);
  }

  // Quiet renders (no animation to avoid visual noise)
  function renderSummaryCardsQuiet() {
    const summary = Portfolio.calculateSummary();

    const totalValueEl = document.getElementById('totalValue');
    if (totalValueEl) totalValueEl.textContent = Utils.formatCurrency(summary.totalValue);

    const dayPLEl = document.getElementById('dayPL');
    if (dayPLEl) {
      dayPLEl.textContent = Utils.formatCurrency(summary.dayPL);
      dayPLEl.className = 'card-value ' + Utils.getChangeClass(summary.dayPL);
    }

    const dayPLSub = document.getElementById('dayPLSub');
    if (dayPLSub) {
      dayPLSub.innerHTML = `<span class="change-badge ${Utils.getChangeClass(summary.dayPL)}">${Utils.getChangeArrow(summary.dayPL)} ${Utils.formatPercent(summary.dayPLPercent)}</span> today`;
    }

    const overallReturnEl = document.getElementById('overallReturn');
    if (overallReturnEl) {
      overallReturnEl.textContent = Utils.formatPercent(summary.totalPLPercent);
      overallReturnEl.className = 'card-value ' + Utils.getChangeClass(summary.totalPL);
    }

    const returnAmountEl = document.getElementById('returnAmount');
    if (returnAmountEl) {
      returnAmountEl.innerHTML = `${Utils.getChangeArrow(summary.totalPL)} ${Utils.formatCurrency(summary.totalPL)}`;
      returnAmountEl.className = 'card-sub ' + Utils.getChangeClass(summary.totalPL);
    }
  }

  function renderWatchlistQuiet() {
    // Re-render watchlist prices only
    const watchlist = Portfolio.getWatchlist();
    const items = document.querySelectorAll('.watchlist-item .wl-price');
    if (items.length === watchlist.length) {
      items.forEach((el, i) => {
        el.textContent = Utils.formatCurrency(watchlist[i].currentPrice);
        el.classList.add('price-updated');
        setTimeout(() => el.classList.remove('price-updated'), 600);
      });
    } else {
      renderWatchlist();
    }
  }

  // ── Refresh Everything ───────────────────────────────────────

  function refreshAll() {
    Charts.destroyAll();
    renderSummaryCards();
    renderHoldingsTable();
    renderTopMovers();
    renderWatchlist();
    renderAllocationLegend();

    requestAnimationFrame(() => {
      Charts.initPerformanceChart('performanceChart');
      Charts.initAllocationChart('allocationChart');
    });
  }

  // ── Public API ───────────────────────────────────────────────

  return {
    init,
    openTransactionModal,
    removeFromWatchlist,
    showToast,
    refreshAll
  };

})();

// ── Boot ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', App.init);
