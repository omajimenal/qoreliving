'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Download, Share2, PlusSquare, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaInstallPrompt() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(true);
  const [showIosGuide, setShowIosGuide] = useState(false);

  // Exclusivo para Caseta de Seguridad y Casa Club
  const isTargetRoute =
    pathname.startsWith('/seguridad') ||
    pathname.startsWith('/clubhouse') ||
    pathname.startsWith('/guardia');

  useEffect(() => {
    // 1. Validar si ya está en modo standalone PWA
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    // 2. Validar si el usuario ya descartó el banner previamente
    const savedDismiss = localStorage.getItem('qore_pwa_install_dismissed');
    setDismissed(Boolean(savedDismiss));

    // 3. Detectar iOS Safari
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice =
      /iphone|ipad|ipod/.test(userAgent) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIos(isIosDevice);

    // 4. Capturar evento de instalación de Chrome / Android
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  if (!isTargetRoute || isStandalone || dismissed) {
    return null;
  }

  // Títulos contextuales según el módulo
  const isClubhouse = pathname.startsWith('/clubhouse');
  const appTitle = isClubhouse ? 'App de Casa Club' : 'App de Caseta';
  const appDesc = isClubhouse
    ? 'Validación instantánea de amenidades y aforo desde la pantalla de inicio.'
    : 'Escáner de visitas y paquetería optimizado para tu pantalla de inicio.';

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem('qore_pwa_install_dismissed', 'true');
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDismissed(true);
      }
      setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosGuide(!showIosGuide);
    }
  };

  return (
    <aside
      aria-label="Instalación de aplicación PWA"
      className="fixed bottom-20 left-3 right-3 z-40 mx-auto max-w-md animate-in fade-in slide-in-from-bottom-5 duration-300 md:bottom-6 md:left-auto md:right-6"
    >
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-white/95 p-4 shadow-2xl backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 p-1.5 border border-emerald-100">
            <Image
              src="/images/logo/qore-icon.png"
              alt="QoreLiving"
              width={36}
              height={46}
              className="h-9 w-auto object-contain"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                Instalar {appTitle}
              </h2>
              <button
                type="button"
                onClick={handleDismiss}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                aria-label="Cerrar sugerencia de instalación"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 leading-snug">
              {appDesc}
            </p>

            {/* Guía gráfica interactiva para iOS */}
            {isIos && showIosGuide && (
              <div className="mt-3 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-700 space-y-1.5 border border-slate-200/80">
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">
                    1
                  </span>
                  <span>
                    Toca el botón <strong>Compartir</strong> <Share2 className="inline h-3.5 w-3.5 mx-0.5 text-blue-600" /> en Safari.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">
                    2
                  </span>
                  <span>
                    Selecciona <strong>Agregar a Inicio</strong> <PlusSquare className="inline h-3.5 w-3.5 mx-0.5 text-slate-700" />.
                  </span>
                </div>
              </div>
            )}

            <div className="mt-3 flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleInstallClick}
                className="h-8 gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 active:scale-95 transition-all"
              >
                {isIos ? (
                  <>
                    <Share2 className="h-3.5 w-3.5" />
                    {showIosGuide ? 'Ocultar guía' : 'Cómo instalar en iPhone'}
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    Instalar ahora
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDismiss}
                className="h-8 rounded-xl px-2.5 text-xs text-slate-500 hover:text-slate-800"
              >
                Más tarde
              </Button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
