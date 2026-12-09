import { fetchRouteBySlug } from '../api/routes'
import { populateCheckpointContent } from '../checkpointContent'
import { feedbackFormUrl } from '../feedback'
import { getActiveLocation, setupLeafletMap, updateCompassMarker } from '../map'
import { isRoutePageOpen } from '../navigation'
import { appState, areTestingControlsAvailable } from '../state'
import type { Checkpoint } from '../types'
import { escapeHtml, getDistanceInMeters } from '../utils'

export function renderRoutePage(
  app: HTMLDivElement,
  requestedRouteSlug: string,
  render: () => void,
) {
  const currentRouteLoadError =
    appState.routeLoadTargetSlug === requestedRouteSlug ? appState.routeLoadError : ''
  const isCurrentRouteLoading =
    appState.isRouteLoading && appState.routeLoadTargetSlug === requestedRouteSlug

  if (!appState.routeData || appState.routeData.slug !== requestedRouteSlug) {
    if (!isCurrentRouteLoading && !currentRouteLoadError) {
      void loadRouteBySlug(requestedRouteSlug, render)
    }

    app.innerHTML = `
      <main class="route-page">
        <header class="route-topbar">
          <a href="#" aria-label="Return to landing page">Home</a>
        </header>

        <section class="route-state" aria-live="polite">
          <h1>${currentRouteLoadError ? 'Route unavailable' : 'Loading route'}</h1>
          <p>${escapeHtml(currentRouteLoadError || 'Fetching the selected route and checkpoints from the backend.')}</p>
          ${
            currentRouteLoadError
              ? '<button class="button primary" id="retry-route-load" type="button">Retry loading route</button>'
              : ''
          }
        </section>
      </main>
    `

    document
      .querySelector<HTMLButtonElement>('#retry-route-load')
      ?.addEventListener('click', () => void loadRouteBySlug(requestedRouteSlug, render, true))

    return
  }

  const activeRoute = appState.routeData

  if (activeRoute.checkpoints.length === 0) {
    app.innerHTML = `
      <main class="route-page">
        <header class="route-topbar">
          <a href="#" aria-label="Return to landing page">Home</a>
        </header>

        <section class="route-state" aria-live="polite">
          <h1>No checkpoints configured</h1>
          <p>The route exists, but it does not have any checkpoints yet.</p>
        </section>
      </main>
    `
    return
  }

  if (appState.activeCheckpointIndex > activeRoute.checkpoints.length - 1) {
    appState.activeCheckpointIndex = activeRoute.checkpoints.length - 1
  }

  const nextCheckpoint = activeRoute.checkpoints[appState.activeCheckpointIndex]
  const activeLocation = getActiveLocation()
  const mapLocation = activeLocation ?? nextCheckpoint
  const distance = activeLocation ? getDistanceInMeters(activeLocation, nextCheckpoint) : null
  const canOpenCheckpoint = canOpenCheckpointScreen(nextCheckpoint, distance)
  const canProceed = appState.activeCheckpointIndex < activeRoute.checkpoints.length - 1

  appState.activeMap?.remove()
  appState.activeMap = null
  appState.activeCurrentLocationMarker = null

  app.innerHTML = `
    <main class="route-page ${appState.isMapFullscreen ? 'map-fullscreen' : ''}">
      <header class="route-topbar">
        <a href="#" aria-label="Return to landing page">Home</a>
      </header>

      <section class="route-map-section" aria-labelledby="route-title">
        <div class="route-summary">
          <p class="eyebrow">${escapeHtml(activeRoute.title)}</p>
          ${
            activeRoute.description
              ? `<p class="route-description">${escapeHtml(activeRoute.description)}</p>`
              : ''
          }
          <h1 id="route-title">To ${escapeHtml(nextCheckpoint.title)}</h1>
          <p id="gps-error" role="status">${escapeHtml(appState.isTestingModeEnabled ? '' : appState.gpsError)}</p>
          <p id="checkpoint-access-status">${escapeHtml(getCheckpointAccessStatus(nextCheckpoint, distance))}</p>
          <p id="routing-status">${escapeHtml(appState.routingStatus)}</p>
        </div>

        <div class="map-stage">
          <div class="map-view" id="map-view" aria-label="Interactive OpenStreetMap route view"></div>
          <button class="map-fullscreen-toggle" id="toggle-map-fullscreen" type="button" aria-label="${appState.isMapFullscreen ? 'Exit fullscreen' : 'Fullscreen map'}" title="${appState.isMapFullscreen ? 'Exit fullscreen' : 'Fullscreen map'}" aria-pressed="${appState.isMapFullscreen}">
            ${appState.isMapFullscreen
              ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l6 6M5 10h5V5M20 4l-6 6m0-5v5h5M4 20l6-6m-5 0h5v5m10 1-6-6m0 5v-5h5"/></svg>'
              : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 10 4 4m0 5V4h5m5 6 6-6m-5 0h5v5M10 14l-6 6m0-5v5h5m5-6 6 6m-5 0h5v-5"/></svg>'}
          </button>
          <button class="button primary fullscreen-checkpoint" id="fullscreen-open-checkpoint" type="button" ${distance !== null && distance <= 25 ? '' : 'hidden'}>
            Open checkpoint screen
          </button>
        </div>
      </section>

      <section class="route-controls" aria-label="Route controls">
        <button class="button primary" id="open-checkpoint" type="button" ${canOpenCheckpoint ? '' : 'disabled'}>
          Open checkpoint screen
        </button>
      </section>

      ${
        areTestingControlsAvailable
          ? `
            <section class="testing-panel" aria-label="Development testing controls">
              <label class="testing-toggle">
                <input id="testing-mode-toggle" type="checkbox" ${appState.isTestingModeEnabled ? 'checked' : ''} />
                <span>Testing mode</span>
              </label>
              <p class="testing-help">
                ${
                  appState.isTestingModeEnabled
                    ? 'Click the map to place a mock GPS marker, then drag it to simulate movement.'
                    : 'Enable testing mode to place and drag a mock GPS marker on the map.'
                }
              </p>
              ${
                appState.isTestingModeEnabled
                  ? '<button class="button secondary" id="clear-test-location" type="button">Clear test location</button>'
                  : ''
              }
            </section>
          `
          : ''
      }

      ${
        appState.isCheckpointSheetOpen
          ? `
            <section class="checkpoint-sheet" aria-labelledby="checkpoint-title">
              <div class="checkpoint-sheet-handle" role="slider" tabindex="0" aria-label="Checkpoint panel height" aria-orientation="vertical" aria-valuemin="20" aria-valuemax="95" aria-valuenow="65" aria-valuetext="65% of screen">
                <span></span>
              </div>
              <div class="checkpoint-sheet-body">
                <h2 id="checkpoint-title">${escapeHtml(nextCheckpoint.title)}</h2>
                <div class="checkpoint-content" id="checkpoint-content"></div>
                ${canProceed
                  ? '<button class="button primary" id="next-checkpoint" type="button">Proceed to next checkpoint</button>'
                  : `<p>End of route. Thank you for participating! If you have time, please share your feedback.</p>
                     <a class="button primary" href="${feedbackFormUrl}" target="_blank" rel="noopener noreferrer">Fill in feedback form</a>`}
              </div>
            </section>
          `
          : ''
      }
    </main>
  `

  void setupLeafletMap(mapLocation, nextCheckpoint, render)
  setupRouteControls(render)

  if (!appState.isTestingModeEnabled && !appState.hasRequestedLocation) {
    appState.hasRequestedLocation = true
    requestLocation(render)
  }

  if (appState.isCheckpointSheetOpen) {
    populateCheckpointContent(nextCheckpoint.contentBlocks)
    setupCheckpointSheet()
  }
}


