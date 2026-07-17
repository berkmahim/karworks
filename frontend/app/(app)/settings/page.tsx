"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { motion } from "framer-motion";
import {
  Accessibility,
  Languages,
  LayoutList,
  Moon,
  Palette,
  Settings as SettingsIcon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import { useTheme } from "@/components/providers/theme-provider";
import { useLanguage } from "@/components/providers/language-provider";
import { DataPrivacyCard } from "@/components/account/data-privacy-card";
import { LOCALE_LABELS, SUPPORTED_LOCALES, type Locale } from "@/lib/i18n";
import { fetchUserProfile, updateMyProfile } from "@/lib/api";

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";
const REDUCE_MOTION_KEY = "karworks.reduceMotion";
const DENSITY_KEY = "karworks.compactDensity";
const INTERVIEW_LANGUAGE_KEY = "karworks.interviewLanguage";
const INTERVIEW_LANGUAGE_LABELS: Record<Locale, string> = {
  en: "English",
  tr: "Turkish",
};
const LOCALE_FROM_INTERVIEW_LANGUAGE: Record<string, Locale> = {
  English: "en",
  Turkish: "tr",
};
type ThemeChoice = "system" | "light" | "dark";
function readBooleanPreference(key: string) {
  return window.localStorage.getItem(key) === "true";
}
function persistBooleanPreference(key: string, value: boolean) {
  window.localStorage.setItem(key, String(value));
}

/**
 * SettingsPage centralizes user-controlled interface preferences. Preference
 * values are deliberately local-first until the backend exposes account-wide
 * settings storage.
 */
export default function SettingsPage() {
  const { locale, setLocale, t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const { getToken } = useAuth();
  const { user } = useUser();
  const [mounted, setMounted] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [compactDensity, setCompactDensity] = useState(false);
  const [interviewLanguage, setInterviewLanguage] = useState<Locale>(locale);

  useEffect(() => {
    setMounted(true);
    const reduced = readBooleanPreference(REDUCE_MOTION_KEY);
    const compact = readBooleanPreference(DENSITY_KEY);
    const storedInterviewLanguage = window.localStorage.getItem(
      INTERVIEW_LANGUAGE_KEY,
    );
    setReduceMotion(reduced);
    setCompactDensity(compact);
    setInterviewLanguage(
      storedInterviewLanguage === "tr" || storedInterviewLanguage === "en"
        ? storedInterviewLanguage
        : locale,
    );
    document.documentElement.dataset.reduceMotion = String(reduced);
    document.documentElement.dataset.density = compact
      ? "compact"
      : "comfortable";
  }, [locale]);

  useEffect(() => {
    let alive = true;
    if (!user?.id) return;
    void getToken().then(async (token) => {
      if (!token) return;
      const profile = await fetchUserProfile(user.id, token);
      const stored = profile?.interviewLanguage
        ? LOCALE_FROM_INTERVIEW_LANGUAGE[profile.interviewLanguage]
        : null;
      if (alive && stored) {
        setInterviewLanguage(stored);
        window.localStorage.setItem(INTERVIEW_LANGUAGE_KEY, stored);
      }
    });
    return () => {
      alive = false;
    };
  }, [getToken, user?.id]);

  const themeChoice = useMemo<ThemeChoice>(() => {
    if (theme === "light" || theme === "dark") {
      return theme;
    }
    return "system";
  }, [theme]);

  const updateReduceMotion = (value: boolean) => {
    setReduceMotion(value);
    persistBooleanPreference(REDUCE_MOTION_KEY, value);
    document.documentElement.dataset.reduceMotion = String(value);
  };
  const updateCompactDensity = (value: boolean) => {
    setCompactDensity(value);
    persistBooleanPreference(DENSITY_KEY, value);
    document.documentElement.dataset.density = value
      ? "compact"
      : "comfortable";
  };
  const updateInterviewLanguage = async (value: Locale) => {
    setInterviewLanguage(value);
    window.localStorage.setItem(INTERVIEW_LANGUAGE_KEY, value);
    const token = await getToken();
    if (!token) return;
    await updateMyProfile(token, {
      interviewLanguage: INTERVIEW_LANGUAGE_LABELS[value],
    });
  };

  const themeOptions = useMemo<
    Array<{ value: ThemeChoice; label: string; icon: typeof LayoutList }>
  >(
    () => [
      {
        value: "system",
        label: t("common.system"),
        icon: LayoutList,
      },
      { value: "light", label: t("common.light"), icon: Sun },
      { value: "dark", label: t("common.dark"), icon: Moon },
    ],
    [t],
  );

  return (
    <div
      className="flex flex-col gap-6"
      style={{
        ["--kw-accent" as string]: ACCENT,
        ["--kw-accent-2" as string]: ACCENT_2,
      }}
    >
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-8"
      >
        <div
          className="absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-20 blur-3xl"
          style={{
            background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_2})`,
          }}
          aria-hidden
        />
        <div className="relative flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg"
            style={{
              background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
            }}
          >
            <SettingsIcon className="h-5 w-5" style={{ color: ACCENT }} />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              {t("settings.title")}
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              <span className="kw-gradient-text">{t("settings.title")}</span>
            </h1>
          </div>
        </div>
        <p className="relative mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          {t("settings.subtitle")}
        </p>
      </motion.section>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]"
      >
        <Card className="rounded-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <Languages className="h-4 w-4" style={{ color: ACCENT }} />
              </div>
              <div>
                <CardTitle className="flex items-center gap-1">
                  {t("settings.language.title")}
                  <InfoHint content={t("settings.language.hint")} />
                </CardTitle>
                <CardDescription>
                  {t("settings.language.description")}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2">
              {SUPPORTED_LOCALES.map((supportedLocale) => (
                <button
                  key={supportedLocale}
                  type="button"
                  onClick={() => setLocale(supportedLocale)}
                  className={`rounded-lg border p-4 text-left transition-colors ${locale === supportedLocale ? "border-primary/40 bg-primary/10 text-foreground" : "border-border bg-muted/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground"}`}
                >
                  <span className="block text-sm font-semibold">
                    {LOCALE_LABELS[supportedLocale]}
                  </span>
                  <span className="mt-1 block text-xs">
                    {supportedLocale === "tr"
                      ? t("settings.language.turkishInterface")
                      : t("settings.language.englishInterface")}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {t("settings.language.current")}: {LOCALE_LABELS[locale]}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <Palette className="h-4 w-4" style={{ color: ACCENT }} />
              </div>
              <div>
                <CardTitle>{t("settings.appearance.title")}</CardTitle>
                <CardDescription>
                  {t("settings.appearance.description")}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {t("settings.appearance.theme")}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {themeOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={!mounted}
                    onClick={() => setTheme(option.value)}
                    className={`flex flex-col items-center gap-2 rounded-lg border px-3 py-4 text-xs font-semibold transition-colors ${themeChoice === option.value ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-muted/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground"}`}
                  >
                    <Icon className="h-4 w-4" /> {option.label}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <Accessibility className="h-4 w-4" style={{ color: ACCENT }} />
              </div>
              <div>
                <CardTitle>{t("settings.accessibility.title")}</CardTitle>
                <CardDescription>
                  {t("settings.accessibility.description")}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <PreferenceToggle
              checked={reduceMotion}
              description={t("settings.accessibility.reduceMotionHelp")}
              label={t("settings.accessibility.reduceMotion")}
              onChange={updateReduceMotion}
            />
            <PreferenceToggle
              checked={compactDensity}
              description={t("settings.accessibility.compactModeHelp")}
              label={t("settings.accessibility.compactMode")}
              onChange={updateCompactDensity}
            />
          </CardContent>
        </Card>
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-1">
              {t("settings.interview.title")}
              <InfoHint content={t("settings.interview.hint")} />
            </CardTitle>
            <CardDescription>
              {t("settings.interview.description")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {t("settings.interview.defaultLanguage")}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {SUPPORTED_LOCALES.map((supportedLocale) => (
                <Button
                  key={supportedLocale}
                  type="button"
                  variant={
                    interviewLanguage === supportedLocale
                      ? "default"
                      : "outline"
                  }
                  className="rounded-lg"
                  onClick={() => void updateInterviewLanguage(supportedLocale)}
                >
                  {LOCALE_LABELS[supportedLocale]}
                </Button>
              ))}
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              {t("settings.interview.defaultLanguageHelp")}
            </p>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.18 }}
      >
        <Card className="rounded-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                }}
              >
                <ShieldCheck className="h-4 w-4" style={{ color: ACCENT }} />
              </div>
              <div>
                <CardTitle>{t("settings.account.title")}</CardTitle>
                <CardDescription>
                  {t("settings.account.description")}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" className="rounded-lg" asChild>
              <Link href="/profile/setup">
                {t("settings.account.profile")}
              </Link>
            </Button>
            <Button variant="outline" className="rounded-lg" asChild>
              <Link href="/billing">{t("settings.account.billing")}</Link>
            </Button>
            <Button variant="outline" className="rounded-lg" asChild>
              <Link href="/resume-analysis">
                {t("settings.account.resume")}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.24 }}
      >
        <DataPrivacyCard />
      </motion.div>

      <p className="text-xs text-muted-foreground">{t("settings.saved")}</p>
    </div>
  );
}

function PreferenceToggle({
  checked,
  description,
  label,
  onChange,
}: {
  checked: boolean;
  description: string;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`rounded-lg border p-4 text-left transition-colors ${checked ? "border-primary/40 bg-primary/10" : "border-border bg-muted/30 hover:bg-muted/60"}`}
      aria-pressed={checked}
    >
      <span className="flex items-center justify-between gap-4">
        <span className="text-sm font-semibold text-foreground">
          {label}
        </span>
        <span
          className={`flex h-6 w-10 items-center rounded-full border p-0.5 transition-colors ${checked ? "border-primary bg-primary" : "border-border bg-background"}`}
        >
          <span
            className={`h-4.5 w-4.5 rounded-full bg-background transition-transform ${checked ? "translate-x-4" : "translate-x-0"}`}
          />
        </span>
      </span>
      <span className="mt-2 block text-xs leading-5 text-muted-foreground">
        {description}
      </span>
    </button>
  );
}
