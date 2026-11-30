import { useState, useEffect } from "react";

export const useExchangeRate = () => {
  const [exchangeRate, setExchangeRate] = useState<number>(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  useEffect(() => {
    const fetchExchangeRate = async () => {
      try {
        setLoading(true);

        const response = await fetch("https://open.er-api.com/v6/latest/USD", {
          cache: "no-store",
        });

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

        setExchangeRate(Math.round(mxnRate * 100) / 100);
        setLastUpdated(new Date().toLocaleDateString());
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
        setExchangeRate(20);
      } finally {
        setLoading(false);
      }
    };

    fetchExchangeRate();

    const interval = setInterval(fetchExchangeRate, 24 * 60 * 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  return { exchangeRate, loading, error, lastUpdated };
};
