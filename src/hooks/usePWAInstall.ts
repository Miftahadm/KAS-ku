import { useCallback, useEffect, useState } from 'react';
import { getDeviceMeta, setDeviceMeta } from '../lib/offlineDb';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isDeviceMarkedInstalled, setIsDeviceMarkedInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    void getDeviceMeta('device_installed').then((val) => {
      if (val === true || standalone) {
        setIsDeviceMarkedInstalled(true);
      }
    });

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setIsDeviceMarkedInstalled(true);
      setDeferredPrompt(null);
      void setDeviceMeta('device_installed', true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'manual'> => {
    if (!deferredPrompt) return 'manual';
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsDeviceMarkedInstalled(true);
      setDeferredPrompt(null);
      await setDeviceMeta('device_installed', true);
      return 'accepted';
    }
    return 'dismissed';
  }, [deferredPrompt]);

  const confirmManualInstall = useCallback(async () => {
    setIsDeviceMarkedInstalled(true);
    await setDeviceMeta('device_installed', true);
  }, []);

  return {
    isInstallable: Boolean(deferredPrompt),
    isStandalone,
    isInstalled: isStandalone || isDeviceMarkedInstalled,
    isIOS,
    install,
    confirmManualInstall,
  };
}
