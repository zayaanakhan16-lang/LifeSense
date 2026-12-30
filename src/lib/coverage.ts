import type { Capability, Facility, LatLng } from '../types';
import { haversineKm } from './geo';

export interface CoverageCell {
  id: string;
  center: LatLng;
  nearestEmergencyKm: number;
  travelMin: number;
  gap: boolean;
}

export interface CoverageSummary {
  method: 'area-grid-modeled';
  populationWeighted: false;
  cells: CoverageCell[];
  totalCells: number;
  gapCells: number;
  percentAreaCovered: number;
  percentOutside60: number;
  emergencyCapableFacilities: number;
  ambulanceStations: number;
  evidenceCounts: Record<string, number>;
  capabilityCounts: Record<string, number>;
  gaps: CoverageCell[];
  preposition: LatLng | null;
}

const MODEL_SPEED_KMH = 30;

function hasEmergencyCapability(facility: Facility): boolean {
  return facility.documentedEmergency
    || facility.capabilities.includes('emergency')
    || facility.types.includes('hospital')
    || facility.tags.emergency === 'yes';
}

function gridPoints(center: LatLng, radiusKm: number, steps: number): LatLng[] {
  const points: LatLng[] = [];
  const latStep = (radiusKm / 111) / steps;
  const lngStep = (radiusKm / (111 * Math.max(0.2, Math.cos((center.lat * Math.PI) / 180)))) / steps;
  for (let row = -steps; row <= steps; row += 1) {
    for (let col = -steps; col <= steps; col += 1) {
      const lat = center.lat + row * latStep;
      const lng = center.lng + col * lngStep;
      if (haversineKm(center, { lat, lng }) <= radiusKm) points.push({ lat, lng });
    }
  }
  return points;
}

export function computeCoverage(
  facilities: Facility[],
  center: LatLng,
  radiusKm: number,
  steps = 3,
  speedKmh = MODEL_SPEED_KMH,
): CoverageSummary {
  const emergencyFacilities = facilities.filter(hasEmergencyCapability);
  const points = gridPoints(center, radiusKm, steps);
  const cells: CoverageCell[] = points.map((point) => {
    let nearest = Infinity;
    for (const facility of emergencyFacilities) {
      nearest = Math.min(nearest, haversineKm(point, facility.location));
    }
    const travelMin = Number.isFinite(nearest) ? (nearest / speedKmh) * 60 : 999;
    return {
      id: `${point.lat.toFixed(4)}:${point.lng.toFixed(4)}`,
      center: point,
      nearestEmergencyKm: Number.isFinite(nearest) ? Math.round(nearest * 10) / 10 : 999,
      travelMin: Math.round(travelMin),
      gap: travelMin > 60,
    };
  });
  const gapCells = cells.filter((cell) => cell.gap);
  const evidenceCounts: Record<string, number> = {};
  const capabilityCounts: Record<string, number> = {};
  for (const facility of facilities) {
    evidenceCounts[facility.evidence] = (evidenceCounts[facility.evidence] ?? 0) + 1;
    for (const capability of facility.capabilities) {
      capabilityCounts[capability] = (capabilityCounts[capability] ?? 0) + 1;
    }
  }
  const gaps = [...gapCells].sort((a, b) => b.travelMin - a.travelMin);
  const preposition = gaps.length > 0
    ? gaps.slice(0, Math.max(1, Math.ceil(gaps.length / 4))).reduce(
      (total, cell) => ({ lat: total.lat + cell.center.lat, lng: total.lng + cell.center.lng }),
      { lat: 0, lng: 0 },
    )
    : null;
  const prepositionCount = Math.max(1, Math.ceil(gaps.length / 4));
  return {
    method: 'area-grid-modeled',
    populationWeighted: false,
    cells,
    totalCells: cells.length,
    gapCells: gapCells.length,
    percentAreaCovered: cells.length ? Math.round(((cells.length - gapCells.length) / cells.length) * 100) : 0,
    percentOutside60: cells.length ? Math.round((gapCells.length / cells.length) * 100) : 0,
    emergencyCapableFacilities: emergencyFacilities.length,
    ambulanceStations: facilities.filter((facility) => facility.ambulance).length,
    evidenceCounts,
    capabilityCounts,
    gaps: gaps.slice(0, 5),
    preposition: preposition
      ? { lat: preposition.lat / prepositionCount, lng: preposition.lng / prepositionCount }
      : null,
  };
}

export function coverageLabel(summary: CoverageSummary): string {
  return `${summary.percentAreaCovered}% area within 60 min (modeled; no population raster)`;
}

export function topCapabilities(summary: CoverageSummary, limit = 6): Array<[Capability, number]> {
  return Object.entries(summary.capabilityCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([capability, count]) => [capability as Capability, count]);
}
