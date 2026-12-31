/**
 * Deterministic WGS84 geodesic fixtures for WildGuard Section 20 acceptance tests.
 *
 * Origin (Farmer A / Elephant sighting): 11.6643, 76.2711
 * Bearings:
 *  - Farmer B: 3.00 km East (90 deg)
 *  - Farmer C: 8.00 km North (0 deg)
 *  - Farmer D: 12.00 km South (180 deg) -> outside 10 km radius
 *  - Farmer E (multi-farm):
 *      Farm E1: 11.50 km West (270 deg) -> outside 10 km
 *      Farm E2: 1.50 km Northeast (45 deg) -> inside 10 km (HIGH risk)
 */

const EARTH_RADIUS_M = 6371008.8;

export function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

export function toDegrees(rad) {
  return (rad * 180) / Math.PI;
}

/**
 * Haversine geodesic distance in kilometers between two WGS84 points.
 */
export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const dPhi = toRadians(lat2 - lat1);
  const dLambda = toRadians(lon2 - lon1);

  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (EARTH_RADIUS_M * c) / 1000;
}

/**
 * Destination point given start point, initial bearing (deg), and distance (km).
 */
export function destinationPoint(lat, lon, bearingDeg, distanceKm) {
  const delta = (distanceKm * 1000) / EARTH_RADIUS_M;
  const theta = toRadians(bearingDeg);
  const phi1 = toRadians(lat);
  const lambda1 = toRadians(lon);

  const sinPhi2 =
    Math.sin(phi1) * Math.cos(delta) +
    Math.cos(phi1) * Math.sin(delta) * Math.cos(theta);
  const phi2 = Math.asin(sinPhi2);

  const y = Math.sin(theta) * Math.sin(delta) * Math.cos(phi1);
  const x = Math.cos(delta) - Math.sin(phi1) * sinPhi2;
  const lambda2 = lambda1 + Math.atan2(y, x);

  return {
    latitude: Number(toDegrees(phi2).toFixed(6)),
    longitude: Number((((toDegrees(lambda2) + 540) % 360) - 180).toFixed(6)),
  };
}

export const ORIGIN_FARMER_A = {
  latitude: 11.6643,
  longitude: 76.2711,
};

export const SECTION_20_POINTS = {
  farmerA: { ...ORIGIN_FARMER_A, expectedDistanceKm: 0 },
  farmerB: { ...destinationPoint(ORIGIN_FARMER_A.latitude, ORIGIN_FARMER_A.longitude, 90, 3.0), expectedDistanceKm: 3.0 },
  farmerC: { ...destinationPoint(ORIGIN_FARMER_A.latitude, ORIGIN_FARMER_A.longitude, 0, 8.0), expectedDistanceKm: 8.0 },
  farmerD: { ...destinationPoint(ORIGIN_FARMER_A.latitude, ORIGIN_FARMER_A.longitude, 180, 12.0), expectedDistanceKm: 12.0 },
  farmerE_far: { ...destinationPoint(ORIGIN_FARMER_A.latitude, ORIGIN_FARMER_A.longitude, 270, 11.5), expectedDistanceKm: 11.5 },
  farmerE_near: { ...destinationPoint(ORIGIN_FARMER_A.latitude, ORIGIN_FARMER_A.longitude, 45, 1.5), expectedDistanceKm: 1.5 },
};
