import type { Coordinate, OrsRouteResponse, RouteData, RouteSummary } from '../types'

export async function fetchPublishedRoutes() {
  const response = await fetch('/api/routes')

  if (!response.ok) {
    throw new Error(await getRouteListLoadErrorMessage(response))
  }

  return (await response.json()) as RouteSummary[]
}

export async function fetchRouteBySlug(slug: string) {
  const response = await fetch(`/api/routes/${encodeURIComponent(slug)}`)

  if (!response.ok) {
    throw new Error(await getRouteLoadErrorMessage(response))
  }

  return (await response.json()) as RouteData
}

export async function fetchWalkingRoute(start: Coordinate, end: Coordinate) {
  try {
    const response = await fetch('/api/routes/walking', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        start,
        end,
        preference: 'standard',
      }),
    })

    if (!response.ok) {
      return null
    }

    const data = (await response.json()) as OrsRouteResponse
    const coordinates = data.features?.[0]?.geometry?.coordinates

    if (!coordinates || data.features?.[0]?.geometry?.type !== 'LineString') {
      return null
    }

    const distance = data.features?.[0]?.properties?.summary?.distance
    if (typeof distance !== 'number' || !Number.isFinite(distance) || distance < 0) return null
    return { coordinates, distance }
  } catch {
    return null
  }
}

export async function fetchWalkingRouteCoordinates(start: Coordinate, end: Coordinate) {
  return (await fetchWalkingRoute(start, end))?.coordinates ?? []
}

async function getRouteListLoadErrorMessage(response: Response) {
  try {
    const data = (await response.json()) as { error?: string }
    return data.error || 'Could not load the published routes from the backend.'
  } catch {
    return 'Could not load the published routes from the backend.'
  }
}

async function getRouteLoadErrorMessage(response: Response) {
  try {
    const data = (await response.json()) as { error?: string }
    return data.error || 'Could not load the selected route from the backend.'
  } catch {
    return 'Could not load the selected route from the backend.'
  }
}
