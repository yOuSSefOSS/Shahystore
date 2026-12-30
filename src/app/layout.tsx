import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/components/StoreProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CartDrawer } from "@/components/CartDrawer";
import { getGovernorates, getStoreSettings } from "@/lib/store-data";

export const metadata: Metadata = {
  title: "Shahy Bags Store | Curated Handbags",
  description:
    "Curated women's handbags crafted for everyday elegance — Shahy Bags Store. شنط نسائية مختارة بذوق عصري ولمسة أنثوية مميزة.",
  icons: {
    icon: "/brand/shahy-logo-mark.svg",
  },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, governorates] = await Promise.all([
    getStoreSettings(),
    getGovernorates(),
  ]);

  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Alexandria:wght@400;500;600;700&family=DM+Sans:opsz,wght@9..40,500;9..40,600;9..40,700;9..40,800&family=Playfair+Display:wght@700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="min-h-screen flex flex-col bg-[#FFFDFC] text-[#1A1617]"
        suppressHydrationWarning
      >
        <StoreProvider
          initialSettings={settings}
          initialGovernorates={governorates.filter((g) => g.active)}
        >
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <CartDrawer />
        </StoreProvider>
      </body>
    </html>
  );
}
