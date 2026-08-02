// ============================================================
// StockVault — Utility Functions
// ============================================================

const Utils = (() => {

  /**
   * Format a number as Indian Rupee currency
   * e.g. 123456.78 → "₹1,23,456.78"
   */
  function formatCurrency(amount) {
    if (amount == null || isNaN(amount)) return '₹0.00';
    const sign = amount < 0 ? '-' : '';
    const abs = Math.abs(amount);
    const [intPart, decPart] = abs.toFixed(2).split('.');
    // Indian number system: last 3 digits, then groups of 2
    let formatted = '';
    if (intPart.length <= 3) {
      formatted = intPart;
    } else {
      const last3 = intPart.slice(-3);
      let remaining = intPart.slice(0, -3);
      const groups = [];
      while (remaining.length > 2) {
        groups.unshift(remaining.slice(-2));
        remaining = remaining.slice(0, -2);
      }
      if (remaining.length > 0) groups.unshift(remaining);
      formatted = groups.join(',') + ',' + last3;
    }
    return sign + '₹' + formatted + '.' + decPart;
  }

  /**
   * Format a compact currency (e.g. 1.2L, 15.3Cr)
   */
  function formatCurrencyCompact(amount) {
    const abs = Math.abs(amount);
    const sign = amount < 0 ? '-' : '';
    if (abs >= 1e7) return sign + '₹' + (abs / 1e7).toFixed(2) + ' Cr';
    if (abs >= 1e5) return sign + '₹' + (abs / 1e5).toFixed(2) + ' L';
    if (abs >= 1e3) return sign + '₹' + (abs / 1e3).toFixed(2) + ' K';
    return sign + '₹' + abs.toFixed(2);
  }

  /**
   * Format percentage with sign
   * e.g. 12.345 → "+12.35%"
   */
  function formatPercent(value) {
    if (value == null || isNaN(value)) return '0.00%';
    const sign = value > 0 ? '+' : '';
    return sign + value.toFixed(2) + '%';
  }

  /**
   * Format a number with commas (Indian system)
   */
  function formatNumber(value) {
    if (value == null || isNaN(value)) return '0';
    return value.toLocaleString('en-IN');
  }

  /**
   * Animate a count-up effect on an element
   */
  function animateCount(element, start, end, duration = 1200, formatter = formatCurrency) {
    const startTime = performance.now();
    const diff = end - start;

    function step(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = start + diff * eased;
      element.textContent = formatter(current);
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  }

  /**
   * Format a date nicely
   */
  function formatDate(date, style = 'medium') {
    const d = new Date(date);
    const options = {
      short: { day: '2-digit', month: 'short' },
      medium: { day: '2-digit', month: 'short', year: 'numeric' },
      long: { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' },
      time: { hour: '2-digit', minute: '2-digit', hour12: true },
      full: { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }
    };
    return d.toLocaleDateString('en-IN', options[style] || options.medium);
  }

  /**
   * Format time (HH:MM:SS AM/PM)
   */
  function formatTime(date) {
    return new Date(date).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }

  /**
   * Get CSS class based on value (positive/negative)
   */
  function getChangeClass(value) {
    if (value > 0) return 'positive';
    if (value < 0) return 'negative';
    return 'neutral';
  }

  /**
   * Get arrow icon based on value
   */
  function getChangeArrow(value) {
    if (value > 0) return '▲';
    if (value < 0) return '▼';
    return '●';
  }

  /**
   * Debounce a function
   */
  function debounce(fn, delay = 300) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  /**
   * Generate a random number between min and max
   */
  function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
  }

  /**
   * Simulate a price movement (random walk with drift)
   */
  function simulatePriceChange(price, volatility = 0.02) {
    const change = price * volatility * (Math.random() - 0.48); // slight upward bias
    return Math.round((price + change) * 100) / 100;
  }

  /**
   * Generate historical price data for a stock
   */
  function generateHistoricalPrices(currentPrice, days = 365) {
    const prices = [];
    let price = currentPrice * (1 - Math.random() * 0.3); // start 0-30% lower
    const now = new Date();

    for (let i = days; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      // Skip weekends
      if (date.getDay() === 0 || date.getDay() === 6) continue;

      price = simulatePriceChange(price, 0.015);
      if (price < currentPrice * 0.5) price = currentPrice * 0.55;
      if (price > currentPrice * 1.5) price = currentPrice * 1.45;

      prices.push({
        date: date.toISOString().split('T')[0],
        close: Math.round(price * 100) / 100
      });
    }
    // Ensure last price matches current
    if (prices.length > 0) {
      prices[prices.length - 1].close = currentPrice;
    }
    return prices;
  }

  /**
   * Check if Indian market is open (9:15 AM - 3:30 PM IST, Mon-Fri)
   */
  function isMarketOpen() {
    const now = new Date();
    const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const day = ist.getDay();
    const hours = ist.getHours();
    const minutes = ist.getMinutes();
    const totalMinutes = hours * 60 + minutes;

    if (day === 0 || day === 6) return false; // Weekend
    if (totalMinutes >= 555 && totalMinutes <= 930) return true; // 9:15 AM to 3:30 PM
    return false;
  }

  /**
   * Create a unique ID
   */
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  return {
    formatCurrency,
    formatCurrencyCompact,
    formatPercent,
    formatNumber,
    animateCount,
    formatDate,
    formatTime,
    getChangeClass,
    getChangeArrow,
    debounce,
    randomBetween,
    simulatePriceChange,
    generateHistoricalPrices,
    generateId,
    isMarketOpen
  };

})();
