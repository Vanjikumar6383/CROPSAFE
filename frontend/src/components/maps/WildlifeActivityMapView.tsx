'use client';

import * as React from 'react';
import 'leaflet/dist/leaflet.css';
import { Grid, Home, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import { Badge, RiskBadge, StatusBadge } from '@/components/ui';
import {
  getCartoDarkTileUrl,
  GoogleMapProvider,
  useGoogleMaps,
} from './GoogleMapProvider';
import type { AnimalType, Farm, RiskLevel, WildlifeReportPublic } from '@/types';

export interface WildlifeActivityMapViewProps {
  reports: WildlifeReportPublic[];
  farmLocation?: {
    latitude: number;
    longitude: number;
    farm_name?: string;
  } | null;
  farms?: Farm[];
  selectedReportId?: string | null;
  onSelectReport?: (report: WildlifeReportPublic) => void;
  show10KmCircles?: boolean;
  height?: string;
  className?: string;
}

const SPECIES_CODE: Record<AnimalType, string> = {
  Elephant: 'EL',
  'Wild Boar': 'WB',
  Leopard: 'LP',
  Deer: 'DR',
  Bear: 'BR',
  Monkey: 'MK',
  Other: 'OT',
};

const DARK_GMAPS_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#111111' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#A3A3A3' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#000000' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#262626' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
];

function getRiskStrokeColor(risk: RiskLevel | null): string {
  if (risk === 'HIGH') return '#DC2626';
  if (risk === 'MEDIUM') return '#D97706';
  return '#FFFFFF';
}

function getRiskFillColor(risk: RiskLevel | null): string {
  if (risk === 'HIGH') return '#DC2626';
  if (risk === 'MEDIUM') return '#D97706';
  return '#FFFFFF';
}