function setupCheckpointSheet() {
  const sheet = document.querySelector<HTMLElement>('.checkpoint-sheet')
  const handle = document.querySelector<HTMLElement>('.checkpoint-sheet-handle')
  if (!sheet || !handle) return

  let height = 65
  const setHeight = (value: number) => {
    height = Math.max(20, Math.min(95, value))
    sheet.style.height = `${height}dvh`
    handle.setAttribute('aria-valuenow', String(Math.round(height)))
    handle.setAttribute('aria-valuetext', `${Math.round(height)}% of screen`)
  }

  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    handle.setPointerCapture(event.pointerId)
    const startY = event.clientY
    const startHeight = height
    const move = (moveEvent: PointerEvent) => {
      setHeight(startHeight + ((startY - moveEvent.clientY) / window.innerHeight) * 100)
    }
    const end = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', end)
      handle.removeEventListener('pointercancel', end)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', end)
    handle.addEventListener('pointercancel', end)
  })
  handle.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp') setHeight(height + 5)
    else if (event.key === 'ArrowDown') setHeight(height - 5)
    else if (event.key === 'Home') setHeight(20)
    else if (event.key === 'End') setHeight(95)
    else return
    event.preventDefault()
  })
}

async function loadRouteBySlug(slug: string, render: () => void, forceReload = false) {
  if (!slug) {
    return
  }

  if (
    (appState.isRouteLoading && appState.routeLoadTargetSlug === slug) ||
    (appState.routeData?.slug === slug && !forceReload)
  ) {
    return
  }

  appState.isRouteLoading = true
  appState.routeLoadTargetSlug = slug
  appState.routeLoadError = ''
  appState.isCheckpointSheetOpen = false
  appState.activeCheckpointIndex = 0
  render()

  try {
    appState.routeData = await fetchRouteBySlug(slug)
    appState.selectedRouteSlug = appState.routeData.slug
    appState.activeCheckpointIndex = 0
  } catch (error) {
    appState.routeLoadError =
      error instanceof Error ? error.message : 'Could not load the selected route from the backend.'
  } finally {
    appState.isRouteLoading = false
    render()
  }
}

