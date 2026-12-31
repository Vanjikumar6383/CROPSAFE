'use client';

import * as React from 'react';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Grid, MapPin, Search, ShieldCheck } from 'lucide-react';
import { AlertBanner, Button, Input } from '@/components/ui';
import {
  getCartoDarkTileUrl,
  GoogleMapProvider,
  useGoogleMaps,
} from './GoogleMapProvider';

export interface CoordinatesResult {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface FarmLocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (coords: CoordinatesResult) => void;
  locationConsent: boolean;
  onConsentChange?: (consent: boolean) => void;
  requireConsent?: boolean;
  consentLabel?: string;
  label?: string;
  height?: string;
  error?: string;
}

const DEFAULT_CENTER = { lat: 11.4102, lng: 76.695 };

const DARK_GMAPS_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#111111' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#A3A3A3' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#000000' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#262626' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
];

function roundCoord(val: number): number {
  return Math.round(val * 1_000_000) / 1_000_000;
}

function FarmLocationPickerInner({
  latitude,
  longitude,
  onChange,
  locationConsent,
  onConsentChange,
  requireConsent = true,
  consentLabel = 'I consent to WildGuard storing these coordinates to calculate 10 km wildlife proximity alerts.',
  label = 'Pin Location on Map',
  height,
  error,
}: FarmLocationPickerProps) {
  const { hasApiKey, isLoaded, loadError, mapApiKey, useLeaflet } =
    useGoogleMaps();

  const googleContainerRef = React.useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const googleMapRef = React.useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const googleMarkerRef = React.useRef<any>(null);

  const leafletContainerRef = React.useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const leafletMapRef = React.useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const leafletMarkerRef = React.useRef<any>(null);

  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  const [gridFallback, setGridFallback] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [searching, setSearching] = React.useState(false);
  const [gpsLoading, setGpsLoading] = React.useState(false);
  const [geoError, setGeoError] = React.useState<string | null>(null);
  const [geoInfo, setGeoInfo] = React.useState<string | null>(null);
  const [manualLat, setManualLat] = React.useState<string>(
    latitude !== null ? String(latitude) : ''
  );
  const [manualLng, setManualLng] = React.useState<string>(
    longitude !== null ? String(longitude) : ''
  );

  React.useEffect(() => {
    setManualLat(latitude !== null ? String(latitude) : '');
    setManualLng(longitude !== null ? String(longitude) : '');
  }, [latitude, longitude]);

  const activeCenter = React.useMemo(
    () => ({
      lat: latitude ?? DEFAULT_CENTER.lat,
      lng: longitude ?? DEFAULT_CENTER.lng,
    }),
    [latitude, longitude]
  );

  // Google Maps JS API initialization (when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY starts with AIza)
  React.useEffect(() => {
    if (
      !hasApiKey ||
      !isLoaded ||
      gridFallback ||
      !googleContainerRef.current ||
      !window.google?.maps
    ) {
      return;
    }
    const gmaps = window.google.maps;

    if (!googleMapRef.current) {
      const map = new gmaps.Map(googleContainerRef.current, {
        center: activeCenter,
        zoom: latitude !== null ? 14 : 11,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        styles: DARK_GMAPS_STYLES,
      });

      const marker = new gmaps.Marker({
        position: activeCenter,
        map,
        draggable: true,
        title: 'Selected Location',
      });

      marker.addListener('dragend', () => {
        const pos = marker.getPosition();
        if (!pos) return;
        onChangeRef.current({
          latitude: roundCoord(pos.lat()),
          longitude: roundCoord(pos.lng()),
        });
      });

      map.addListener(
        'click',
        (e: { latLng?: { lat: () => number; lng: () => number } }) => {
          if (!e.latLng) return;
          const lat = roundCoord(e.latLng.lat());
          const lng = roundCoord(e.latLng.lng());
          marker.setPosition({ lat, lng });
          onChangeRef.current({ latitude: lat, longitude: lng });
        }
      );

      googleMapRef.current = map;
      googleMarkerRef.current = marker;
    } else {
      googleMarkerRef.current?.setPosition(activeCenter);
      googleMapRef.current.panTo(activeCenter);
    }
  }, [hasApiKey, isLoaded, gridFallback, activeCenter, latitude]);

  // Leaflet Dark CARTO Basemap initialization
  React.useEffect(() => {
    if (!useLeaflet || gridFallback || !leafletContainerRef.current) return;
    let cancelled = false;
    let tileErrors = 0;

    void import('leaflet').then((L) => {
      if (cancelled || !leafletContainerRef.current) return;

      if (!leafletMapRef.current) {
        const map = L.map(leafletContainerRef.current, {
          center: [activeCenter.lat, activeCenter.lng],
          zoom: latitude !== null ? 14 : 11,
          attributionControl: false,
        });

        const tileLayer = L.tileLayer(
          getCartoDarkTileUrl(mapApiKey),
          mapApiKey.trim()
            ? { maxZoom: 19, subdomains: 'abcd' }
            : { maxZoom: 19 }
        );

        tileLayer.on('tileerror', () => {
          tileErrors += 1;
          if (tileErrors >= 6 && !cancelled) {
            setGridFallback(true);
          }
        });
        tileLayer.addTo(map);

        if (!mapApiKey.trim()) {
          const tilePane = map.getPane('tilePane');
          if (tilePane) {
            tilePane.style.filter =
              'invert(100%) hue-rotate(180deg) brightness(92%) contrast(95%) grayscale(100%)';
          }
        }

        setTimeout(() => {
          if (!cancelled) map.invalidateSize();
        }, 150);

        const pinIcon = L.divIcon({
          className: 'wg-leaflet-pin',
          html: '<div style="width:18px;height:18px;border-radius:9999px;background:#FFFFFF;border:3px solid #000000;box-shadow:0 0 0 2px #FFFFFF;"></div>',
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        const marker = L.marker([activeCenter.lat, activeCenter.lng], {
          draggable: true,
          icon: pinIcon,
        }).addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onChangeRef.current({
            latitude: roundCoord(pos.lat),
            longitude: roundCoord(pos.lng),
          });
        });

        map.on('click', (e: { latlng: { lat: number; lng: number } }) => {
          const lat = roundCoord(e.latlng.lat);
          const lng = roundCoord(e.latlng.lng);
          marker.setLatLng([lat, lng]);
          onChangeRef.current({ latitude: lat, longitude: lng });
        });

        leafletMapRef.current = map;
        leafletMarkerRef.current = marker;
      }
    });

    return () => {
      cancelled = true;
    };
  }, [useLeaflet, gridFallback, mapApiKey, activeCenter.lat, activeCenter.lng, latitude]);

  // Keep Leaflet pin synced with external coordinate updates (GPS / manual / search)
  React.useEffect(() => {
    if (leafletMapRef.current && leafletMarkerRef.current) {
      leafletMarkerRef.current.setLatLng([activeCenter.lat, activeCenter.lng]);
      leafletMapRef.current.panTo([activeCenter.lat, activeCenter.lng]);
    }
  }, [activeCenter.lat, activeCenter.lng]);

  // Cleanup Leaflet instance on unmount or fallback toggle
  React.useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        leafletMarkerRef.current = null;
      }
    };
  }, [gridFallback]);

  const handleDetectGps = () => {
    setGeoError(null);
    setGeoInfo(null);

    if (requireConsent && !locationConsent) {
      setGeoError(
        'Please accept the location consent checkbox before detecting GPS.'
      );
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError(
        'Browser geolocation is unavailable. Please click the map or enter coordinates manually.'
      );
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsLoading(false);
        const lat = roundCoord(position.coords.latitude);
        const lng = roundCoord(position.coords.longitude);
        onChange({ latitude: lat, longitude: lng });
        setGeoInfo(
          `GPS coordinates captured (${lat.toFixed(5)}, ${lng.toFixed(5)}). Drag the pin to refine.`
        );
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Location permission was denied. You can select your location manually on the map or enter coordinates below.'
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError(
            'GPS signal unavailable. Please place the pin manually on the map or enter coordinates.'
          );
        } else if (err.code === err.TIMEOUT) {
          setGeoError(
            'GPS lookup timed out. Please retry or select your location manually.'
          );
        } else {
          setGeoError(
            'Unable to retrieve GPS location. Please select manually.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSearchAddress = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setGeoError(null);
    setGeoInfo(null);

    const query = searchQuery.trim();
    if (!query) return;

    setSearching(true);
    try {
      if (hasApiKey && isLoaded && window.google?.maps?.Geocoder) {
        const geocoder = new window.google.maps.Geocoder();
        const result = await new Promise<{
          lat: number;
          lng: number;
          formatted: string;
        }>((resolve, reject) => {
          geocoder.geocode(
            { address: query },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (results: any[], status: string) => {
              if (status === 'OK' && results?.[0]?.geometry?.location) {
                const loc = results[0].geometry.location;
                resolve({
                  lat: roundCoord(loc.lat()),
                  lng: roundCoord(loc.lng()),
                  formatted: results[0].formatted_address || query,
                });
              } else {
                reject(new Error(`No matching location found for "${query}".`));
              }
            }
          );
        });
        onChange({
          latitude: result.lat,
          longitude: result.lng,
          address: result.formatted,
        });
        setGeoInfo(`Centered on: ${result.formatted}`);
      } else {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
            query
          )}`
        );
        if (!res.ok) {
          throw new Error('Geocoding service unavailable.');
        }
        const rows = (await res.json()) as Array<{
          lat: string;
          lon: string;
          display_name: string;
        }>;
        if (!rows || rows.length === 0) {
          throw new Error(`No matching location found for "${query}".`);
        }
        const lat = roundCoord(Number(rows[0].lat));
        const lng = roundCoord(Number(rows[0].lon));
        onChange({
          latitude: lat,
          longitude: lng,
          address: rows[0].display_name,
        });
        setGeoInfo(`Centered on: ${rows[0].display_name}`);
      }
    } catch (err) {
      setGeoError(
        err instanceof Error
          ? `${err.message} You can click the map or enter coordinates manually.`
          : 'Geocoding failed. Click the map or enter coordinates manually.'
      );
    } finally {
      setSearching(false);
    }
  };

  const applyManualCoords = (nextLatStr: string, nextLngStr: string) => {
    setManualLat(nextLatStr);
    setManualLng(nextLngStr);
    const latNum = Number(nextLatStr);
    const lngNum = Number(nextLngStr);
    if (
      nextLatStr.trim() !== '' &&
      nextLngStr.trim() !== '' &&
      Number.isFinite(latNum) &&
      Number.isFinite(lngNum) &&
      latNum >= -90 &&
      latNum <= 90 &&
      lngNum >= -180 &&
      lngNum <= 180
    ) {
      setGeoError(null);
      onChange({
        latitude: roundCoord(latNum),
        longitude: roundCoord(lngNum),
      });
    }
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    const spanDeg = 0.3;
    const newLat = roundCoord(activeCenter.lat + (0.5 - normY) * spanDeg);
    const newLng = roundCoord(activeCenter.lng + (normX - 0.5) * spanDeg);
    onChange({
      latitude: Math.max(-90, Math.min(90, newLat)),
      longitude: Math.max(-180, Math.min(180, newLng)),
    });
    setGeoError(null);
  };

  const showGoogle = hasApiKey && isLoaded && !gridFallback;
  const showLeaflet = useLeaflet && !gridFallback;

  return (
    <div className="space-y-3">
      {label && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-sm font-medium text-[#FFFFFF] flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#FFFFFF]" aria-hidden="true" />
            {label}
          </span>
          <div className="flex items-center gap-2">
            {latitude !== null && longitude !== null && (
              <span className="text-xs font-mono text-[#A3A3A3]">
                {latitude.toFixed(5)}, {longitude.toFixed(5)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setGridFallback((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#262626] bg-[#111111] hover:bg-[#1A1A1A] text-[11px] text-[#FFFFFF] cursor-pointer"
            >
              <Grid className="h-3 w-3" />
              {gridFallback ? 'Basemap Mode' : 'Grid Mode'}
            </button>
          </div>
        </div>
      )}

      {requireConsent && onConsentChange && (
        <label className="flex items-start gap-2.5 p-3 rounded-md border border-[#262626] bg-[#111111] cursor-pointer text-xs text-[#FFFFFF]">
          <input
            type="checkbox"
            checked={locationConsent}
            onChange={(e) => onConsentChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#FFFFFF] rounded cursor-pointer"
          />
          <span className="leading-relaxed flex-1">
            <span className="font-medium inline-flex items-center gap-1 mr-1">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Location Permission Consent:
            </span>
            {consentLabel}
          </span>
        </label>
      )}

      {/* Search + GPS controls */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 flex gap-2">
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSearchAddress();
              }
            }}
            placeholder="Search village, town, or address..."
            leftIcon={<Search className="h-4 w-4" />}
            aria-label="Search village or address"
          />
          <Button
            type="button"
            variant="outline"
            loading={searching}
            onClick={() => void handleSearchAddress()}
          >
            Search
          </Button>
        </div>
        <Button
          type="button"
          variant="secondary"
          loading={gpsLoading}
          onClick={handleDetectGps}
        >
          <Crosshair className="h-4 w-4" aria-hidden="true" />
          Detect GPS
        </Button>
      </div>

      {geoError && <AlertBanner variant="warning" message={geoError} />}
      {geoInfo && <AlertBanner variant="info" message={geoInfo} />}
      {loadError && (
        <AlertBanner
          variant="warning"
          message={`${loadError}. Using interactive dark map fallback.`}
        />
      )}

      {/* Map Surface */}
      <div
        className={[
          'relative isolate z-0 w-full rounded-lg border border-[#262626] overflow-hidden bg-[#000000]',
          height ? '' : 'h-[260px] sm:h-[340px]',
        ]
          .filter(Boolean)
          .join(' ')}
        style={height ? { height } : undefined}
      >
        {showGoogle ? (
          <div ref={googleContainerRef} className="w-full h-full" />
        ) : showLeaflet ? (
          <div ref={leafletContainerRef} className="w-full h-full z-0" />
        ) : (
          <div className="w-full h-full flex flex-col">
            <div className="px-3 py-1.5 bg-[#0A0A0A] border-b border-[#262626] flex items-center justify-between text-[11px] text-[#A3A3A3]">
              <span>
                Interactive Coordinate Picker (Click anywhere on grid to set pin)
              </span>
              <span className="font-mono">
                Center: {activeCenter.lat.toFixed(4)}, {activeCenter.lng.toFixed(4)}
              </span>
            </div>
            <svg
              viewBox="0 0 600 300"
              preserveAspectRatio="none"
              onClick={handleSvgClick}
              className="w-full flex-1 cursor-crosshair bg-[#000000]"
              role="img"
              aria-label="Interactive coordinate selection grid"
            >
              {[1, 2, 3, 4, 5].map((i) => (
                <line
                  key={`v-${i}`}
                  x1={i * 100}
                  y1={0}
                  x2={i * 100}
                  y2={300}
                  stroke="#1F1F1F"
                  strokeWidth="1"
                />
              ))}
              {[1, 2, 3, 4].map((i) => (
                <line
                  key={`h-${i}`}
                  x1={0}
                  y1={i * 60}
                  x2={600}
                  y2={i * 60}
                  stroke="#1F1F1F"
                  strokeWidth="1"
                />
              ))}
              {latitude !== null && longitude !== null && (
                <>
                  <circle
                    cx={300}
                    cy={150}
                    r={60}
                    fill="#FFFFFF"
                    fillOpacity="0.06"
                    stroke="#A3A3A3"
                    strokeDasharray="4 4"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={300}
                    cy={150}
                    r={8}
                    fill="#FFFFFF"
                    stroke="#000000"
                    strokeWidth="2.5"
                  />
                  <text
                    x={300}
                    y={175}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#FFFFFF"
                    fontWeight="600"
                  >
                    Selected Pin ({latitude.toFixed(4)}, {longitude.toFixed(4)})
                  </text>
                </>
              )}
              {latitude === null && longitude === null && (
                <text
                  x={300}
                  y={150}
                  textAnchor="middle"
                  fontSize="12"
                  fill="#A3A3A3"
                >
                  Click anywhere on grid, detect GPS, or enter coordinates below
                </text>
              )}
            </svg>
          </div>
        )}
      </div>

      {/* Manual latitude / longitude inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          label="Latitude"
          type="number"
          step="any"
          min={-90}
          max={90}
          value={manualLat}
          onChange={(e) => applyManualCoords(e.target.value, manualLng)}
          placeholder="e.g. 11.410200"
        />
        <Input
          label="Longitude"
          type="number"
          step="any"
          min={-180}
          max={180}
          value={manualLng}
          onChange={(e) => applyManualCoords(manualLat, e.target.value)}
          placeholder="e.g. 76.695000"
        />
      </div>

      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
}

export function FarmLocationPicker(props: FarmLocationPickerProps) {
  return (
    <GoogleMapProvider>
      <FarmLocationPickerInner {...props} />
    </GoogleMapProvider>
  );
}
