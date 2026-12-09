import L from 'leaflet'
import { fetchWalkingRoute } from './api/routes'
import { appState } from './state'
import type { AdminCheckpointInput, Coordinate } from './types'

let map: L.Map | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let generation = 0
const legs = new Map<string, Promise<Awaited<ReturnType<typeof fetchWalkingRoute>>>>()

export function removeAdminPreview() {
  generation++
  clearTimeout(timer)
  map?.remove()
  map = null
}

export function setupAdminPreview(checkpoints: AdminCheckpointInput[]) {
  const element = document.querySelector<HTMLDivElement>('#admin-preview-map')
  if (!element) return
  map = L.map(element, { scrollWheelZoom: false }).setView([53.2194, 6.5665], 13)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map)
  void updatePreview(checkpoints)
  requestAnimationFrame(() => map?.invalidateSize())
}

export function scheduleAdminPreviewUpdate() {
  generation++
  clearTimeout(timer)
  const status = document.querySelector<HTMLParagraphElement>('#admin-preview-status')
  if (status) status.textContent = 'Waiting to calculate route length...'
  timer = setTimeout(() => void updatePreview(appState.adminRouteDraft?.checkpoints ?? []), 700)
}

async function updatePreview(checkpoints: AdminCheckpointInput[]) {
  const currentMap = map
  const status = document.querySelector<HTMLParagraphElement>('#admin-preview-status')
  if (!currentMap || !status) return
  const version = ++generation
  currentMap.eachLayer((layer) => { if (!(layer instanceof L.TileLayer)) currentMap.removeLayer(layer) })
  const selectedLat = document.querySelector<HTMLInputElement>('#admin-checkpoint-lat')
  const selectedLng = document.querySelector<HTMLInputElement>('#admin-checkpoint-lng')
  const invalidSelected = [selectedLat, selectedLng].some((input) => input && (input.value.trim() === '' || !input.validity.valid))
  const valid = checkpoints.every((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180)
  if (!valid || invalidSelected) {
    status.textContent = 'Enter valid checkpoint coordinates to preview the route.'
    return
  }
  const points = checkpoints.map(({ lat, lng }) => ({ lat, lng }))
  points.forEach((point, index) => {
    L.marker([point.lat, point.lng], {
      icon: L.divIcon({ className: 'map-marker checkpoint', html: `<span>${index + 1}</span>`, iconSize: [40, 40], iconAnchor: [20, 20] }),
      title: `Checkpoint ${index + 1}: ${checkpoints[index].title}`,
    }).addTo(currentMap)
  })
  if (points.length) currentMap.fitBounds(L.latLngBounds(points.map((point) => [point.lat, point.lng])), { padding: [30, 30], maxZoom: 16 })
  if (points.length < 2) {
    status.textContent = points.length ? 'Add another checkpoint to estimate route length.' : 'Add checkpoints to see the route preview.'
    return
  }
  status.textContent = 'Calculating route length...'
  const results = await Promise.all(points.slice(1).map((end, index) => getLeg(points[index], end)))
  if (version !== generation || map !== currentMap) return
  const bounds = L.latLngBounds(points.map((point) => [point.lat, point.lng]))
  results.forEach((result) => {
    if (!result) return
    const line = L.polyline(result.coordinates.map(([lng, lat]) => [lat, lng]), { color: '#14532d', weight: 4 }).addTo(currentMap)
    bounds.extend(line.getBounds())
  })
  currentMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 })
  status.textContent = results.some((result) => !result)
    ? 'Route length unavailable: a walking path could not be calculated for every checkpoint.'
    : `Estimated route length: ${(results.reduce((total, result) => total + (result?.distance ?? 0), 0) / 1000).toFixed(1)} km`
}

function getLeg(start: Coordinate, end: Coordinate) {
  const key = JSON.stringify([start.lat, start.lng, end.lat, end.lng])
  let leg = legs.get(key)
  if (!leg) {
    leg = fetchWalkingRoute(start, end)
    legs.set(key, leg)
    void leg.then((result) => { if (!result && legs.get(key) === leg) legs.delete(key) })
  }
  return leg
}