function setupRouteControls(render: () => void) {
  document.querySelector<HTMLButtonElement>('#toggle-map-fullscreen')?.addEventListener('click', () => {
    startCompass()
    appState.isMapFullscreen = !appState.isMapFullscreen
    render()
  })
  document.querySelector<HTMLButtonElement>('#fullscreen-open-checkpoint')?.addEventListener('click', () => {
    appState.isCheckpointSheetOpen = true
    render()
  })
  document.querySelector<HTMLButtonElement>('#open-checkpoint')?.addEventListener('click', () => {
    appState.isCheckpointSheetOpen = true
    render()
  })
  document
    .querySelector<HTMLInputElement>('#testing-mode-toggle')
    ?.addEventListener('change', (event) => handleTestingModeChange(event, render))
  document.querySelector<HTMLButtonElement>('#clear-test-location')?.addEventListener('click', () => {
    appState.mockedUserLocation = null
    appState.gpsStatus = 'Testing mode is enabled. Click the map to place a mock GPS location.'
    render()
  })
  document.querySelector<HTMLButtonElement>('#next-checkpoint')?.addEventListener('click', () => {
    if (!appState.routeData) {
      return
    }

    appState.activeCheckpointIndex += 1
    appState.isCheckpointSheetOpen = false
    render()
  })
}

function requestLocation(render: () => void) {
  if (!navigator.geolocation) {
    appState.gpsError = 'GPS is not available in this browser.'
    updateLocationUi()
    return
  }

  if (appState.locationWatchId !== null) return

  appState.gpsError = ''
  appState.gpsStatus = 'Requesting GPS location...'
  appState.locationWatchId = navigator.geolocation.watchPosition(
    (position) => {
      appState.userLocation = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      }
      appState.gpsError = ''

      if (appState.isTestingModeEnabled || !isRoutePageOpen() || !appState.routeData) return

      appState.gpsStatus = 'GPS location found. Tracking your position.'
      if (!appState.activeCurrentLocationMarker) {
        render()
      } else {
        updateLocationUi()
      }
    },
    (error) => {
      appState.userLocation = null
      appState.gpsError = error.code === error.PERMISSION_DENIED
        ? 'GPS permission was denied. Allow location access in your browser settings to use this route.'
        : 'GPS location could not be found. Check your location settings and try again.'
      if (error.code === error.PERMISSION_DENIED && appState.locationWatchId !== null) {
        navigator.geolocation.clearWatch(appState.locationWatchId)
        appState.locationWatchId = null
      }
      if (isRoutePageOpen() && !appState.isTestingModeEnabled) render()
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
  )
}

type CompassEvent = DeviceOrientationEvent & {
  webkitCompassHeading?: number
  webkitCompassAccuracy?: number
}

type OrientationWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: (absolute?: boolean) => Promise<PermissionState>
}

let compassStarted = false
let compassTimeout: number | undefined

export function startCompass() {
  if (compassStarted || typeof DeviceOrientationEvent === 'undefined') return

  const orientation = DeviceOrientationEvent as OrientationWithPermission
  // Request synchronously from a button gesture, as required by iOS.
  const permission = orientation.requestPermission
    ? orientation.requestPermission()
    : Promise.resolve('granted' as PermissionState)
  compassStarted = true
  void permission.then((result) => {
    if (result !== 'granted') {
      compassStarted = false
      return
    }
    window.addEventListener('deviceorientationabsolute', handleCompass as EventListener)
    window.addEventListener('deviceorientation', handleCompass)
    document.addEventListener('visibilitychange', clearCompassHeading)
  }).catch(() => {
    compassStarted = false
  })
}

function clearCompassHeading() {
  window.clearTimeout(compassTimeout)
  appState.compassHeading = null
  updateCompassMarker()
}

