import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { cookies } from "next/headers";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { LanguageProvider } from "@/components/providers/language-provider";
import { RealtimeProvider } from "@/components/providers/realtime-provider";
import { getFallbackLocale, LOCALE_COOKIE_NAME } from "@/lib/i18n";
import {
  isThemeChoice,
  THEME_BOOTSTRAP_SCRIPT,
  THEME_COOKIE_NAME,
} from "@/lib/theme";
import "./globals.css";
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
export const metadata: Metadata = {
  title: "AI Interview Platform",
  description: "AI-assisted technical interviews for candidates and recruiters",
};
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const initialLocale = getFallbackLocale(
    cookieStore.get(LOCALE_COOKIE_NAME)?.value,
  );
  const cookieTheme = cookieStore.get(THEME_COOKIE_NAME)?.value;
  const initialTheme = isThemeChoice(cookieTheme) ? cookieTheme : "system";
  const initialResolvedClass = initialTheme === "dark" ? " dark" : "";

  return (
    <ClerkProvider>
      <html
        lang={initialLocale}
        className={`${geistSans.variable} ${geistMono.variable}${initialResolvedClass}`}
        data-theme={initialTheme}
        suppressHydrationWarning
      >
        <head>
          <script
            dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }}
          />
        </head>
        <body
          className="min-h-screen bg-background font-sans antialiased"
          suppressHydrationWarning
        >
          <LanguageProvider initialLocale={initialLocale}>
            <ThemeProvider>
              <RealtimeProvider>{children}</RealtimeProvider>
            </ThemeProvider>
          </LanguageProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
