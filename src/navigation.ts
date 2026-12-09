import { appState } from './state'

export function getRequestedRouteSlug() {
  const hash = window.location.hash

  if (hash.startsWith('#route/')) {
    return decodeURIComponent(hash.slice('#route/'.length))
  }

  if (hash === '#route') {
    return appState.selectedRouteSlug || appState.availableRoutes[0]?.slug || ''
  }

  if (hash === '#pilot-route') {
    return 'pilot-route'
  }

  return ''
}

export function isAdminPageOpen() {
  return window.location.hash === '#admin'
}

export function isRoutePageOpen() {
  return Boolean(getRequestedRouteSlug())
}
