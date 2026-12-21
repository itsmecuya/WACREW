"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type LangCode = "id" | "en" | "pt";

export const LANGUAGES: ReadonlyArray<{ code: LangCode; label: string; short: string; flag: string }> = [
  { code: "id", label: "Bahasa Indonesia", short: "ID", flag: "🇮🇩" },
  { code: "en", label: "English", short: "EN", flag: "🇬🇧" },
  { code: "pt", label: "Português", short: "PT", flag: "🇧🇷" },
];

const STORAGE_KEY = "wacrew:lang";

const DICT = {
  id: {
    nav_today: "Hari Ini",
    nav_inbox: "Masuk",
    nav_clients: "Klien",
    nav_office: "Kantor",
    nav_schedule: "Jadwal",
    nav_dashboard: "Dasbor",
    nav_search: "Cari",
    nav_notif: "Notif",
    nav_more: "Lainnya",
    nav_pinned: "Klien disematkan",
    nav_home_aria: "WACrew, beranda",
    nav_search_aria: "Cari atau buka halaman, pintasan Command K",
    status_open: "terhubung",
    status_pairing: "menghubungkan",
    status_offline: "terputus",
    menu_aria: "Akun dan menu",
    menu_signed_in: "Masuk sebagai",
    menu_search: "Cari atau buka halaman",
    menu_team: "Tim",
    menu_links: "Tautan proyek",
    menu_contacts: "Kontak",
    menu_settings: "Pengaturan",
    menu_api_tokens: "API & Token",
    menu_diagnostics: "Kesiapan & Cadangan",
    menu_language: "Bahasa",
    menu_install: "Instal aplikasi",
    menu_theme_light: "Tema terang",
    menu_theme_dark: "Tema gelap",
    menu_logout: "Keluar",
    menu_user_fallback: "Anda",
    notif_title: "Notifikasi",
    notif_mark_read: "Tandai dibaca",
    notif_close: "Tutup notifikasi",
    notif_tab_all: "Semua",
    notif_tab_msgs: "Pesan",
    notif_tab_sys: "Sistem",
    notif_browser: "Notifikasi browser",
    notif_browser_blocked: "Notifikasi diblokir di browser. Izinkan di pengaturan situs untuk mengaktifkan peringatan.",
    notif_empty: "Belum ada notifikasi terbaru",
    notif_now: "sekarang",
    notif_close_toast: "Tutup peringatan",
    cfg_nav_aria: "Bagian pengaturan",
    cfg_lang_title: "Bahasa & Tampilan",
    cfg_lang_desc: "Pilih bahasa antarmuka aplikasi. Default menggunakan Bahasa Indonesia dan langsung berlaku tanpa muat ulang.",
    cfg_lang_theme: "Tema Tampilan",
    cfg_lang_saved: "Bahasa aktif:",
    cfg_ready_title: "Kesiapan & Diagnostik Sistem",
    cfg_ready_desc: "Periksa status kolektor WhatsApp, sesi lokal, kunci API, ruang penyimpanan, serta ekspor/impor cadangan preferensi panel.",
    cfg_ready_refresh: "Periksa Ulang",
    cfg_ready_export: "Ekspor Cadangan",
    cfg_ready_import: "Impor Cadangan",
    cfg_ready_ok: "Siap",
    cfg_ready_warn: "Perlu Diatur",
    cfg_ready_fix: "Atur sekarang",
    cfg_banner_title: "API & Token belum dikonfigurasi",
    cfg_banner_desc: "Masukkan kunci API langsung dari aplikasi untuk mengaktifkan fitur AI, transkripsi suara, dan integrasi kalender.",
    cfg_banner_cta: "Buka Pengaturan API",
    cfg_banner_dismiss: "Tutup",
  },
  en: {
    nav_today: "Today",
    nav_inbox: "Inbox",
    nav_clients: "Clients",
    nav_office: "Office",
    nav_schedule: "Schedule",
    nav_dashboard: "Dashboard",
    nav_search: "Search",
    nav_notif: "Alerts",
    nav_more: "More",
    nav_pinned: "Pinned clients",
    nav_home_aria: "WACrew, home",
    nav_search_aria: "Search or jump to page, shortcut Command K",
    status_open: "connected",
    status_pairing: "connecting",
    status_offline: "offline",
    menu_aria: "Account and menu",
    menu_signed_in: "Signed in as",
    menu_search: "Search or jump to page",
    menu_team: "Team",
    menu_links: "Project links",
    menu_contacts: "Contacts",
    menu_settings: "Settings",
    menu_api_tokens: "API & Tokens",
    menu_diagnostics: "Readiness & Backup",
    menu_language: "Language",
    menu_install: "Install app",
    menu_theme_light: "Light theme",
    menu_theme_dark: "Dark theme",
    menu_logout: "Sign out",
    menu_user_fallback: "You",
    notif_title: "Notifications",
    notif_mark_read: "Mark all read",
    notif_close: "Close notifications",
    notif_tab_all: "All",
    notif_tab_msgs: "Messages",
    notif_tab_sys: "System",
    notif_browser: "Browser alerts",
    notif_browser_blocked: "Notifications are blocked in your browser. Allow them in site settings to receive alerts.",
    notif_empty: "No recent notifications yet",
    notif_now: "now",
    notif_close_toast: "Dismiss alert",
    cfg_nav_aria: "Settings sections",
    cfg_lang_title: "Language & Appearance",
    cfg_lang_desc: "Choose the interface language. Defaults to Bahasa Indonesia and applies immediately without reloading.",
    cfg_lang_theme: "Display Theme",
    cfg_lang_saved: "Active language:",
    cfg_ready_title: "System Readiness & Diagnostics",
    cfg_ready_desc: "Inspect collector status, WhatsApp session, API keys, local storage usage, and export/import panel preferences.",
    cfg_ready_refresh: "Re-check",
    cfg_ready_export: "Export Backup",
    cfg_ready_import: "Import Backup",
    cfg_ready_ok: "Ready",
    cfg_ready_warn: "Needs Setup",
    cfg_ready_fix: "Configure",
    cfg_banner_title: "API & Tokens not configured yet",
    cfg_banner_desc: "Enter your API keys directly inside the app to enable AI drafting, audio transcription, and calendar sync.",
    cfg_banner_cta: "Open API Settings",
    cfg_banner_dismiss: "Dismiss",
  },
  pt: {
    nav_today: "Hoje",
    nav_inbox: "Entrada",
    nav_clients: "Clientes",
    nav_office: "Escritório",
    nav_schedule: "Agenda",
    nav_dashboard: "Painel",
    nav_search: "Buscar",
    nav_notif: "Alertas",
    nav_more: "Mais",
    nav_pinned: "Clientes fixados",
    nav_home_aria: "WACrew, início",
    nav_search_aria: "Buscar ou abrir página, atalho Command K",
    status_open: "conectado",
    status_pairing: "conectando",
    status_offline: "desconectado",
    menu_aria: "Conta e menu",
    menu_signed_in: "Conectado como",
    menu_search: "Buscar ou abrir página",
    menu_team: "Equipe",
    menu_links: "Links de projetos",
    menu_contacts: "Contatos",
    menu_settings: "Configurações",
    menu_api_tokens: "API e Tokens",
    menu_diagnostics: "Diagnóstico e Backup",
    menu_language: "Idioma",
    menu_install: "Instalar aplicativo",
    menu_theme_light: "Tema claro",
    menu_theme_dark: "Tema escuro",
    menu_logout: "Sair",
    menu_user_fallback: "Você",
    notif_title: "Notificações",
    notif_mark_read: "Marcar lidas",
    notif_close: "Fechar notificações",
    notif_tab_all: "Todas",
    notif_tab_msgs: "Mensagens",
    notif_tab_sys: "Sistema",
    notif_browser: "Alertas do navegador",
    notif_browser_blocked: "Notificações bloqueadas no navegador. Permita nas configurações do site para receber alertas.",
    notif_empty: "Nenhuma notificação recente",
    notif_now: "agora",
    notif_close_toast: "Fechar aviso",
    cfg_nav_aria: "Seções de configurações",
    cfg_lang_title: "Idioma e Aparência",
    cfg_lang_desc: "Escolha o idioma da interface. O padrão é Bahasa Indonesia e aplica imediatamente sem recarregar.",
    cfg_lang_theme: "Tema de Exibição",
    cfg_lang_saved: "Idioma ativo:",
    cfg_ready_title: "Diagnóstico e Backup do Sistema",
    cfg_ready_desc: "Verifique coletor, sessão do WhatsApp, chaves de API, armazenamento local e exporte/importe preferências.",
    cfg_ready_refresh: "Verificar novamente",
    cfg_ready_export: "Exportar Backup",
    cfg_ready_import: "Importar Backup",
    cfg_ready_ok: "Pronto",
    cfg_ready_warn: "Configurar",
    cfg_ready_fix: "Ajustar agora",
    cfg_banner_title: "API e Tokens ainda não configurados",
    cfg_banner_desc: "Insira suas chaves de API diretamente no app para ativar IA, transcrição de áudio e calendário.",
    cfg_banner_cta: "Abrir Configurações de API",
    cfg_banner_dismiss: "Fechar",
  },
} as const;

export type I18nKey = keyof (typeof DICT)["id"];

interface I18nContextValue {
  lang: LangCode;
  setLang: (code: LangCode) => void;
  t: (key: I18nKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "id",
  setLang: () => {},
  t: (key) => DICT.id[key],
});

export function isValidLang(value: unknown): value is LangCode {
  return value === "id" || value === "en" || value === "pt";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>("id");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isValidLang(saved)) {
        setLangState(saved);
        document.documentElement.lang = saved;
      } else {
        document.documentElement.lang = "id";
      }
    } catch {
      document.documentElement.lang = "id";
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && isValidLang(e.newValue)) {
        setLangState(e.newValue);
        document.documentElement.lang = e.newValue;
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLang = useCallback((code: LangCode) => {
    setLangState(code);
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
      document.documentElement.lang = code;
    } catch {
      // Abaikan bila localStorage tidak tersedia
    }
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      t: (key: I18nKey) => DICT[lang][key] ?? DICT.id[key],
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
