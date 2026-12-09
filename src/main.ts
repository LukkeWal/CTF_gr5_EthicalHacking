import 'leaflet/dist/leaflet.css'
import './style.css'
import { getRequestedRouteSlug, isAdminPageOpen } from './navigation'
import { renderAdminPage } from './pages/adminPage'
import { renderLandingPage } from './pages/landingPage'
import { renderRoutePage } from './pages/routePage'
import { appState } from './state'
import { removeAdminPreview } from './adminPreview'
import { removeCheckpointMap } from './checkpointMap'

const app = document.querySelector<HTMLDivElement>('#app')!

function render() {
  if (isAdminPageOpen()) {
    renderAdminPage(app, render)
    return
  }

  removeAdminPreview()
  removeCheckpointMap()
  const requestedRouteSlug = getRequestedRouteSlug()

  if (requestedRouteSlug) {
    renderRoutePage(app, requestedRouteSlug, render)
    return
  }

  appState.hasRequestedLocation = false
  renderLandingPage(app, render)
}

window.addEventListener('hashchange', render)

render()
