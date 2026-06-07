export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StrategyConfig {
  rsiPeriod: number;
  rsiOverbought: number;
  rsiOversold: number;
  atrPeriod: number;
  timeframe: string;
}

export interface TradeSignal {
  action: 'CALL' | 'PUT' | 'WAIT';
  reason: string;
  price: number;
  expirySeconds: number;
}

export function calculateRSI(candles: Candle[], period: number = 14): number[] {
  const rsi: number[] = [];
  if (candles.length <= period) return rsi;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff > 0) gains += diff;
    else losses -= diff;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;
  rsi[period] = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    rsi[i] = avgLoss === 0 ? 100 : 100 - (100 / (1 + avgGain / avgLoss));
  }
  return rsi;
}

export function calculateATR(candles: Candle[], period: number = 14): number[] {
  const atr: number[] = [];
  if (candles.length <= period) return atr;

  let trSum = 0;
  const trs: number[] = [];

  for (let i = 1; i < candles.length; i++) {
    const highLow = candles[i].high - candles[i].low;
    const highClose = Math.abs(candles[i].high - candles[i - 1].close);
    const lowClose = Math.abs(candles[i].low - candles[i - 1].close);
    const tr = Math.max(highLow, highClose, lowClose);
    trs.push(tr);
  }

  for (let i = 0; i < period; i++) {
    trSum += trs[i];
  }
  atr[period] = trSum / period;

  for (let i = period + 1; i < candles.length; i++) {
    atr[i] = (atr[i - 1] * (period - 1) + trs[i - 1]) / period;
  }
  return atr;
}

export function calculateSupportResistance(candles: Candle[], period: number = 20): { support: number; resistance: number } {
  let highest = -Infinity;
  let lowest = Infinity;
  const recentCandles = candles.slice(-period);
  for (const candle of recentCandles) {
    if (candle.high > highest) highest = candle.high;
    if (candle.low < lowest) lowest = candle.low;
  }
  return { support: lowest, resistance: highest };
}

export function evaluateMarket(candles: Candle[], config: StrategyConfig): TradeSignal {
  if (candles.length < 50) {
    return { action: 'WAIT', reason: 'Insufficient price historical ticks.', price: 0, expirySeconds: 15 };
  }

  const latestCandle = candles[candles.length - 1];
  const rsiValues = calculateRSI(candles, config.rsiPeriod);
  const atrValues = calculateATR(candles, config.atrPeriod);
  const { support, resistance } = calculateSupportResistance(candles, 20);

  const currentRsi = rsiValues[rsiValues.length - 1] || 50;
  const currentAtr = atrValues[atrValues.length - 1] || 0.0001;
  const currentPrice = latestCandle.close;

  const avgVolume = candles.slice(-10).reduce((sum, c) => sum + c.volume, 0) / 10;
  const isVolBreakout = latestCandle.volume > avgVolume * 2.5;

  // Check for Over-The-Counter synthetic breakout anomalies
  if (currentPrice >= resistance) {
    if (isVolBreakout) {
      return { action: 'WAIT', reason: 'Abnormal volume surge. Blocking breakout stop hunt.', price: currentPrice, expirySeconds: 15 };
    }
    if (currentRsi >= config.rsiOverbought) {
      return { action: 'PUT', reason: 'Price resistance rejection with RSI overbought confirmation.', price: currentPrice, expirySeconds: 15 };
    }
  }

  if (currentPrice <= support) {
    if (isVolBreakout) {
      return { action: 'WAIT', reason: 'Extreme synthetic volume spike detected. Suspended trade.', price: currentPrice, expirySeconds: 15 };
    }
    if (currentRsi <= config.rsiOversold) {
      return { action: 'CALL', reason: 'Price support bounce verified with oversold RSI state.', price: currentPrice, expirySeconds: 15 };
    }
  }

  return { action: 'WAIT', reason: `No divergence. Price: ${currentPrice.toFixed(4)}, RSI: ${currentRsi.toFixed(1)}`, price: currentPrice, expirySeconds: 15 };
}