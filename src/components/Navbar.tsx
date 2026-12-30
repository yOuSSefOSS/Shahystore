"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, X } from "lucide-react";
import { ShahyLogo } from "./ShahyLogo";
import { useStore } from "./StoreProvider";
import { dict } from "@/lib/i18n";

export function Navbar() {
  const { locale, toggleLocale, cartCount, setIsCartOpen } = useStore();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = dict[locale];

  // Hide storefront navbar inside /admin so the admin panel has its own dedicated workspace
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const navLinks = [
    { href: "/", label: t.nav.home },
    { href: "/shop", label: t.nav.shop },
    { href: "/#story", label: t.nav.story },
    { href: "/track", label: t.nav.track },
  ];

  return (
    <>
      {/* Thin, minimal sticky navbar — no announcement bar, no search */}
      <header className="sticky top-0 z-40 h-14 bg-[#FFFDFC]/90 backdrop-blur-md border-b border-[#EDD8D7]/70">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          {/* Left/Start: Mobile menu button + Logo */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-1.5 text-[#1A1617] hover:text-[#EC0D68] transition-colors"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>
            <Link
              href="/"
              className="hover:opacity-90 transition-opacity"
              aria-label="Shahy Bags Store"
            >
              <ShahyLogo variant="navbar" />
            </Link>
          </div>

          {/* Center: Minimal Navigation Links */}
          <nav className="hidden md:flex items-center gap-9">
            {navLinks.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname?.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-[13.5px] tracking-wide transition-colors relative py-1 ${
                    isActive
                      ? "text-[#EC0D68] font-semibold"
                      : "text-[#1A1617]/75 hover:text-[#EC0D68] font-medium"
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-0 h-[1.5px] bg-[#EC0D68] rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right/End: Language Toggle + Cart */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleLocale}
              className="px-2.5 py-1 text-xs font-medium rounded-full border border-[#EDD8D7] text-[#1A1617] hover:border-[#EC0D68] hover:text-[#EC0D68] transition-colors cursor-pointer"
              aria-label="Switch Language"
            >
              {locale === "ar" ? "EN" : "عربي"}
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative p-2 text-[#1A1617] hover:text-[#EC0D68] transition-colors cursor-pointer"
              aria-label={t.nav.cart}
            >
              <ShoppingBag className="w-5 h-5" strokeWidth={1.75} />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#EC0D68] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-[#1A1617]/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] h-full bg-[#FFFDFC] shadow-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#EDD8D7]">
                <ShahyLogo variant="navbar" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 text-[#1A1617] hover:text-[#EC0D68]"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-6 flex flex-col gap-4">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="text-base font-medium text-[#1A1617] hover:text-[#EC0D68] py-1.5 transition-colors"
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>
            <div className="pt-4 border-t border-[#EDD8D7] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  toggleLocale();
                  setMobileOpen(false);
                }}
                className="text-sm font-medium text-[#EC0D68]"
              >
                {locale === "ar" ? "Switch to English" : "التبديل للعربية"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
