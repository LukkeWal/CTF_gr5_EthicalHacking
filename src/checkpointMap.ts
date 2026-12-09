import L from 'leaflet'
import type { AdminCheckpointInput } from './types'

let map: L.Map | null = null
let marker: L.Marker | null = null

export function removeCheckpointMap() {
  map?.remove()
  map = null
  marker = null
}

export function setupCheckpointMap(checkpoint: AdminCheckpointInput, number: number) {
  const element = document.querySelector<HTMLDivElement>('#admin-checkpoint-map')
  if (!element) return
  const valid = Number.isFinite(checkpoint.lat) && Math.abs(checkpoint.lat) <= 90 &&
    Number.isFinite(checkpoint.lng) && Math.abs(checkpoint.lng) <= 180
  const center: L.LatLngExpression = valid ? [checkpoint.lat, checkpoint.lng] : [53.2194, 6.5665]
  const currentMap = L.map(element, { scrollWheelZoom: false }).setView(center, 16)
  map = currentMap
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(currentMap)
  marker = L.marker(center, {
    icon: L.divIcon({
      className: 'map-marker checkpoint',
      html: `<span>${number}</span>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    }),
    title: `Checkpoint ${number}`,
  }).addTo(currentMap)
  if (!valid) marker.remove()
  currentMap.on('click', (event) => {
    const lat = document.querySelector<HTMLInputElement>('#admin-checkpoint-lat')
    const lng = document.querySelector<HTMLInputElement>('#admin-checkpoint-lng')
    if (!lat || !lng) return
    const location = event.latlng.wrap()
    lat.value = location.lat.toFixed(6)
    lng.value = location.lng.toFixed(6)
    lat.dispatchEvent(new Event('input', { bubbles: true }))
  })
  requestAnimationFrame(() => { if (map === currentMap) currentMap.invalidateSize() })
}

export function updateCheckpointMap() {
  const lat = document.querySelector<HTMLInputElement>('#admin-checkpoint-lat')
  const lng = document.querySelector<HTMLInputElement>('#admin-checkpoint-lng')
  if (!map || !marker || !lat || !lng) return
  if (!lat.value.trim() || !lng.value.trim() || !lat.validity.valid || !lng.validity.valid) {
    marker.remove()
    return
  }
  const position: L.LatLngExpression = [Number(lat.value), Number(lng.value)]
  marker.setLatLng(position).addTo(map)
  map.panTo(position)
}
