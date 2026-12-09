import L from 'leaflet'
import { fetchWalkingRouteCoordinates } from './api/routes'
import { appState } from './state'
import type { Checkpoint, Coordinate } from './types'
import { escapeHtml } from './utils'

export async function setupLeafletMap(
  currentLocation: Coordinate,
  nextCheckpoint: Checkpoint,
  render: () => void,
) {
  const mapElement = document.querySelector<HTMLDivElement>('#map-view')

  if (!mapElement) {
    return
  }

  const map = L.map(mapElement, {
    center: [currentLocation.lat, currentLocation.lng],
    zoom: 16,
    zoomControl: true,
    scrollWheelZoom: true,
  })

  appState.activeMap = map

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map)

  const checkpointLatLng = L.latLng(nextCheckpoint.lat, nextCheckpoint.lng)
  const activeLocation = getActiveLocation()

  L.marker(checkpointLatLng, {
    icon: createMapIcon(String(appState.activeCheckpointIndex + 1), 'checkpoint'),
    keyboard: true,
    title: nextCheckpoint.title,
  })
    .addTo(map)
    .bindPopup(nextCheckpoint.title)

  if (appState.isTestingModeEnabled) {
    map.on('click', (event) => {
      appState.mockedUserLocation = {
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      }
      appState.gpsStatus = 'Using a mock GPS location in testing mode.'
      render()
    })
  }

  if (!activeLocation) {
    setRoutingStatus(getEmptyRouteStatusMessage())
    map.setView(checkpointLatLng, 16)
    requestAnimationFrame(() => map.invalidateSize())
    return
  }

  const currentLatLng = L.latLng(activeLocation.lat, activeLocation.lng)

  const currentLocationMarker = L.marker(currentLatLng, {
    icon: createCurrentLocationIcon(),
    draggable: appState.isTestingModeEnabled,
    keyboard: true,
    title: appState.isTestingModeEnabled ? 'Mock GPS location' : 'Your current GPS location',
  }).addTo(map)
  appState.activeCurrentLocationMarker = currentLocationMarker

  if (appState.isTestingModeEnabled) {
    currentLocationMarker.on('dragend', () => {
      const position = currentLocationMarker.getLatLng()
      appState.mockedUserLocation = {
        lat: position.lat,
        lng: position.lng,
      }
      appState.gpsStatus = 'Using a mock GPS location in testing mode.'
      render()
    })
  }

  setRoutingStatus('Calculating walking route...')
  const routedPath = (await fetchWalkingRouteCoordinates(activeLocation, nextCheckpoint)).map(([lng, lat]) =>
    L.latLng(lat, lng),
  )

  if (map !== appState.activeMap) {
    return
  }

  const routeLine =
    routedPath.length > 1
      ? L.polyline(routedPath, {
          color: '#14532d',
          weight: 5,
          opacity: 0.9,
        })
      : L.polyline([currentLatLng, checkpointLatLng], {
          color: '#14532d',
          dashArray: '8 8',
          weight: 5,
          opacity: 0.7,
        })

  routeLine.addTo(map)
  setRoutingStatus(
    routedPath.length > 1
      ? ''
      : 'Using a direct line until the routed path is available.',
  )

  map.fitBounds(routeLine.getBounds(), {
    padding: [32, 32],
    maxZoom: 17,
  })

  requestAnimationFrame(() => map.invalidateSize())
}

export function getActiveLocation() {
  return appState.isTestingModeEnabled ? appState.mockedUserLocation : appState.userLocation
}

export function updateCompassMarker() {
  if (appState.isTestingModeEnabled || !appState.activeCurrentLocationMarker) return

  const element = appState.activeCurrentLocationMarker.getElement()
  const arrow = element?.querySelector<HTMLElement>('.compass-arrow')
  if (arrow && appState.compassHeading !== null) {
    arrow.style.transform = `rotate(${appState.compassHeading}deg)`
  } else if ((appState.compassHeading !== null) !== Boolean(arrow)) {
    appState.activeCurrentLocationMarker.setIcon(createCurrentLocationIcon())
  }
}

function createCurrentLocationIcon() {
  if (appState.isTestingModeEnabled) return createMapIcon('Test', 'current')
  if (appState.compassHeading === null) return createMapIcon('You', 'current')

  return L.divIcon({
    className: 'compass-marker',
    html: `<svg class="compass-arrow" style="transform: rotate(${appState.compassHeading}deg)" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 L35 35 L20 28 L5 35 Z" /></svg>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  })
}

export function setRoutingStatus(message: string) {
  appState.routingStatus = message
  const statusElement = document.querySelector<HTMLParagraphElement>('#routing-status')

  if (statusElement) {
    statusElement.textContent = message
  }
}

function getEmptyRouteStatusMessage() {
  return appState.isTestingModeEnabled
    ? 'No mock GPS location is active, so no walking path is calculated.'
    : 'Waiting for your GPS location to show the route to the next checkpoint.'
}

function createMapIcon(label: string, markerType: 'current' | 'checkpoint') {
  return L.divIcon({
    className: `map-marker ${markerType}`,
    html: `<span>${escapeHtml(label)}</span>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  })
}
