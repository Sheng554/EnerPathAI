/**
 * Offline schematic map (FR-008): pure SVG, no network. Renders verified
 * DOSM Johor district outlines and real OSM industrial park polygons when
 * offline, clearly labelled schematic — not a cadastral map.
 */
import { useMemo, useRef, type MouseEvent } from 'react';
import type { LonLat } from '@/domain/geometry/polygon';
import type { MapFeature } from '@/services/contracts/ServiceAdapter';
import type { DrawnSite, LayerId } from '@/stores/gis';
import { JOHOR_DISTRICTS, JOHOR_INDUSTRIAL_PARKS, JOHOR_STATE, type GeoPolygon, type ProjectBoundaryFeature } from './johorData';
import { MAP_COLORS } from './mapStyle';

const COLOR: Record<string, string> = {
  'existing-buildings': MAP_COLORS.existing,
  'development-plots': MAP_COLORS.plot,
  'proposed-developments': MAP_COLORS.proposed,
  zones: MAP_COLORS.zone,
  'solar-resource': MAP_COLORS.solar,
  'regional-aggregate': MAP_COLORS.regional,
};

function polyToPath(geom: GeoPolygon, x: (lon: number) => number, y: (lat: number) => number): string {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  return polys
    .map((poly) =>
      poly
        .map((ring) => ring.map(([lo, la], i) => `${i ? 'L' : 'M'}${x(lo).toFixed(1)},${y(la).toFixed(1)}`).join(' ') + 'Z')
        .join(' '),
    )
    .join(' ');
}