function handleCompass(event: CompassEvent) {
  const screenAngle = (screen.orientation?.angle ?? 0) * Math.PI / 180
  let heading: number | null = null

  if (typeof event.webkitCompassHeading === 'number' && Number.isFinite(event.webkitCompassHeading)) {
    if (event.webkitCompassAccuracy === undefined || (event.webkitCompassAccuracy >= 0 && event.webkitCompassAccuracy <= 45)) {
      heading = event.webkitCompassHeading - screenAngle * 180 / Math.PI
    }
  } else if (event.absolute && event.alpha !== null && event.beta !== null && event.gamma !== null) {
    // Project the top of the current screen onto the horizontal plane.
    const alpha = event.alpha * Math.PI / 180
    const beta = event.beta * Math.PI / 180
    const gamma = event.gamma * Math.PI / 180
    const x = -Math.sin(screenAngle)
    const y = Math.cos(screenAngle)
    const east = x * (Math.cos(alpha) * Math.cos(gamma) - Math.sin(alpha) * Math.sin(beta) * Math.sin(gamma)) - y * Math.sin(alpha) * Math.cos(beta)
    const north = x * (Math.sin(alpha) * Math.cos(gamma) + Math.cos(alpha) * Math.sin(beta) * Math.sin(gamma)) + y * Math.cos(alpha) * Math.cos(beta)
    if (Math.hypot(east, north) > 0.1) heading = Math.atan2(east, north) * 180 / Math.PI
  }

  if (heading === null || !Number.isFinite(heading)) return
  appState.compassHeading = (heading + 360) % 360
  updateCompassMarker()
  window.clearTimeout(compassTimeout)
  compassTimeout = window.setTimeout(clearCompassHeading, 3000)
}

function handleTestingModeChange(event: Event, render: () => void) {
  const input = event.currentTarget

  if (!(input instanceof HTMLInputElement)) {
    return
  }

  appState.isTestingModeEnabled = input.checked

  if (appState.isTestingModeEnabled) {
    appState.gpsStatus = appState.mockedUserLocation
      ? 'Using a mock GPS location in testing mode.'
      : 'Testing mode is enabled. Click the map to place a mock GPS location.'
  } else {
    appState.mockedUserLocation = null
    appState.gpsStatus = appState.userLocation
      ? getGpsTrackingMessage()
      : 'Use GPS to show your current location on the route.'
  }

  if (!appState.isTestingModeEnabled && appState.locationWatchId === null) {
    appState.hasRequestedLocation = false
  }
  render()
}

function getCheckpointAccessStatus(checkpoint: Checkpoint, distance: number | null) {
  if (distance === null) {
    return ''
  }

  if (distance <= checkpoint.arrivalRadiusM) {
    return `Checkpoint unlocked. You are within the ${checkpoint.arrivalRadiusM}-meter arrival radius.`
  }

  return `You are ${Math.round(distance)} meters away. Move within ${checkpoint.arrivalRadiusM} meters to unlock the checkpoint.`
}

function canOpenCheckpointScreen(checkpoint: Checkpoint, distance: number | null) {
  return distance !== null && distance <= checkpoint.arrivalRadiusM
}

function getGpsTrackingMessage() {
  return appState.locationWatchId === null
    ? 'GPS location found.'
    : 'GPS location found. Tracking your position.'
}

function updateLocationUi() {
  const nextCheckpoint = appState.routeData?.checkpoints[appState.activeCheckpointIndex]

  if (!nextCheckpoint) {
    return
  }

  const activeLocation = getActiveLocation()
  const distance = activeLocation ? getDistanceInMeters(activeLocation, nextCheckpoint) : null
  const canOpenCheckpoint = canOpenCheckpointScreen(nextCheckpoint, distance)

  const accessStatusElement = document.querySelector<HTMLParagraphElement>(
    '#checkpoint-access-status',
  )
  const gpsErrorElement = document.querySelector<HTMLParagraphElement>('#gps-error')
  const openCheckpointButton = document.querySelector<HTMLButtonElement>('#open-checkpoint')
  const fullscreenCheckpointButton = document.querySelector<HTMLButtonElement>('#fullscreen-open-checkpoint')

  if (accessStatusElement) {
    accessStatusElement.textContent = getCheckpointAccessStatus(nextCheckpoint, distance)
  }

  if (gpsErrorElement) {
    gpsErrorElement.textContent = appState.isTestingModeEnabled ? '' : appState.gpsError
  }

  if (openCheckpointButton) {
    openCheckpointButton.disabled = !canOpenCheckpoint
  }

  if (fullscreenCheckpointButton) {
    fullscreenCheckpointButton.hidden = distance === null || distance > 25
  }

  if (!activeLocation || !appState.activeCurrentLocationMarker) {
    return
  }

  appState.activeCurrentLocationMarker.setLatLng([activeLocation.lat, activeLocation.lng])
}
