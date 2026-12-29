import type { Metadata, Viewport } from "next";
import { Caveat, Nunito, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import { SwRegister } from "@/components/sw-register";
import { WORLD_BOOT_SCRIPT } from "@/components/world-boot";
import "./globals.css";
import "./dither-tiles.css";
import "./dither.css";
import { BASE_PATH } from "@/lib/base-path";
import { APP_NAME } from "@/lib/brand";
import { dictOf } from "@/lib/i18n";
import { LANG_BOOT_SCRIPT } from "@/lib/i18n/device";

const nunito = Nunito({ subsets: ["latin"], weight: ["600", "700", "800", "900"], variable: "--font-nunito" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-jakarta" });
const caveat = Caveat({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-caveat" });

export const metadata: Metadata = {
  title: APP_NAME,
  description: dictOf("en").meta.description,
  applicationName: APP_NAME,
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [{ url: `${BASE_PATH}/icons/icon-192.png`, sizes: "192x192", type: "image/png" }],
    apple: [{ url: `${BASE_PATH}/icons/apple-touch-icon.png`, sizes: "180x180", type: "image/png" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#15101F",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="night"
      className={`${nunito.variable} ${jakarta.variable} ${caveat.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Setzt die passende Welt (Tag/Nacht) vor dem ersten Bild, damit nichts aufblitzt. */}
        <script dangerouslySetInnerHTML={{ __html: WORLD_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
        <SwRegister />
      </body>
    </html>
  );
}
