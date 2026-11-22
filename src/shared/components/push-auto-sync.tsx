'use client';

import { useEffect, useState } from 'react';
import { Bell, Smartphone, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePushNotifications } from '@/shared/hooks/use-push-notifications';

export function PushAutoSync() {
  const { isSupported, permission, isIosSafariNotInstalled, subscribe } = usePushNotifications();
  const [showPromptBanner, setShowPromptBanner] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 1. Si el permiso ya fue concedido previamente, `usePushNotifications` ya auto-sincroniza
    // en silencio al montar.
    // 2. Si el permiso aún está en 'default' (sin pedir), verificamos si el usuario no cerró
    // el banner permanente en localStorage.
    if (isSupported && !isIosSafariNotInstalled && permission === 'default') {
      const dismissed = localStorage.getItem('qore_push_prompt_dismissed');
      if (!dismissed) {
        setShowPromptBanner(true);
      }
    } else {
      setShowPromptBanner(false);
    }
  }, [isSupported, permission, isIosSafariNotInstalled]);

  const handleDismiss = () => {
    setShowPromptBanner(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('qore_push_prompt_dismissed', 'true');
    }
  };

  const handleEnable = async () => {
    setShowPromptBanner(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('qore_push_prompt_dismissed', 'true');
    }
    await subscribe();
  };

  if (!showPromptBanner) {
    return null;
  }

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 pt-3 animate-in fade-in slide-in-from-top-2 duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl liquid-glass border border-blue-500/30 bg-blue-50/90 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 shadow-md backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-500/30">
            <Bell size={20} />
          </span>
          <div>
            <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              Activa las alertas en este dispositivo
            </p>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 font-medium leading-tight">
              Recibe avisos al instante en tu pantalla cuando lleguen visitas a caseta, paquetería o comunicados importantes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          <Button
            type="button"
            onClick={handleEnable}
            size="sm"
            className="liquid-pill h-9 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            Activar Alertas
          </Button>
          <button
            type="button"
            onClick={handleDismiss}
            className="h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-white/40 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title="Cerrar y no volver a mostrar"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
