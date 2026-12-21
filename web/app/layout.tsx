import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Onest, Source_Serif_4 } from "next/font/google";
import { LanguageProvider } from "@/lib/i18n";
import { UxModeProvider } from "@/lib/ux-mode";
import { OfflineIndicator } from "./components/pwa/OfflineIndicator";
import { PWARegister } from "./components/pwa/PWARegister";
import "./globals.css";

const onest = Onest({ subsets: ["latin"], variable: "--font-onest", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });
const serif = Source_Serif_4({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "WA-CREW", template: "%s · WA-CREW" },
  description: "Otomasi WhatsApp mandiri: siapa yang menunggu, siapa yang membalas, kontrak, dan jadwal.",
  appleWebApp: { capable: true, title: "WA-CREW", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#050c14" },
    { media: "(prefers-color-scheme: light)", color: "#edf4f7" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      data-theme="dark"
      className={`${onest.variable} ${jetbrains.variable} ${serif.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Flagship Glass Lagoon (dark) sebagai default; terapkan pilihan tema tersimpan sebelum paint pertama. */}
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: skrip statis pilihan tema
          dangerouslySetInnerHTML={{
            __html:
              'try{var t=localStorage.getItem("wac-tema");var e=t==="light"?"light":"dark";document.documentElement.dataset.theme=e;document.querySelectorAll("meta[name=theme-color]").forEach(function(m){m.content=e==="dark"?"#050c14":"#edf4f7"})}catch(e){}',
          }}
        />
      </head>
      <body>
        <LanguageProvider>
          <UxModeProvider>
            <PWARegister />
            <OfflineIndicator />
            {children}
          </UxModeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
