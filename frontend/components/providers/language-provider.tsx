"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  getFallbackLocale,
  LOCALE_COOKIE_NAME,
  LOCALE_STORAGE_KEY,
  type Locale,
  type MessageKey,
  translate,
} from "@/lib/i18n";
import { localizeLegacyDom } from "@/lib/legacy-localize";

interface LanguageContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function persistLocale(locale: Locale) {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; path=/; max-age=31536000; SameSite=Lax`;
  document.documentElement.lang = locale;
  document.documentElement.dataset.locale = locale;
}

function readClientLocale(initialLocale: Locale): Locale {
  const storedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);

  if (storedLocale) {
    return getFallbackLocale(storedLocale);
  }

  return getFallbackLocale(window.navigator.language) ?? initialLocale;
}

/**
 * LanguageProvider owns the active UI locale and persists it for both client
 * components and future server-rendered localization.
 */
export function LanguageProvider({
  children,
  initialLocale,
}: {
  children: React.ReactNode;
  initialLocale: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    const clientLocale = readClientLocale(initialLocale);
    setLocaleState(clientLocale);
    persistLocale(clientLocale);
  }, [initialLocale]);

  useEffect(() => {
    const observeOptions: MutationObserverInit = {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "aria-label", "title", "alt"],
    };

    // localizeLegacyDom mutates the DOM (text + attributes). If those writes
    // were observed they'd re-fire this callback forever. So we disconnect
    // while applying, drop the records we just generated, then re-observe —
    // the standard pattern for an observer whose callback mutates its target.
    const observer = new MutationObserver(() => runLocalize());

    function runLocalize() {
      observer.disconnect();
      localizeLegacyDom(locale);
      observer.takeRecords();
      observer.observe(document.body, observeOptions);
    }

    runLocalize();

    return () => observer.disconnect();
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    persistLocale(nextLocale);
  }, []);

  const t = useCallback((key: MessageKey) => translate(locale, key), [locale]);

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t,
    }),
    [locale, setLocale, t],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }

  return context;
}
