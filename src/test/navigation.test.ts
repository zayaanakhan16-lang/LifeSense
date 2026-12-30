import { describe, expect, it } from 'vitest';
import {
  mapGoogleManeuver,
  mapOsrmManeuver,
  parseGoogleSteps,
  parseOsrmSteps,
  progressOnRoute,
  routeFromGeometry,
  straightLineFallback,
} from '../lib/nav';
import { pointAtFraction } from '../lib/geo';

const geometry = [
  { lat: 31.55, lng: 74.32 },
  { lat: 31.555, lng: 74.325 },
  { lat: 31.56, lng: 74.33 },
];

const route = routeFromGeometry(
  geometry,
  1.4,
  6,
  'osrm',
  [
    { instruction: 'Depart', maneuver: 'depart', distanceM: 0, durationS: 0, location: geometry[0], cumulativeM: 0 },
    { instruction: 'Turn right onto Temple Road', maneuver: 'right', road: 'Temple Road', distanceM: 1000, durationS: 260, location: geometry[1], cumulativeM: 1000 },
    { instruction: 'Arrive', maneuver: 'arrive', distanceM: 0, durationS: 0, location: geometry[2], cumulativeM: 1000 },
  ],
);

describe('turn-by-turn parsing', () => {
  it('parses OSRM steps, cumulative distance and maneuvers', () => {
    const steps = parseOsrmSteps([
      { distance: 120, duration: 20, name: '', maneuver: { type: 'depart', location: [74.32, 31.55] } },
      { distance: 500, duration: 60, name: 'Temple Road', maneuver: { type: 'turn', modifier: 'slight left', location: [74.325, 31.555] } },
      { distance: 0, duration: 0, name: 'Temple Road', maneuver: { type: 'arrive', location: [74.33, 31.56] } },
    ]);
    expect(steps).toHaveLength(3);
    expect(steps[1].distanceM).toBe(500);
    expect(steps[1].cumulativeM).toBe(620);
    expect(steps[1].maneuver).toBe('slight-left');
    expect(steps[1].road).toBe('Temple Road');
    expect(steps[2].maneuver).toBe('arrive');
  });

  it('parses Google steps with instructions, road and duration', () => {
    const steps = parseGoogleSteps([
      {
        distanceMeters: 500,
        staticDuration: '120s',
        navigationInstruction: { maneuver: 'TURN_RIGHT', instructions: 'Turn right onto Main Street' },
        startLocation: { latLng: { latitude: 31.55, longitude: 74.32 } },
      },
      {
        distanceMeters: 0,
        staticDuration: '0s',
        navigationInstruction: { maneuver: 'ARRIVE', instructions: 'Arrive at destination' },
      },
    ]);
    expect(steps[0].maneuver).toBe('right');
    expect(steps[0].road).toContain('Main Street');
    expect(steps[0].durationS).toBe(120);
    expect(steps[0].cumulativeM).toBe(500);
    expect(steps[1].maneuver).toBe('arrive');
  });

  it('maps both providers into the same maneuver vocabulary', () => {
    expect(mapOsrmManeuver('turn', 'slight right')).toBe('slight-right');
    expect(mapOsrmManeuver('roundabout')).toBe('roundabout');
    expect(mapOsrmManeuver('fork', 'uturn')).toBe('uturn');
    expect(mapGoogleManeuver('TURN_SLIGHT_LEFT')).toBe('slight-left');
    expect(mapGoogleManeuver('ROUNDABOUT_LEFT')).toBe('roundabout');
    expect(mapGoogleManeuver(undefined, 'Turn left ahead')).toBe('left');
  });
});

describe('route progress', () => {
  it('reports zero progress at the origin', () => {
    const progress = progressOnRoute(geometry[0], route);
    expect(progress.fraction).toBeCloseTo(0, 2);
    expect(progress.remainingKm).toBeCloseTo(1.4, 1);
    expect(progress.arrived).toBe(false);
    expect(progress.remainingMin).toBeGreaterThan(0);
  });

  it('reports arrival at the destination', () => {
    const progress = progressOnRoute(geometry[2], route);
    expect(progress.fraction).toBeCloseTo(1, 2);
    expect(progress.remainingKm).toBeLessThan(0.03);
    expect(progress.arrived).toBe(true);
    expect(progress.remainingMin).toBe(0);
    expect(progress.stepIndex).toBe(route.steps.length - 1);
  });

  it('moves along the polyline for simulation without GPS', () => {
    const quarter = pointAtFraction(geometry, 0.25);
    const progress = progressOnRoute(quarter, route);
    expect(progress.fraction).toBeGreaterThan(0.15);
    expect(progress.fraction).toBeLessThan(0.5);
  });

  it('labels a straight-line fallback as modeled, never as live traffic', () => {
    const fallback = straightLineFallback(geometry[0], geometry[2]);
    expect(fallback.provider).toBe('osrm');
    expect(fallback.modeled).toBe(true);
    expect(fallback.trafficAware).toBe(false);
    expect(fallback.geometry).toHaveLength(2);
  });
});