function WildlifeActivityMapViewInner({
  reports,
  farmLocation,
  farms = [],
  selectedReportId,
  onSelectReport,
  show10KmCircles = true,
  height,
  className = '',
}: WildlifeActivityMapViewProps) {
  const { hasApiKey, isLoaded, mapApiKey, useLeaflet } = useGoogleMaps();

  const googleContainerRef = React.useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const googleMapRef = React.useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const googleOverlaysRef = React.useRef<any[]>([]);

  const leafletContainerRef = React.useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const leafletMapRef = React.useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const leafletLayerGroupRef = React.useRef<any>(null);

  const onSelectRef = React.useRef(onSelectReport);
  onSelectRef.current = onSelectReport;

  const [gridFallback, setGridFallback] = React.useState(false);
  const [zoomScale, setZoomScale] = React.useState<number>(1);

  const ownFarms = React.useMemo(() => {
    const list: Array<{ latitude: number; longitude: number; farm_name: string }> =
      [];
    if (farmLocation) {
      list.push({
        latitude: farmLocation.latitude,
        longitude: farmLocation.longitude,
        farm_name: farmLocation.farm_name || 'Your Farm',
      });
    }
    for (const f of farms) {
      if (
        !list.some(
          (item) =>
            Math.abs(item.latitude - f.latitude) < 1e-6 &&
            Math.abs(item.longitude - f.longitude) < 1e-6
        )
      ) {
        list.push({
          latitude: f.latitude,
          longitude: f.longitude,
          farm_name: f.farm_name,
        });
      }
    }
    return list;
  }, [farmLocation, farms]);

  const selectedReport = React.useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? null,
    [reports, selectedReportId]
  );

  // Google Maps JS overlay synchronization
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

    const firstPoint = selectedReport
      ? { lat: selectedReport.latitude, lng: selectedReport.longitude }
      : ownFarms[0]
        ? { lat: ownFarms[0].latitude, lng: ownFarms[0].longitude }
        : reports[0]
          ? { lat: reports[0].latitude, lng: reports[0].longitude }
          : { lat: 11.4102, lng: 76.695 };

    if (!googleMapRef.current) {
      googleMapRef.current = new gmaps.Map(googleContainerRef.current, {
        center: firstPoint,
        zoom: 11,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        styles: DARK_GMAPS_STYLES,
      });
    }

    const map = googleMapRef.current;

    for (const overlay of googleOverlaysRef.current) {
      overlay.setMap(null);
    }
    googleOverlaysRef.current = [];

    const bounds = new gmaps.LatLngBounds();
    let hasPoints = false;

    for (const farm of ownFarms) {
      const pos = { lat: farm.latitude, lng: farm.longitude };
      bounds.extend(pos);
      hasPoints = true;
      const farmMarker = new gmaps.Marker({
        position: pos,
        map,
        title: `Your Farm: ${farm.farm_name}`,
        icon: {
          path: gmaps.SymbolPath.BACKWARD_CLOSED_ARROW,
          scale: 6,
          fillColor: '#FFFFFF',
          fillOpacity: 1,
          strokeColor: '#000000',
          strokeWeight: 2,
        },
        zIndex: 20,
      });
      googleOverlaysRef.current.push(farmMarker);
    }

    for (const report of reports) {
      const pos = { lat: report.latitude, lng: report.longitude };
      bounds.extend(pos);
      hasPoints = true;
      const stroke = getRiskStrokeColor(report.risk_level);
      const fill = getRiskFillColor(report.risk_level);
      const isSelected = report.id === selectedReportId;

      if (show10KmCircles) {
        const circle = new gmaps.Circle({
          strokeColor: stroke,
          strokeOpacity: isSelected ? 0.9 : 0.45,
          strokeWeight: isSelected ? 2 : 1,
          fillColor: fill,
          fillOpacity: isSelected ? 0.14 : 0.05,
          map,
          center: pos,
          radius: 10000,
        });
        googleOverlaysRef.current.push(circle);
      }

      const labelColor =
        report.risk_level === 'HIGH' || report.risk_level === 'MEDIUM'
          ? '#FFFFFF'
          : '#000000';

      const marker = new gmaps.Marker({
        position: pos,
        map,
        title: `${report.animal_type} (${report.animal_count}) - ${report.status}`,
        label: {
          text: SPECIES_CODE[report.animal_type] || 'WL',
          color: labelColor,
          fontSize: '10px',
          fontWeight: 'bold',
        },
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: isSelected ? 14 : 11,
          fillColor: fill,
          fillOpacity: 1,
          strokeColor: '#000000',
          strokeWeight: 2,
        },
        zIndex: isSelected ? 30 : 10,
      });

      marker.addListener('click', () => {
        onSelectRef.current?.(report);
      });

      googleOverlaysRef.current.push(marker);
    }

    if (selectedReport) {
      map.panTo({ lat: selectedReport.latitude, lng: selectedReport.longitude });
    } else if (hasPoints && reports.length + ownFarms.length > 1) {
      map.fitBounds(bounds, 48);
    } else if (hasPoints) {
      map.setCenter(firstPoint);
    }
  }, [
    hasApiKey,
    isLoaded,
    gridFallback,
    reports,
    ownFarms,
    selectedReportId,
    selectedReport,
    show10KmCircles,
  ]);

  // Leaflet Dark CARTO Basemap initialization & overlay sync
  React.useEffect(() => {
    if (!useLeaflet || gridFallback || !leafletContainerRef.current) return;
    let cancelled = false;
    let tileErrors = 0;

    void import('leaflet').then((L) => {
      if (cancelled || !leafletContainerRef.current) return;

      if (!leafletMapRef.current) {
        const initial = selectedReport
          ? [selectedReport.latitude, selectedReport.longitude]
          : ownFarms[0]
            ? [ownFarms[0].latitude, ownFarms[0].longitude]
            : reports[0]
              ? [reports[0].latitude, reports[0].longitude]
              : [11.4102, 76.695];

        const map = L.map(leafletContainerRef.current, {
          center: initial as [number, number],
          zoom: 11,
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

        leafletLayerGroupRef.current = L.layerGroup().addTo(map);
        leafletMapRef.current = map;
      }

      const map = leafletMapRef.current;
      const layerGroup = leafletLayerGroupRef.current;
      if (!map || !layerGroup) return;

      layerGroup.clearLayers();
      const boundsPoints: Array<[number, number]> = [];

      // Own farm markers
      for (const farm of ownFarms) {
        boundsPoints.push([farm.latitude, farm.longitude]);
        const farmIcon = L.divIcon({
          className: 'wg-farm-pin',
          html: `<div title="${farm.farm_name}" style="width:24px;height:24px;border-radius:4px;background:#FFFFFF;color:#000000;border:2px solid #000000;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;box-shadow:0 0 0 1px #FFFFFF;">F</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        L.marker([farm.latitude, farm.longitude], { icon: farmIcon })
          .bindTooltip(`Your Farm: ${farm.farm_name}`)
          .addTo(layerGroup);
      }

      // Sighting markers + 10 km circles
      for (const report of reports) {
        boundsPoints.push([report.latitude, report.longitude]);
        const stroke = getRiskStrokeColor(report.risk_level);
        const fill = getRiskFillColor(report.risk_level);
        const isSelected = report.id === selectedReportId;
        const code = SPECIES_CODE[report.animal_type] || 'WL';
        const textColor =
          report.risk_level === 'HIGH' || report.risk_level === 'MEDIUM'
            ? '#FFFFFF'
            : '#000000';

        if (show10KmCircles) {
          L.circle([report.latitude, report.longitude], {
            radius: 10000,
            color: stroke,
            weight: isSelected ? 2 : 1.2,
            opacity: isSelected ? 0.9 : 0.45,
            fillColor: fill,
            fillOpacity: isSelected ? 0.14 : 0.05,
            dashArray: '5 4',
          }).addTo(layerGroup);
        }

        const size = isSelected ? 30 : 24;
        const sightingIcon = L.divIcon({
          className: 'wg-sighting-pin',
          html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};color:${textColor};border:2px solid #000000;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;box-shadow:${
            isSelected ? '0 0 0 3px #FFFFFF' : '0 0 0 1px #262626'
          };">${code}</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([report.latitude, report.longitude], {
          icon: sightingIcon,
        });
        marker.on('click', () => {
          onSelectRef.current?.(report);
        });
        marker.addTo(layerGroup);
      }

      if (selectedReport) {
        map.panTo([selectedReport.latitude, selectedReport.longitude]);
      } else if (boundsPoints.length > 1) {
        map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 13 });
      } else if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 12);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    useLeaflet,
    gridFallback,
    mapApiKey,
    reports,
    ownFarms,
    selectedReportId,
    selectedReport,
    show10KmCircles,
  ]);

  // Cleanup Leaflet map on unmount or mode toggle
  React.useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        leafletLayerGroupRef.current = null;
      }
    };
  }, [gridFallback]);

  // SVG Coordinate Grid fallback projection
  const projection = React.useMemo(() => {
    const points: Array<{ lat: number; lng: number }> = [
      ...reports.map((r) => ({ lat: r.latitude, lng: r.longitude })),
      ...ownFarms.map((f) => ({ lat: f.latitude, lng: f.longitude })),
    ];

    if (points.length === 0) {
      return {
        centerLat: 11.4102,
        centerLng: 76.695,
        spanDeg: 0.35 / zoomScale,
      };
    }

    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;
    const rawSpan = Math.max(maxLat - minLat, maxLng - minLng, 0.24) * 1.45;
    return {
      centerLat,
      centerLng,
      spanDeg: Math.max(0.05, rawSpan / zoomScale),
    };
  }, [reports, ownFarms, zoomScale]);

  const width = 800;
  const svgHeight = 440;

  const projectPoint = React.useCallback(
    (lat: number, lng: number) => {
      const cosLat = Math.max(
        0.2,
        Math.cos((projection.centerLat * Math.PI) / 180)
      );
      const degPerPx = projection.spanDeg / svgHeight;
      const x =
        width / 2 + ((lng - projection.centerLng) * cosLat) / degPerPx;
      const y = svgHeight / 2 - (lat - projection.centerLat) / degPerPx;
      return { x, y };
    },
    [projection]
  );

  const radius10KmPx = (10 / 111.32 / projection.spanDeg) * svgHeight;
  const showGoogle = hasApiKey && isLoaded && !gridFallback;
  const showLeaflet = useLeaflet && !gridFallback;

  return (
    <div
      className={[
        'flex flex-col rounded-lg border border-[#262626] bg-[#0A0A0A] overflow-hidden',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Map legend & toolbar */}
      <div className="px-3 sm:px-4 py-2.5 border-b border-[#262626] bg-[#111111] flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#FFFFFF]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
            High Risk
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#FFFFFF]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
            Medium Risk
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#FFFFFF]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFFFFF]" />
            Low / Watch
          </span>
          {ownFarms.length > 0 && (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#FFFFFF]">
              <Home className="h-3.5 w-3.5 text-[#FFFFFF]" />
              Your Farm
            </span>
          )}
          {show10KmCircles && (
            <span className="text-[#A3A3A3]">Dashed ring = 10 km alert radius</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {gridFallback && (
            <>
              <button
                type="button"
                onClick={() =>
                  setZoomScale((z) => Math.min(4, +(z * 1.25).toFixed(2)))
                }
                aria-label="Zoom in map"
                className="p-1 rounded border border-[#262626] bg-[#0A0A0A] hover:bg-[#1A1A1A] text-[#FFFFFF] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setZoomScale((z) => Math.max(0.4, +(z / 1.25).toFixed(2)))
                }
                aria-label="Zoom out map"
                className="p-1 rounded border border-[#262626] bg-[#0A0A0A] hover:bg-[#1A1A1A] text-[#FFFFFF] cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(1)}
                aria-label="Reset map zoom"
                className="p-1 rounded border border-[#262626] bg-[#0A0A0A] hover:bg-[#1A1A1A] text-[#FFFFFF] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setGridFallback((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#262626] bg-[#0A0A0A] hover:bg-[#1A1A1A] text-[11px] text-[#FFFFFF] cursor-pointer"
          >
            <Grid className="h-3 w-3" />
            {gridFallback ? 'Basemap Mode' : 'Grid Mode'}
          </button>
        </div>
      </div>

      {/* Map canvas */}
      <div
        className={[
          'relative isolate z-0 w-full bg-[#000000]',
          height ? '' : 'h-[300px] sm:h-[400px] lg:h-[460px]',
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
          <svg
            viewBox={`0 0 ${width} ${svgHeight}`}
            className="w-full h-full select-none bg-[#000000]"
            role="img"
            aria-label="Wildlife activity proximity map"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <line
                key={`vx-${i}`}
                x1={i * 100}
                y1={0}
                x2={i * 100}
                y2={svgHeight}
                stroke="#1A1A1A"
                strokeWidth="1.5"
              />
            ))}
            {[1, 2, 3, 4].map((i) => (
              <line
                key={`hy-${i}`}
                x1={0}
                y1={i * 88}
                x2={width}
                y2={i * 88}
                stroke="#1A1A1A"
                strokeWidth="1.5"
              />
            ))}

            {show10KmCircles &&
              reports.map((report) => {
                const { x, y } = projectPoint(report.latitude, report.longitude);
                const stroke = getRiskStrokeColor(report.risk_level);
                const fill = getRiskFillColor(report.risk_level);
                const isSelected = report.id === selectedReportId;
                return (
                  <circle
                    key={`circle-${report.id}`}
                    cx={x}
                    cy={y}
                    r={Math.max(12, radius10KmPx)}
                    fill={fill}
                    fillOpacity={isSelected ? 0.14 : 0.05}
                    stroke={stroke}
                    strokeOpacity={isSelected ? 0.9 : 0.45}
                    strokeWidth={isSelected ? 2 : 1.2}
                    strokeDasharray="5 4"
                  />
                );
              })}

            {ownFarms.map((farm, idx) => {
              const { x, y } = projectPoint(farm.latitude, farm.longitude);
              return (
                <g key={`farm-${idx}`} transform={`translate(${x}, ${y})`}>
                  <rect
                    x={-11}
                    y={-11}
                    width={22}
                    height={22}
                    rx={4}
                    fill="#FFFFFF"
                    stroke="#000000"
                    strokeWidth={2}
                  />
                  <text
                    x={0}
                    y={4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="800"
                    fill="#000000"
                  >
                    F
                  </text>
                  <text
                    x={0}
                    y={23}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#FFFFFF"
                  >
                    {farm.farm_name}
                  </text>
                </g>
              );
            })}

            {reports.map((report) => {
              const { x, y } = projectPoint(report.latitude, report.longitude);
              const fill = getRiskFillColor(report.risk_level);
              const isSelected = report.id === selectedReportId;
              const code = SPECIES_CODE[report.animal_type] || 'WL';
              const textColor =
                report.risk_level === 'HIGH' || report.risk_level === 'MEDIUM'
                  ? '#FFFFFF'
                  : '#000000';

              return (
                <g
                  key={`marker-${report.id}`}
                  transform={`translate(${x}, ${y})`}
                  onClick={() => onSelectReport?.(report)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle
                      cx={0}
                      cy={0}
                      r={19}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                  )}
                  <circle
                    cx={0}
                    cy={0}
                    r={isSelected ? 14 : 12}
                    fill={fill}
                    stroke="#000000"
                    strokeWidth={2}
                  />
                  <text
                    x={0}
                    y={3.5}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="800"
                    fill={textColor}
                  >
                    {code}
                  </text>
                </g>
              );
            })}

            {reports.length === 0 && ownFarms.length === 0 && (
              <text
                x={width / 2}
                y={svgHeight / 2}
                textAnchor="middle"
                fontSize="13"
                fill="#A3A3A3"
              >
                No wildlife reports or farm pins to display yet.
              </text>
            )}
          </svg>
        )}
      </div>

      {/* Selected report quick strip */}
      {selectedReport && (
        <div className="px-4 py-3 border-t border-[#262626] bg-[#111111] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <MapPin className="h-3.5 w-3.5 text-[#FFFFFF]" />
            <span className="font-semibold text-[#FFFFFF]">
              {selectedReport.animal_type} ({selectedReport.animal_count})
            </span>
            <span className="text-[#A3A3A3]">
              {selectedReport.location_name ||
                selectedReport.village ||
                `${selectedReport.latitude.toFixed(4)}, ${selectedReport.longitude.toFixed(4)}`}
            </span>
            {selectedReport.distance_km !== null && (
              <Badge variant="outline">
                {selectedReport.distance_km.toFixed(1)} km from farm
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <RiskBadge risk={selectedReport.risk_level} />
            <StatusBadge status={selectedReport.status} />
          </div>
        </div>
      )}
    </div>
  );
}

export function WildlifeActivityMapView(props: WildlifeActivityMapViewProps) {
  return (
    <GoogleMapProvider>
      <WildlifeActivityMapViewInner {...props} />
    </GoogleMapProvider>
  );
}
