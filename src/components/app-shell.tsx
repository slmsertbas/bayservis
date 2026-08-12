"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  CircleHelp,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  UsersRound,
  X,
} from "lucide-react";
import { BayServisLogo } from "@/components/brand";
import { Button } from "@/components/ui";
import { useDemo } from "@/state/demo-provider";
import { usePathname } from "next/navigation";

const mainNavigation = [
  { href: "/dashboard", label: "Genel Bakış", icon: LayoutDashboard },
  { href: "/calendar", label: "Takvim", icon: CalendarDays },
  { href: "/work-orders", label: "İş Emirleri", icon: ClipboardList },
  { href: "/customers", label: "Müşteriler", icon: UsersRound },
  { href: "/invoices", label: "Faturalar", icon: FileText },
];

const secondaryNavigation = [
  { href: "/settings", label: "Ayarlar", icon: Settings },
];

function isCurrent(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
}

function Navigation({ collapsed, onNavigate, onHelp }: { collapsed: boolean; onNavigate?: () => void; onHelp?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="shell-nav" aria-label="Ana menü">
      <div className="shell-nav__group">
        {mainNavigation.map((item) => {
          const Icon = item.icon;
          const active = isCurrent(pathname, item.href);
          return (
            <Link key={item.href} href={item.href} className={`shell-nav__item ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined} aria-label={item.label} title={item.label} data-tooltip={item.label} onClick={onNavigate}>
              <Icon size={18} aria-hidden="true" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </div>
      <div className="shell-nav__group shell-nav__group--bottom">
        {secondaryNavigation.map((item) => {
          const Icon = item.icon;
          const active = isCurrent(pathname, item.href);
          return (
            <Link key={item.href} href={item.href} className={`shell-nav__item ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined} aria-label={item.label} title={item.label} data-tooltip={item.label} onClick={onNavigate}>
              <Icon size={18} aria-hidden="true" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
        <button type="button" className="shell-nav__item" aria-label="Yardım" title="Yardım" data-tooltip="Yardım" onClick={() => { onHelp?.(); onNavigate?.(); }}>
          <CircleHelp size={18} aria-hidden="true" />
          {!collapsed && <span>Yardım</span>}
        </button>
      </div>
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [session, setSession] = useState<{ authenticated: boolean; configured: boolean } | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const { notify } = useDemo();
  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    window.setTimeout(() => menuButtonRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" }).then((response) => response.json()).then((value: { authenticated: boolean; configured: boolean }) => {
      if (active) setSession(value);
    }).catch(() => {
      if (active) setSession({ authenticated: false, configured: false });
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [closeDrawer, drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    const backgroundNodes = [
      document.querySelector<HTMLElement>(".desktop-sidebar"),
      document.querySelector<HTMLElement>(".app-shell__content"),
    ].filter((node): node is HTMLElement => Boolean(node));
    const previousAttributes = backgroundNodes.map((node) => ({
      node,
      inert: node.getAttribute("inert"),
      ariaHidden: node.getAttribute("aria-hidden"),
    }));
    const focusableSelector = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = Array.from(drawerRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? []);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.body.style.overflow = "hidden";
    backgroundNodes.forEach((node) => {
      node.setAttribute("inert", "");
      node.setAttribute("aria-hidden", "true");
    });
    window.addEventListener("keydown", trapFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      previousAttributes.forEach(({ node, inert, ariaHidden }) => {
        if (inert === null) node.removeAttribute("inert"); else node.setAttribute("inert", inert);
        if (ariaHidden === null) node.removeAttribute("aria-hidden"); else node.setAttribute("aria-hidden", ariaHidden);
      });
      window.removeEventListener("keydown", trapFocus);
    };
  }, [drawerOpen]);

  return (
    <div className={`app-shell ${collapsed ? "app-shell--collapsed" : ""}`}>
      <a className="skip-link" href="#main-content">Ana içeriğe geç</a>
      <aside className="desktop-sidebar">
        <div className="desktop-sidebar__top">
          <BayServisLogo href="/dashboard" compact={collapsed} />
          <button type="button" className="icon-button icon-button--quiet sidebar-toggle" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Menüyü genişlet" : "Menüyü daralt"}>
            {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
          </button>
        </div>
        <Navigation collapsed={collapsed} onHelp={() => notify("Yardım merkezi hazırlık aşamasında.", "info")} />
        <div className="sidebar-account">
          <span className="avatar">{session?.authenticated ? "BS" : "?"}</span>
          {!collapsed && <span><strong>{session?.authenticated ? "Servis hesabı" : "Giriş gerekli"}</strong><small>{session?.authenticated ? "Oturum açık" : "API yapılandırılmalı"}</small></span>}
        </div>
      </aside>

      <div className="app-shell__content">
        <header className="app-header">
          <button ref={menuButtonRef} type="button" className="icon-button icon-button--quiet mobile-menu-button" onClick={() => setDrawerOpen(true)} aria-label="Menüyü aç" aria-expanded={drawerOpen} aria-controls="mobile-navigation">
            <Menu size={21} aria-hidden="true" />
          </button>
          <form className="global-search" onSubmit={(event) => { event.preventDefault(); notify("Arama, mevcut demo kayıtlarında yakında kullanılabilecek.", "info"); }}>
            <Search size={17} aria-hidden="true" />
            <input type="search" aria-label="Genel arama" placeholder="Müşteri, araç, plaka veya iş emri ara..." />
          </form>
          <Button compact className="new-order-button" aria-label="Yeni iş emri oluştur" title="Yeni iş emri oluştur" onClick={() => notify("Yeni İş Emri oluşturma formu ilk canlı akışın sonraki adımıdır.", "info")}><Plus size={17} aria-hidden="true" /><span>Yeni İş Emri</span></Button>
        </header>
        <main id="main-content" className="app-main">{children}</main>
      </div>

      {drawerOpen && (
        <div className="mobile-drawer-layer">
          <button type="button" className="mobile-drawer-layer__backdrop" aria-label="Menüyü kapat" tabIndex={-1} onClick={closeDrawer} />
          <aside ref={drawerRef} id="mobile-navigation" className="mobile-drawer" role="dialog" aria-modal="true" aria-label="Mobil menü">
            <div className="mobile-drawer__top">
              <BayServisLogo href="/dashboard" onClick={closeDrawer} />
              <button type="button" className="icon-button icon-button--quiet" data-drawer-close onClick={closeDrawer} aria-label="Menüyü kapat" autoFocus><X size={20} aria-hidden="true" /></button>
            </div>
            <Navigation collapsed={false} onNavigate={closeDrawer} onHelp={() => notify("Yardım merkezi hazırlık aşamasında.", "info")} />
            <div className="sidebar-account"><span className="avatar">{session?.authenticated ? "BS" : "?"}</span><span><strong>{session?.authenticated ? "Servis hesabı" : "Giriş gerekli"}</strong><small>{session?.authenticated ? "Oturum açık" : "API yapılandırılmalı"}</small></span></div>
          </aside>
        </div>
      )}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: string }) {
  return <Link href={href} className="back-link"><ChevronLeft size={16} aria-hidden="true" />{children}</Link>;
}
