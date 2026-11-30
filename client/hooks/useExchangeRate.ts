import { useState, useEffect } from "react";

const CACHE_TTL_MS = 30 * 60 * 1000;

interface CachedRate {
  rate: number;
  lastUpdated: string;
  fetchedAt: number;
}

let cachedRate: CachedRate | null = null;
let inflightPromise: Promise<CachedRate> | null = null;

async function fetchSharedExchangeRate(): Promise<CachedRate> {
  if (cachedRate && Date.now() - cachedRate.fetchedAt < CACHE_TTL_MS) {
    return cachedRate;
  }
  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    try {
      const response = await fetch("https://open.er-api.com/v6/latest/USD");
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: Failed to fetch exchange rate`);
      }
      const data = await response.json();
      if (data.result !== "success") {
        throw new Error(`API error: ${data.result}`);
      }
      const mxnRate = data.rates?.MXN;
      if (!mxnRate || typeof mxnRate !== "number") {
        throw new Error(`Invalid MXN rate in response: ${mxnRate}`);
      }
      const next: CachedRate = {
        rate: Math.round(mxnRate * 100) / 100,
        lastUpdated: new Date().toLocaleDateString(),
        fetchedAt: Date.now(),
      };
      cachedRate = next;
      return next;
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

export const useExchangeRate = () => {
  const [exchangeRate, setExchangeRate] = useState<number>(cachedRate?.rate ?? 20);
  const [loading, setLoading] = useState(!cachedRate);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(cachedRate?.lastUpdated ?? null);

  useEffect(() => {
    let mounted = true;

    const loadRate = async () => {
      try {
        const result = await fetchSharedExchangeRate();
        if (!mounted) return;
        setExchangeRate(result.rate);
        setLastUpdated(result.lastUpdated);
        setError(null);
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : "Unknown error");
        setExchangeRate(cachedRate?.rate ?? 20);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadRate();

    const interval = setInterval(loadRate, CACHE_TTL_MS);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return { exchangeRate, loading, error, lastUpdated };
};
