"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Instagram, Lock, Mail, MessageCircle, Phone } from "lucide-react";
import { ShahyLogo } from "./ShahyLogo";
import { useStore } from "./StoreProvider";
import { dict } from "@/lib/i18n";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp";

export function Footer() {
  const { locale, settings } = useStore();
  const pathname = usePathname();
  const t = dict[locale];

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const cleanWhatsapp = normalizeWhatsAppPhone(settings.whatsapp_number);

  return (
    <footer className="bg-[#1A1617] text-[#F6E2E1] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-3 gap-10">
        {/* Brand */}
        <div className="space-y-4">
          <ShahyLogo variant="full" dark />
          <p className="text-sm text-[#F6E2E1]/70 max-w-xs leading-relaxed">
            {t.footer.tagline}
          </p>
        </div>

        {/* Quick Links */}
        <div>
          <h4 className="eyebrow text-[#EC0D68] mb-4">
            {t.footer.quickLinks}
          </h4>
          <ul className="space-y-2.5 text-sm text-[#F6E2E1]/80">
            <li>
              <Link href="/" className="hover:text-white transition-colors">
                {t.nav.home}
              </Link>
            </li>
            <li>
              <Link href="/shop" className="hover:text-white transition-colors">
                {t.nav.shop}
              </Link>
            </li>
            <li>
              <Link
                href="/#story"
                className="hover:text-white transition-colors"
              >
                {t.nav.story}
              </Link>
            </li>
            <li>
              <Link href="/track" className="hover:text-white transition-colors">
                {t.nav.track}
              </Link>
            </li>
          </ul>
        </div>

        {/* Dynamic Contact Links (populated when owner adds them in Admin) */}
        <div>
          <h4 className="eyebrow text-[#EC0D68] mb-4">
            {t.footer.contactUs}
          </h4>
          <div className="space-y-2.5 text-sm text-[#F6E2E1]/80">
            {settings.instagram_url && (
              <a
                href={
                  settings.instagram_url.startsWith("http")
                    ? settings.instagram_url
                    : `https://instagram.com/${settings.instagram_url.replace(/^@/, "")}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-white transition-colors"
              >
                <Instagram className="w-4 h-4 text-[#EC0D68]" />
                <span>{t.footer.followInstagram}</span>
              </a>
            )}
            {cleanWhatsapp && (
              <a
                href={`https://wa.me/${cleanWhatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#EC0D68]" />
                <span>{t.footer.chatWhatsapp}</span>
              </a>
            )}
            {settings.phone_number && (
              <a
                href={`tel:${settings.phone_number}`}
                className="flex items-center gap-2.5 hover:text-white transition-colors"
              >
                <Phone className="w-4 h-4 text-[#EC0D68]" />
                <span dir="ltr">{settings.phone_number}</span>
              </a>
            )}
            {settings.email && (
              <a
                href={`mailto:${settings.email}`}
                className="flex items-center gap-2.5 hover:text-white transition-colors"
              >
                <Mail className="w-4 h-4 text-[#EC0D68]" />
                <span>{settings.email}</span>
              </a>
            )}
            {!settings.instagram_url &&
              !cleanWhatsapp &&
              !settings.phone_number &&
              !settings.email && (
                <p className="text-xs text-[#F6E2E1]/50">
                  {locale === "ar"
                    ? "بيانات التواصل قابلة للتعديل من لوحة التحكم."
                    : "Contact links can be added anytime from the Admin Panel."}
                </p>
              )}
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#F6E2E1]/55">
          <span>
            © {new Date().getFullYear()} Shahy Bags Store — {t.footer.rights}
          </span>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 hover:text-[#F6E2E1] transition-colors"
          >
            <Lock className="w-3 h-3" />
            <span>{t.nav.admin}</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
