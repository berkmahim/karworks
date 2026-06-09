"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@clerk/nextjs";
import { fetchCreditBalance } from "@/lib/api";

interface CreditsContextValue {
  /** null until the first load resolves. */
  balance: number | null;
  /** Re-fetch the balance (call after a charged action or a coupon redeem). */
  refresh: () => void;
}

const CreditsContext = createContext<CreditsContextValue>({
  balance: null,
  refresh: () => {},
});

export function useCredits(): CreditsContextValue {
  return useContext(CreditsContext);
}

/**
 * Owns the live credit balance for the header chip + billing surfaces. Seeded
 * server-side (no flash) and refreshed on window focus so a spend made on
 * another page is reflected when the user returns. Components that charge can
 * call `refresh()` directly.
 */
export function CreditsProvider({
  initialBalance,
  children,
}: {
  initialBalance: number | null;
  children: ReactNode;
}) {
  const { getToken, isSignedIn } = useAuth();
  const [balance, setBalance] = useState<number | null>(initialBalance);

  const refresh = useCallback(async () => {
    if (!isSignedIn) return;
    const token = await getToken();
    if (!token) return;
    setBalance(await fetchCreditBalance(token));
  }, [getToken, isSignedIn]);

  useEffect(() => {
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  const value = useMemo<CreditsContextValue>(
    () => ({ balance, refresh: () => void refresh() }),
    [balance, refresh],
  );

  return (
    <CreditsContext.Provider value={value}>{children}</CreditsContext.Provider>
  );
}
