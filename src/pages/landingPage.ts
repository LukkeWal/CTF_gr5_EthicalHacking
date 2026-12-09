import { fetchPublishedRoutes } from '../api/routes'
import { feedbackFormUrl } from '../feedback'
import { appState } from '../state'
import { escapeHtml } from '../utils'
import { startCompass } from './routePage'

export function renderLandingPage(app: HTMLDivElement, render: () => void) {
  const selectedRoute = getSelectedRouteSummary()

  if (
    appState.availableRoutes.length === 0 &&
    !appState.isRouteListLoading &&
    !appState.routeListLoadError
  ) {
    void loadPublishedRoutes(render)
  }

  app.innerHTML = `
    <main class="landing-page">
      <section class="landing-hero" aria-labelledby="platform-title">
        <h1 id="platform-title">Groningen Routes</h1>
        <p class="intro">
          Explore our walking routes through Groningen and share your experience.
        </p>

        <div class="route-picker" aria-label="Published route selection">
          <label class="field-label" for="route-selector">Select route:</label>
          <select
            class="select-input"
            id="route-selector"
            ${appState.isRouteListLoading || appState.availableRoutes.length === 0 ? 'disabled' : ''}
          >
            ${
              appState.availableRoutes.length > 0
                ? appState.availableRoutes
                    .map(
                      (route) => `
                        <option value="${escapeHtml(route.slug)}" ${route.slug === appState.selectedRouteSlug ? 'selected' : ''}>
                          ${escapeHtml(route.title)}
                        </option>
                      `,
                    )
                    .join('')
                : `<option value="">${
                    appState.routeListLoadError
                      ? 'Could not load published routes'
                      : appState.isRouteListLoading
                        ? 'Loading published routes...'
                        : 'No published routes available'
                  }</option>`
            }
          </select>
          ${
            selectedRoute?.description
              ? `<p class="route-picker-description">${escapeHtml(selectedRoute.description)}</p>`
              : ''
          }
        </div>

        <div class="actions" aria-label="Landing page actions">
          <button
            class="button primary"
            id="start-selected-route"
            type="button"
            ${selectedRoute ? '' : 'disabled'}
          >
            Start selected route
          </button>
          <a
            class="button secondary"
            href="${feedbackFormUrl}"
            target="_blank"
            rel="noopener noreferrer"
          >
            Fill in feedback form
          </a>
        </div>

        ${
          appState.routeListLoadError
            ? `
              <div class="route-picker-error" aria-live="polite">
                <p>${escapeHtml(appState.routeListLoadError)}</p>
                <button class="button secondary" id="retry-route-list-load" type="button">Retry loading routes</button>
              </div>
            `
            : ''
        }
      </section>

      <section class="details" aria-label="Platform information">
        <details>
          <summary>More information about the platform</summary>
          <p>
            We are exploring how running (and walking) routes, supported by digital navigation, can offer new ways of experiencing and discovering the urban environment.

            The routes combine physical movement, digital navigation and information about particular locations along the way.
          </p>
        </details>
      </section>

      <section class="contact" aria-labelledby="contact-title">
        <h2 id="contact-title">Questions or feedback</h2>
        <p>
          Contact Lucas Van Milders at
          <a href="mailto:lucas.van.milders@rug.nl">lucas.van.milders@rug.nl</a> for any questions or feedback.
        </p>
      </section>
    </main>
  `

  setupLandingPageControls(render)
}

function setupLandingPageControls(render: () => void) {
  document
    .querySelector<HTMLSelectElement>('#route-selector')
    ?.addEventListener('change', (event) => handleRouteSelectionChange(event, render))
  document
    .querySelector<HTMLButtonElement>('#start-selected-route')
    ?.addEventListener('click', startSelectedRoute)
  document
    .querySelector<HTMLButtonElement>('#retry-route-list-load')
    ?.addEventListener('click', () => void loadPublishedRoutes(render, true))
}

async function loadPublishedRoutes(render: () => void, forceReload = false) {
  if (
    appState.isRouteListLoading ||
    (appState.availableRoutes.length > 0 && !forceReload)
  ) {
    return
  }

  appState.isRouteListLoading = true
  appState.routeListLoadError = ''
  render()

  try {
    appState.availableRoutes = await fetchPublishedRoutes()

    if (
      !appState.selectedRouteSlug ||
      !appState.availableRoutes.some((route) => route.slug === appState.selectedRouteSlug)
    ) {
      appState.selectedRouteSlug = appState.availableRoutes[0]?.slug ?? ''
    }
  } catch (error) {
    appState.routeListLoadError =
      error instanceof Error ? error.message : 'Could not load the published routes from the backend.'
  } finally {
    appState.isRouteListLoading = false
    render()
  }
}

function handleRouteSelectionChange(event: Event, render: () => void) {
  const select = event.currentTarget

  if (!(select instanceof HTMLSelectElement)) {
    return
  }

  appState.selectedRouteSlug = select.value
  render()
}

function startSelectedRoute() {
  if (!appState.selectedRouteSlug) {
    return
  }

  startCompass()
  appState.activeCheckpointIndex = 0
  appState.isCheckpointSheetOpen = false
  window.location.hash = `#route/${encodeURIComponent(appState.selectedRouteSlug)}`
}

function getSelectedRouteSummary() {
  return (
    appState.availableRoutes.find((route) => route.slug === appState.selectedRouteSlug) ?? null
  )
}
