// domain/geofence.logic.ts

import { GeofenceType, GeofenceValidationStatus } from "../../generated/prisma/client.js";

// Rayon de la Terre en mètres
const EARTH_RADIUS_METERS = 6371000;

/**
 * Calcul de la distance Haversine entre deux points GPS
 */
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METERS * c;
}

/**
 * Vérifie si un point est à l'intérieur d'un polygon (Ray Casting Algorithm)
 */
export function isPointInPolygon(
  point: [number, number], // [lng, lat]
  polygon: [number, number][] // [[lng, lat], ...]
): boolean {
  const [x, y] = point;
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];

    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Calcule la distance minimale entre un point et un polygon
 */
export function distanceToPolygon(
  point: [number, number],
  polygon: [number, number][]
): number {
  let minDistance = Infinity;

  for (let i = 0; i < polygon.length - 1; i++) {
    const segmentStart = polygon[i];
    const segmentEnd = polygon[i + 1];
    const distance = distanceToSegment(point, segmentStart, segmentEnd);
    minDistance = Math.min(minDistance, distance);
  }

  return minDistance;
}

/**
 * Distance d'un point à un segment de ligne
 */
function distanceToSegment(
  point: [number, number],
  segStart: [number, number],
  segEnd: [number, number]
): number {
  // Approximation simple: distance au point le plus proche sur le segment
  // Pour une V1, on peut simplifier en prenant la distance min aux deux extrémités
  const d1 = haversineDistance(point[1], point[0], segStart[1], segStart[0]);
  const d2 = haversineDistance(point[1], point[0], segEnd[1], segEnd[0]);
  return Math.min(d1, d2);
}

/**
 * Interface pour le résultat de validation
 */
export interface GeofenceValidationResult {
  status: GeofenceValidationStatus;
  distanceMeters: number | null;
  message: string;
}

/**
 * Valide un point GPS par rapport à un geofence
 */
export function validatePointAgainstGeofence(
  scanLat: number,
  scanLng: number,
  scanAccuracy: number | null,
  geofence: {
    type: GeofenceType;
    geometry: string;
    radiusMeters: number | null;
    toleranceMeters: number;
    minAccuracyMeters: number | null;
    isEnabled: boolean;
  }
): GeofenceValidationResult {
  // 1. Vérifier si le geofence est activé
  if (!geofence.isEnabled) {
    return {
      status: "UNKNOWN",
      distanceMeters: null,
      message: "Geofence is disabled",
    };
  }

  // 2. Vérifier la précision GPS minimale
  if (
    geofence.minAccuracyMeters &&
    scanAccuracy &&
    scanAccuracy > geofence.minAccuracyMeters
  ) {
    return {
      status: "UNKNOWN",
      distanceMeters: null,
      message: `GPS accuracy ${scanAccuracy}m exceeds minimum ${geofence.minAccuracyMeters}m`,
    };
  }

  // 3. Parser la géométrie
  const geoJson = JSON.parse(geofence.geometry);
  
  // Tolérance effective = tolérance configurée + précision GPS
  const effectiveTolerance =
    geofence.toleranceMeters + (scanAccuracy ?? 0);

  // 4. Validation selon le type
  if (geofence.type === "CIRCLE") {
    return validateAgainstCircle(
      scanLat,
      scanLng,
      geoJson.coordinates,
      geofence.radiusMeters!,
      effectiveTolerance
    );
  } else {
    return validateAgainstPolygon(
      scanLat,
      scanLng,
      geoJson.coordinates[0], // Premier anneau du polygon
      effectiveTolerance
    );
  }
}

function validateAgainstCircle(
  scanLat: number,
  scanLng: number,
  center: [number, number], // [lng, lat]
  radiusMeters: number,
  toleranceMeters: number
): GeofenceValidationResult {
  const distance = haversineDistance(
    scanLat,
    scanLng,
    center[1], // lat du centre
    center[0]  // lng du centre
  );

  if (distance <= radiusMeters) {
    return {
      status: "INSIDE",
      distanceMeters: distance,
      message: `Inside circle (${distance.toFixed(1)}m from center)`,
    };
  } else if (distance <= radiusMeters + toleranceMeters) {
    return {
      status: "BORDERLINE",
      distanceMeters: distance,
      message: `Within tolerance zone (${distance.toFixed(1)}m from center, tolerance: ${toleranceMeters}m)`,
    };
  } else {
    return {
      status: "OUTSIDE",
      distanceMeters: distance,
      message: `Outside circle (${distance.toFixed(1)}m from center, max: ${radiusMeters + toleranceMeters}m)`,
    };
  }
}

function validateAgainstPolygon(
  scanLat: number,
  scanLng: number,
  polygon: [number, number][],
  toleranceMeters: number
): GeofenceValidationResult {
  const point: [number, number] = [scanLng, scanLat];

  if (isPointInPolygon(point, polygon)) {
    return {
      status: "INSIDE",
      distanceMeters: 0,
      message: "Inside polygon",
    };
  }

  // Calculer la distance au bord
  const distanceToBorder = distanceToPolygon(point, polygon);

  if (distanceToBorder <= toleranceMeters) {
    return {
      status: "BORDERLINE",
      distanceMeters: distanceToBorder,
      message: `Within tolerance zone (${distanceToBorder.toFixed(1)}m from border)`,
    };
  }

  return {
    status: "OUTSIDE",
    distanceMeters: distanceToBorder,
    message: `Outside polygon (${distanceToBorder.toFixed(1)}m from border)`,
  };
}