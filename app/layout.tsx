import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  title: "Macrolens",
  description: "Prends ton repas en photo, Macrolens estime les calories et les macros.",
  applicationName: "Macrolens",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Macrolens",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/api/icon?size=512",
    apple: "/api/icon?size=180",
  },
};

export const viewport: Viewport = {
  themeColor: "#12331a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={figtree.variable} suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('calsnap-theme');if(!t){t=(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){}",
          }}
        />
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