export function SchematicMap({
  features,
  drawnSites,
  layers,
  selectedId,
  multiIds,
  projectBoundary,
  focus,
  drawing,
  draftRing,
  onFeatureClick,
  onMapClick,
  onMapDoubleClick,
}: {
  features: MapFeature[];
  drawnSites: DrawnSite[];
  layers: Record<LayerId, boolean>;
  selectedId: string | null;
  multiIds: string[];
  projectBoundary?: ProjectBoundaryFeature | null;
  focus: LonLat | null;
  drawing: boolean;
  draftRing: LonLat[];
  onFeatureClick: (id: string | null) => void;
  onMapClick: (p: LonLat) => void;
  onMapDoubleClick: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const bbox = useMemo<[number, number, number, number]>(() => {
    if (!focus) return JOHOR_STATE.bbox;
    const d = 0.015;
    return [focus[0] - d * 1.6, focus[1] - d, focus[0] + d * 1.6, focus[1] + d];
  }, [focus]);

  const W = 1000;
  const H = 560;
  const x = (lon: number) => ((lon - bbox[0]) / (bbox[2] - bbox[0])) * W;
  const y = (lat: number) => H - ((lat - bbox[1]) / (bbox[3] - bbox[1])) * H;
  const path = (ring: LonLat[]) => ring.map(([lo, la], i) => `${i ? 'L' : 'M'}${x(lo).toFixed(1)},${y(la).toFixed(1)}`).join(' ') + 'Z';
  const sel = new Set([selectedId, ...multiIds].filter(Boolean));

  const toLonLat = (e: MouseEvent): LonLat => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    return [bbox[0] + (px / W) * (bbox[2] - bbox[0]), bbox[1] + ((H - py) / H) * (bbox[3] - bbox[1])];
  };

  const visible = features.filter((f) => layers[f.layer as LayerId] !== false);
  const markers = features.filter((f) => f.id === 'FEAT-BUILDING-A' || f.id === 'FEAT-PLOT-B' || f.id === 'FEAT-BUILDING-C');

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid meet"
      className="absolute inset-0 h-full w-full bg-[#0e1214]"
      role="application"
      aria-label="Offline schematic map of Johor"
      onClick={(e) => (drawing ? onMapClick(toLonLat(e)) : onFeatureClick(null))}
      onDoubleClick={() => drawing && onMapDoubleClick()}
      style={{ cursor: drawing ? 'crosshair' : 'default' }}
    >
      {/* Verified DOSM Johor districts (offline vector fallback) */}
      {layers.districts &&
        JOHOR_DISTRICTS.map((dist) => (
          <path
            key={dist.id}
            d={polyToPath(dist.geometry, x, y)}
            fill="#141a1e"
            stroke="#2c3740"
            strokeWidth={1}
          />
        ))}
      {/* Verified OSM industrial park polygons */}
      {layers['industrial-parks'] &&
        JOHOR_INDUSTRIAL_PARKS.map((park) => (
          <path
            key={park.id}
            d={polyToPath(park.geometry, x, y)}
            fill={MAP_COLORS.parkFill}
            fillOpacity={0.14}
            stroke={MAP_COLORS.parkLine}
            strokeWidth={1.1}
          />
        ))}
      {/* Active project persistent industrial park / site boundary */}
      {projectBoundary && (
        <path
          d={polyToPath(projectBoundary.geometry, x, y)}
          fill={MAP_COLORS.projectBoundaryFill}
          fillOpacity={0.14}
          stroke={MAP_COLORS.projectBoundaryLine}
          strokeWidth={2.2}
          pointerEvents="none"
        />
      )}
      {visible.map((f) => (
        <path
          key={f.id}
          d={path(f.ring)}
          fill={COLOR[f.layer] ?? '#888'}
          fillOpacity={0.28}
          stroke={sel.has(f.id) ? MAP_COLORS.selectedOutline : COLOR[f.layer]}
          strokeWidth={sel.has(f.id) ? 2.6 : 1.3}
          strokeDasharray={f.geometryStatus === 'SIMULATED' ? '6 4' : undefined}
          onClick={(e) => {
            if (drawing) return;
            e.stopPropagation();
            onFeatureClick(f.id);
          }}
          style={{ cursor: drawing ? 'crosshair' : 'pointer' }}
        >
          <title>{`${f.name} — ${f.geometryStatus.toLowerCase()} geometry`}</title>
        </path>
      ))}
      {drawnSites.map((d) => (
        <path key={d.id} d={path(d.ring)} fill="#ffffff" fillOpacity={0.12} stroke={sel.has(d.id) ? MAP_COLORS.selectedOutline : '#fff'} strokeDasharray="2 3" strokeWidth={2} onClick={(e) => { e.stopPropagation(); onFeatureClick(d.id); }} />
      ))}
      {draftRing.length > 0 && (
        <>
          <polyline points={draftRing.map(([lo, la]) => `${x(lo)},${y(la)}`).join(' ')} fill="none" stroke="#fff" strokeWidth={2} strokeDasharray="3 3" />
          {draftRing.map(([lo, la], i) => (
            <circle key={i} cx={x(lo)} cy={y(la)} r={5} fill={MAP_COLORS.selected} stroke="#0c110f" />
          ))}
        </>
      )}
      {markers.map((m) => {
        const mx = x(m.anchor[0]);
        const my = y(m.anchor[1]);
        const boxW = Math.max(175, m.name.length * 5.6);
        const flipLeft = m.id === 'FEAT-PLOT-B' || mx + 12 + boxW > W - 16;
        const boxX = flipLeft ? -(boxW + 12) : 12;
        return (
          <g key={m.id} transform={`translate(${mx},${my})`} onClick={(e) => { e.stopPropagation(); onFeatureClick(m.id); }} style={{ cursor: 'pointer' }}>
            <circle r={5.5} fill={m.id === 'FEAT-BUILDING-A' ? MAP_COLORS.existing : MAP_COLORS.plot} stroke="#0d1114" strokeWidth={2} />
            <rect x={boxX} y={-22} rx={6} width={boxW} height={32} fill="rgba(13,17,20,.9)" stroke={m.id === 'FEAT-BUILDING-A' ? MAP_COLORS.existing : MAP_COLORS.plot} />
            <text x={boxX + 8} y={-8} fill="#fef3c7" fontSize={11.5} fontWeight={600}>
              {m.id === 'FEAT-PLOT-B' ? 'EBP9 / IBTEC Sedenak (approx.)' : 'i-Park@Indahpura (approx.)'}
            </text>
            <text x={boxX + 8} y={5} fill="#cbd5e1" fontSize={10}>
              {m.id === 'FEAT-PLOT-B' ? 'Future plot · simulated' : m.id === 'FEAT-BUILDING-C' ? 'Installed PV · simulated' : 'Account building · simulated'}
            </text>
          </g>
        );
      })}
      <text x={W - 20} y={H - 20} textAnchor="end" fill="#87938b" fontSize={11}>
        OFFLINE SCHEMATIC — DOSM districts &amp; OSM parks; not a cadastral map.
      </text>
    </svg>
  );
}
