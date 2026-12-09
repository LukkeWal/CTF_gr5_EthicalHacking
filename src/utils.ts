import type { Coordinate } from './types'

export function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function getSafeMediaUrl(value: string | null) {
  if (!value) {
    return null
  }

  try {
    const url = new URL(value, window.location.origin)

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null
    }

    return url.toString()
  } catch {
    return null
  }
}

export function getDistanceInMeters(start: Coordinate, end: Coordinate) {
  const earthRadius = 6371e3
  const startLat = (start.lat * Math.PI) / 180
  const endLat = (end.lat * Math.PI) / 180
  const deltaLat = ((end.lat - start.lat) * Math.PI) / 180
  const deltaLng = ((end.lng - start.lng) * Math.PI) / 180
  const haversine =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(startLat) * Math.cos(endLat) * Math.sin(deltaLng / 2) ** 2

  return earthRadius * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
}
