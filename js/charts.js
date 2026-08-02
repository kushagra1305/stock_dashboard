// ============================================================
// StockVault — Chart Rendering (Chart.js)
// ============================================================

const Charts = (() => {

  let performanceChart = null;
  let allocationChart = null;
  const sparklineCharts = new Map();

  // ── Chart.js Global Defaults ─────────────────────────────────

  function setDefaults() {
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(17, 24, 39, 0.95)';
    Chart.defaults.plugins.tooltip.borderColor = 'rgba(255, 255, 255, 0.1)';
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.titleFont = { size: 13, weight: '600' };
    Chart.defaults.plugins.tooltip.bodyFont = { size: 12 };
    Chart.defaults.plugins.tooltip.displayColors = false;
  }

  // Sector colors — curated palette
  const SECTOR_COLORS = [
    '#00d4ff', // Cyan
    '#818cf8', // Indigo
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#ef4444', // Red
    '#ec4899', // Pink
    '#8b5cf6', // Violet
    '#06b6d4', // Teal
    '#f97316', // Orange
    '#14b8a6', // Teal
    '#6366f1', // Indigo alt
    '#a855f7', // Purple
  ];

  // ── Performance Chart (Line / Area) ──────────────────────────

  function initPerformanceChart(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const data = Portfolio.getHistoricalValue('1Y');

    // Gradient fill
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, 'rgba(0, 212, 255, 0.2)');
    gradient.addColorStop(0.5, 'rgba(0, 212, 255, 0.05)');
    gradient.addColorStop(1, 'rgba(0, 212, 255, 0)');

    performanceChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.map(d => d.date),
        datasets: [{
          label: 'Portfolio Value',
          data: data.map(d => d.value),
          borderColor: '#00d4ff',
          borderWidth: 2,
          backgroundColor: gradient,
          fill: true,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 6,
          pointHoverBackgroundColor: '#00d4ff',
          pointHoverBorderColor: '#ffffff',
          pointHoverBorderWidth: 2,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: function (items) {
                if (items.length > 0) {
                  const date = new Date(items[0].label);
                  return Utils.formatDate(date, 'long');
                }
                return '';
              },
              label: function (context) {
                return 'Portfolio: ' + Utils.formatCurrency(context.parsed.y);
              }
            }
          }
        },
        scales: {
          x: {
            grid: {
              display: false,
              drawBorder: false
            },
            ticks: {
              maxTicksLimit: 8,
              font: { size: 11 },
              callback: function (value, index) {
                const label = this.getLabelForValue(value);
                const d = new Date(label);
                return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
              }
            },
            border: { display: false }
          },
          y: {
            position: 'right',
            grid: {
              color: 'rgba(255, 255, 255, 0.04)',
              drawBorder: false
            },
            ticks: {
              font: { size: 11 },
              callback: function (value) {
                return Utils.formatCurrencyCompact(value);
              }
            },
            border: { display: false }
          }
        }
      }
    });
  }

  function updatePerformanceChart(timeframe) {
    if (!performanceChart) return;

    const data = Portfolio.getHistoricalValue(timeframe);
    const canvas = performanceChart.canvas;
    const ctx = canvas.getContext('2d');

    // Determine color based on trend
    const firstVal = data.length > 0 ? data[0].value : 0;
    const lastVal = data.length > 0 ? data[data.length - 1].value : 0;
    const isPositive = lastVal >= firstVal;
    const lineColor = isPositive ? '#10b981' : '#ef4444';
    const fillColorTop = isPositive ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)';
    const fillColorMid = isPositive ? 'rgba(16, 185, 129, 0.05)' : 'rgba(239, 68, 68, 0.05)';

    // New gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, fillColorTop);
    gradient.addColorStop(0.5, fillColorMid);
    gradient.addColorStop(1, 'transparent');

    performanceChart.data.labels = data.map(d => d.date);
    performanceChart.data.datasets[0].data = data.map(d => d.value);
    performanceChart.data.datasets[0].borderColor = lineColor;
    performanceChart.data.datasets[0].backgroundColor = gradient;
    performanceChart.data.datasets[0].pointHoverBackgroundColor = lineColor;

    performanceChart.update('none');
  }

  // ── Allocation Donut Chart ───────────────────────────────────

  function initAllocationChart(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const allocation = Portfolio.getSectorAllocation();

    allocationChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: allocation.map(a => a.sector),
        datasets: [{
          data: allocation.map(a => a.value),
          backgroundColor: SECTOR_COLORS.slice(0, allocation.length),
          borderColor: '#0a0e17',
          borderWidth: 3,
          hoverBorderColor: '#1a2035',
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (context) {
                const value = Utils.formatCurrency(context.parsed);
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const pct = ((context.parsed / total) * 100).toFixed(1);
                return `${context.label}: ${value} (${pct}%)`;
              }
            }
          }
        }
      }
    });
  }

  function updateAllocationChart() {
    if (!allocationChart) return;

    const allocation = Portfolio.getSectorAllocation();
    allocationChart.data.labels = allocation.map(a => a.sector);
    allocationChart.data.datasets[0].data = allocation.map(a => a.value);
    allocationChart.data.datasets[0].backgroundColor = SECTOR_COLORS.slice(0, allocation.length);
    allocationChart.update('none');
  }

  // ── Sparkline Charts ─────────────────────────────────────────

  function createSparkline(canvasId, prices, isPositive) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    // Destroy existing
    if (sparklineCharts.has(canvasId)) {
      sparklineCharts.get(canvasId).destroy();
    }

    const ctx = canvas.getContext('2d');
    const color = isPositive ? '#10b981' : '#ef4444';

    const chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: prices.map((_, i) => i),
        datasets: [{
          data: prices,
          borderColor: color,
          borderWidth: 1.5,
          tension: 0.4,
          pointRadius: 0,
          fill: false
        }]
      },
      options: {
        responsive: false,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false }
        },
        scales: {
          x: { display: false },
          y: { display: false }
        },
        animation: {
          duration: 800
        }
      }
    });

    sparklineCharts.set(canvasId, chart);
  }

  // ── Get Sparkline Data ───────────────────────────────────────

  function getSparklineData(historicalPrices, days = 30) {
    if (!historicalPrices || historicalPrices.length === 0) return [];
    const sliced = historicalPrices.slice(-days);
    return sliced.map(p => p.close);
  }

  // ── Get Sector Colors ───────────────────────────────────────

  function getSectorColors() {
    return SECTOR_COLORS;
  }

  // ── Destroy All Charts ───────────────────────────────────────

  function destroyAll() {
    if (performanceChart) { performanceChart.destroy(); performanceChart = null; }
    if (allocationChart) { allocationChart.destroy(); allocationChart = null; }
    sparklineCharts.forEach(chart => chart.destroy());
    sparklineCharts.clear();
  }

  return {
    setDefaults,
    initPerformanceChart,
    updatePerformanceChart,
    initAllocationChart,
    updateAllocationChart,
    createSparkline,
    getSparklineData,
    getSectorColors,
    destroyAll
  };

})();
