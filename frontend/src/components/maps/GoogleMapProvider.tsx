'use client';

import * as React from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    google?: any;
    __wildguardMapsPromise?: Promise<void>;
  }
}

export interface GoogleMapContextValue {
  hasApiKey: boolean;
  isLoaded: boolean;
  loadError: string | null;
  mapApiKey: string;
  useLeaflet: boolean;
}

const GoogleMapContext = React.createContext<GoogleMapContextValue>({
  hasApiKey: false,
  isLoaded: false,
  loadError: null,
  mapApiKey: '',
  useLeaflet: true,
});

export function getCartoDarkTileUrl(mapApiKey?: string): string {
  const trimmed = (mapApiKey || '').trim();
  if (trimmed) {
    return `https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(
      trimmed
    )}`;
  }
  return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
}

function loadGoogleMapsScript(apiKey: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.maps) return Promise.resolve();
  if (window.__wildguardMapsPromise) return window.__wildguardMapsPromise;

  window.__wildguardMapsPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-wildguard-gmaps="true"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load Google Maps JavaScript API'))
      );
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.dataset.wildguardGmaps = 'true';
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('Failed to load Google Maps JavaScript API'));
    document.head.appendChild(script);
  });

  return window.__wildguardMapsPromise;
}

export function GoogleMapProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const googleApiKey = (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '').trim();
  const mapApiKey = (process.env.NEXT_PUBLIC_MAP_API_KEY || '').trim();
  const hasGoogleKey = googleApiKey.startsWith('AIza');
  const [isLoaded, setIsLoaded] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!hasGoogleKey) {
      setIsLoaded(false);
      setLoadError(null);
      return;
    }
    if (typeof window !== 'undefined' && window.google?.maps) {
      setIsLoaded(true);
      return;
    }

    let cancelled = false;
    loadGoogleMapsScript(googleApiKey)
      .then(() => {
        if (!cancelled) {
          setIsLoaded(true);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setIsLoaded(false);
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load Google Maps'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [googleApiKey, hasGoogleKey]);

  const value = React.useMemo<GoogleMapContextValue>(
    () => ({
      hasApiKey: hasGoogleKey,
      isLoaded,
      loadError,
      mapApiKey,
      useLeaflet: !hasGoogleKey,
    }),
    [hasGoogleKey, isLoaded, loadError, mapApiKey]
  );

  return (
    <GoogleMapContext.Provider value={value}>
      {children}
    </GoogleMapContext.Provider>
  );
}

export function useGoogleMaps(): GoogleMapContextValue {
  return React.useContext(GoogleMapContext);
}
