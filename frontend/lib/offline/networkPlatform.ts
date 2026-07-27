type CapacitorNetworkModule = {
  Network: {
    getStatus: () => Promise<{ connected: boolean }>;
    addListener: (
      event: 'networkStatusChange',
      listener: (status: { connected: boolean }) => void
    ) => Promise<{ remove: () => void }>;
  };
};

type CapacitorWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
};

function isNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  return !!(window as CapacitorWindow).Capacitor?.isNativePlatform?.();
}

async function loadCapacitorNetwork(): Promise<CapacitorNetworkModule | null> {
  if (!isNativeCapacitor()) return null;

  try {
    return (await import('@capacitor/network')) as CapacitorNetworkModule;
  } catch {
    return null;
  }
}

/** Read current connectivity (Capacitor Network on native, navigator on web). */
export async function getNetworkConnected(): Promise<boolean> {
  if (typeof navigator === 'undefined') return true;

  const capacitorNetwork = await loadCapacitorNetwork();
  if (capacitorNetwork) {
    const status = await capacitorNetwork.Network.getStatus();
    return status.connected;
  }

  return navigator.onLine;
}

export type NetworkStatusListener = (connected: boolean) => void;

/**
 * Subscribe to connectivity changes.
 * Returns an unsubscribe function.
 */
export async function subscribeNetworkStatus(
  listener: NetworkStatusListener
): Promise<() => void> {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  const capacitorNetwork = await loadCapacitorNetwork();

  if (capacitorNetwork) {
    const handle = await capacitorNetwork.Network.addListener('networkStatusChange', (status) => {
      listener(status.connected);
    });
    return () => handle.remove();
  }

  const onOnline = () => listener(true);
  const onOffline = () => listener(false);

  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
  };
}
