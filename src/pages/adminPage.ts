import {
  createAdminRoute,
  deleteAdminMedia,
  deleteAdminRoute,
  fetchAdminRoute,
  fetchAdminRoutes,
  fetchCurrentAdmin,
  loginAdmin,
  logoutAdmin,
  updateAdminRoute,
  uploadAdminMedia,
} from '../api/admin'
import { setupAdminPreview, removeAdminPreview, scheduleAdminPreviewUpdate } from '../adminPreview'
import { setupCheckpointMap, removeCheckpointMap, updateCheckpointMap } from '../checkpointMap'
import { appState } from '../state'
import type {
  AdminCheckpointInput,
  AdminContentBlockInput,
} from '../types'
import { escapeHtml } from '../utils'

const contentBlockTypes: AdminContentBlockInput['blockType'][] = ['text', 'image', 'audio', 'video']

export function renderAdminPage(app: HTMLDivElement, render: () => void) {
  removeAdminPreview()
  removeCheckpointMap()
  if (!appState.adminSessionChecked && !appState.isAdminSessionLoading) {
    void checkAdminSession(render)
  }

  if (appState.isAdminSessionLoading) {
    app.innerHTML = `
      <main class="admin-page">
        <section class="route-state" aria-live="polite">
          <h1>Checking admin login</h1>
          <p>Verifying the current admin session.</p>
        </section>
      </main>
    `
    return
  }

  if (!appState.adminUser) {
    renderAdminLogin(app, render)
    return
  }

  if (appState.adminRouteView === 'editor') {
    renderAdminRouteEditor(app, render)
    return
  }

  renderAdminRouteOverview(app, render)
}

function renderAdminLogin(app: HTMLDivElement, render: () => void) {
  app.innerHTML = `
    <main class="admin-page">
      <section class="admin-login" aria-labelledby="admin-login-title">
        <p class="eyebrow">Admin</p>
        <h1 id="admin-login-title">Log in</h1>
        <form id="admin-login-form" class="admin-form">
          <label class="field">
            <span class="field-label">Username</span>
            <input class="text-input" name="username" type="text" autocomplete="username" required />
          </label>
          <label class="field">
            <span class="field-label">Password</span>
            <input class="text-input" name="password" type="password" autocomplete="current-password" required />
          </label>
          <button class="button primary" type="submit" ${appState.isAdminLoginLoading ? 'disabled' : ''}>
            ${appState.isAdminLoginLoading ? 'Logging in...' : 'Log in'}
          </button>
        </form>
        ${renderAdminError()}
      </section>
    </main>
  `

  document
    .querySelector<HTMLFormElement>('#admin-login-form')
    ?.addEventListener('submit', (event) => void handleAdminLogin(event, render))
}

function renderAdminRouteOverview(app: HTMLDivElement, render: () => void) {
  if (!appState.adminRoutesLoaded && !appState.isAdminRoutesLoading) {
    void loadAdminRoutes(render)
  }

  app.innerHTML = `
    <main class="admin-page">
      <header class="admin-header">
        <div>
          <p class="eyebrow">Admin</p>
          <h1>Routes</h1>
        </div>
        <div class="admin-header-actions">
          <a class="button secondary" href="/api/flag">View flag</a>
          <button class="button primary" id="admin-new-route" type="button">Add route</button>
          <button class="button secondary" id="admin-logout" type="button">Log out</button>
        </div>
      </header>

      ${renderAdminError()}

      <section class="admin-routes" aria-label="Current database routes">
        ${appState.isAdminRoutesLoading ? '<p>Loading routes...</p>' : renderRouteTable()}
      </section>
    </main>
  `

  document
    .querySelector<HTMLButtonElement>('#admin-logout')
    ?.addEventListener('click', () => void handleAdminLogout(render))
  document
    .querySelector<HTMLButtonElement>('#admin-new-route')
    ?.addEventListener('click', () => {
      openNewRouteEditor()
      render()
    })

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-admin-edit-route-id]')) {
    button.addEventListener('click', () => void openExistingRouteEditor(button, render))
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-admin-delete-route-id]')) {
    button.addEventListener('click', () => void handleRouteDelete(button, render))
  }
}

function renderRouteTable() {
  if (appState.adminRoutes.length === 0) {
    return '<p>No routes found in the database.</p>'
  }

  return `
    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th scope="col">Route name</th>
            <th scope="col">Status</th>
            <th scope="col">Updated</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${appState.adminRoutes
            .map(
              (route) => `
                <tr>
                  <td>${escapeHtml(route.title)}</td>
                  <td>${route.isPublished ? 'Published' : 'Draft'}</td>
                  <td>${escapeHtml(formatDate(route.updatedAt))}</td>
                  <td>
                    <div class="admin-row-actions">
                      <button
                        class="button secondary compact"
                        type="button"
                        data-admin-edit-route-id="${escapeHtml(route.id)}"
                      >
                        Edit
                      </button>
                      <button
                        class="button danger compact"
                        type="button"
                        data-admin-delete-route-id="${escapeHtml(route.id)}"
                        ${appState.isAdminRouteDeleting ? 'disabled' : ''}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              `,
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `
}

function renderAdminRouteEditor(app: HTMLDivElement, render: () => void) {
  const draft = appState.adminRouteDraft

  if (appState.isAdminRouteEditorLoading || !draft) {
    app.innerHTML = `
      <main class="admin-page wide">
        <section class="route-state" aria-live="polite">
          <h1>Loading route editor</h1>
          <p>Fetching route, checkpoint, and content data.</p>
        </section>
      </main>
    `
    return
  }

  const selectedCheckpoint = getSelectedCheckpoint()

  app.innerHTML = `
    <main class="admin-page wide">
      <header class="admin-editor-header">
        <div>
          <button class="button secondary compact" id="admin-back-to-routes" type="button">Back to routes</button>
          <p class="eyebrow">Admin route editor</p>
          <h1>${appState.adminRouteEditorMode === 'create' ? 'New route' : escapeHtml(draft.title || 'Untitled route')}</h1>
        </div>
        <div class="admin-header-actions">
          ${
            appState.adminRouteEditorMode === 'edit'
              ? '<button class="button danger" id="admin-editor-delete-route" type="button">Delete route</button>'
              : ''
          }
          <button class="button primary" id="admin-save-route" type="button" ${appState.isAdminRouteSaving ? 'disabled' : ''}>
            ${appState.isAdminRouteSaving ? 'Saving...' : 'Save route'}
          </button>
        </div>
      </header>

      ${renderAdminError()}

      <section class="admin-route-settings" aria-labelledby="admin-route-settings-title">
        <h2 id="admin-route-settings-title">Route details</h2>
        <div class="admin-route-settings-layout">
        <div class="admin-route-settings-grid">
          <label class="field">
            <span class="field-label">Route name</span>
            <input class="text-input" id="admin-route-title" type="text" value="${escapeHtml(draft.title)}" required />
          </label>
          <label class="admin-checkbox">
            <input id="admin-route-published" type="checkbox" ${draft.isPublished ? 'checked' : ''} />
            <span>Published</span>
          </label>
          <label class="field full">
            <span class="field-label">Description</span>
            <textarea class="text-input textarea-input" id="admin-route-description">${escapeHtml(draft.description ?? '')}</textarea>
          </label>
        </div>
        <div class="admin-preview">
          <div id="admin-preview-map" class="admin-preview-map" aria-label="Checkpoint map preview"></div>
          <p id="admin-preview-status" aria-live="polite"></p>
        </div>
        </div>
      </section>

      <section class="admin-editor-layout" aria-label="Checkpoint editor">
        <aside class="admin-checkpoint-list" aria-label="Route checkpoints">
          <div class="admin-section-header">
            <h2>Checkpoints</h2>
            <button class="button secondary compact" id="admin-add-checkpoint" type="button">Add checkpoint</button>
          </div>
          ${renderCheckpointList()}
        </aside>
        <section class="admin-checkpoint-editor" aria-label="Selected checkpoint">
          ${selectedCheckpoint ? renderCheckpointEditor(selectedCheckpoint) : renderEmptyCheckpointEditor()}
        </section>
      </section>
    </main>
  `

  wireRouteEditorControls(render)
  setupAdminPreview(draft.checkpoints)
  if (selectedCheckpoint) {
    setupCheckpointMap(selectedCheckpoint, draft.checkpoints.indexOf(selectedCheckpoint) + 1)
  }
}

function renderCheckpointList() {
  const draft = appState.adminRouteDraft

  if (!draft || draft.checkpoints.length === 0) {
    return '<p>No checkpoints yet.</p>'
  }

  return `
    <ol class="admin-checkpoint-items">
      ${draft.checkpoints
        .map(
          (checkpoint, index) => `
            <li class="${checkpoint.id === appState.adminSelectedCheckpointId ? 'selected' : ''}">
              <button class="admin-checkpoint-select" type="button" data-admin-select-checkpoint-id="${escapeHtml(checkpoint.id)}">
                <span>${index + 1}. ${escapeHtml(checkpoint.title || 'Untitled checkpoint')}</span>
                <small>${formatCoordinate(checkpoint.lat)}, ${formatCoordinate(checkpoint.lng)}</small>
              </button>
              <div class="admin-checkpoint-actions">
                <button class="button secondary compact" type="button" data-admin-move-checkpoint-id="${escapeHtml(checkpoint.id)}" data-admin-move-direction="up" ${index === 0 ? 'disabled' : ''}>Up</button>
                <button class="button secondary compact" type="button" data-admin-move-checkpoint-id="${escapeHtml(checkpoint.id)}" data-admin-move-direction="down" ${index === draft.checkpoints.length - 1 ? 'disabled' : ''}>Down</button>
                <button class="button danger compact" type="button" data-admin-delete-checkpoint-id="${escapeHtml(checkpoint.id)}">Delete</button>
              </div>
            </li>
          `,
        )
        .join('')}
    </ol>
  `
}

function renderCheckpointEditor(checkpoint: AdminCheckpointInput) {
  return `
    <div class="admin-section-header">
      <h2>Checkpoint details</h2>
    </div>
    <div class="admin-checkpoint-fields">
      <label class="field">
        <span class="field-label">Checkpoint name</span>
        <input class="text-input" id="admin-checkpoint-title" type="text" value="${escapeHtml(checkpoint.title)}" required />
      </label>
      <label class="field">
        <span class="field-label">Arrival radius in meters</span>
        <input class="text-input" id="admin-checkpoint-radius" type="number" min="1" step="1" value="${checkpoint.arrivalRadiusM}" required />
      </label>
      <label class="field">
        <span class="field-label">Latitude</span>
        <input class="text-input" id="admin-checkpoint-lat" type="number" min="-90" max="90" step="any" value="${checkpoint.lat}" required />
      </label>
      <label class="field">
        <span class="field-label">Longitude</span>
        <input class="text-input" id="admin-checkpoint-lng" type="number" min="-180" max="180" step="any" value="${checkpoint.lng}" required />
      </label>
    </div>

    <div class="admin-checkpoint-map-section">
      <p>Click the map to set the checkpoint location.</p>
      <div id="admin-checkpoint-map" class="admin-checkpoint-map" aria-label="Checkpoint location map"></div>
    </div>

    <div class="admin-content-blocks">
      <div class="admin-section-header">
        <h2>Content</h2>
        <div class="admin-header-actions">
          ${contentBlockTypes
            .map(
              (blockType) => `
                <button class="button secondary compact" type="button" data-admin-add-content-type="${blockType}">
                  Add ${blockType}
                </button>
              `,
            )
            .join('')}
        </div>
      </div>
      ${renderContentBlocks(checkpoint)}
    </div>
  `
}

function renderEmptyCheckpointEditor() {
  return `
    <div class="admin-empty-editor">
      <h2>No checkpoint selected</h2>
      <p>Add a checkpoint or select one from the list.</p>
    </div>
  `
}

function renderContentBlocks(checkpoint: AdminCheckpointInput) {
  if (checkpoint.contentBlocks.length === 0) {
    return '<p>No content blocks yet.</p>'
  }

  return `
    <ol class="admin-content-items">
      ${checkpoint.contentBlocks
        .map(
          (block, index) => `
            <li class="admin-content-item" data-admin-content-id="${escapeHtml(block.id)}">
              <div class="admin-content-toolbar">
                <label class="field compact-field">
                  <span class="field-label">Type</span>
                  <select class="select-input compact-select" data-admin-content-type>
                    ${contentBlockTypes
                      .map(
                        (blockType) => `
                          <option value="${blockType}" ${block.blockType === blockType ? 'selected' : ''}>
                            ${blockType}
                          </option>
                        `,
                      )
                      .join('')}
                  </select>
                </label>
                <div class="admin-row-actions">
                  <button class="button secondary compact" type="button" data-admin-move-content-id="${escapeHtml(block.id)}" data-admin-move-direction="up" ${index === 0 ? 'disabled' : ''}>Up</button>
                  <button class="button secondary compact" type="button" data-admin-move-content-id="${escapeHtml(block.id)}" data-admin-move-direction="down" ${index === checkpoint.contentBlocks.length - 1 ? 'disabled' : ''}>Down</button>
                  <button class="button danger compact" type="button" data-admin-delete-content-id="${escapeHtml(block.id)}">Delete</button>
                </div>
              </div>
              ${
                block.blockType === 'text'
                  ? `
                    <label class="field">
                      <span class="field-label">Text</span>
                      <textarea class="text-input textarea-input" data-admin-content-text>${escapeHtml(block.textContent ?? '')}</textarea>
                    </label>
                  `
                  : `
                    <div class="admin-media-upload">
                      <span class="field-label">Media file</span>
                      ${
                        block.mediaUrl
                          ? `
                            <p class="admin-media-file">${escapeHtml(getMediaFileName(block.mediaUrl))}</p>
                            <button class="button secondary compact" type="button" data-admin-remove-media-id="${escapeHtml(block.id)}">Remove file</button>
                          `
                          : `
                            <input
                              class="text-input"
                              data-admin-content-file
                              data-admin-content-file-id="${escapeHtml(block.id)}"
                              type="file"
                              accept="${getAcceptAttribute(block.blockType)}"
                              ${appState.isAdminMediaUploading ? 'disabled' : ''}
                            />
                          `
                      }
                    </div>
                    <label class="field">
                      <span class="field-label">Caption</span>
                      <input class="text-input" data-admin-content-caption type="text" value="${escapeHtml(block.caption ?? '')}" />
                    </label>
                  `
              }
            </li>
          `,
        )
        .join('')}
    </ol>
  `
}

function wireRouteEditorControls(render: () => void) {
  document
    .querySelector<HTMLButtonElement>('#admin-back-to-routes')
    ?.addEventListener('click', () => {
      appState.adminRouteView = 'overview'
      appState.adminRouteDraft = null
      appState.adminSelectedCheckpointId = ''
      appState.adminError = ''
      render()
    })
  document
    .querySelector<HTMLButtonElement>('#admin-save-route')
    ?.addEventListener('click', () => void handleFullRouteSave(render))
  document
    .querySelector<HTMLButtonElement>('#admin-editor-delete-route')
    ?.addEventListener('click', () => void handleEditorRouteDelete(render))
  document
    .querySelector<HTMLButtonElement>('#admin-add-checkpoint')
    ?.addEventListener('click', () => {
      syncRouteDraftFromEditor()
      addCheckpoint()
      render()
    })

  for (const input of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('.admin-route-settings input, .admin-route-settings textarea, .admin-checkpoint-fields input')) {
    input.addEventListener('input', () => {
      syncRouteDraftFromEditor()
      if (input.id === 'admin-checkpoint-lat' || input.id === 'admin-checkpoint-lng') {
        updateCheckpointMap()
        scheduleAdminPreviewUpdate()
      }
    })
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-admin-select-checkpoint-id]')) {
    button.addEventListener('click', () => {
      syncRouteDraftFromEditor()
      appState.adminSelectedCheckpointId = button.dataset.adminSelectCheckpointId ?? ''
      render()
    })
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-admin-move-checkpoint-id]')) {
    button.addEventListener('click', () => {
      syncRouteDraftFromEditor()
      moveCheckpoint(button.dataset.adminMoveCheckpointId ?? '', button.dataset.adminMoveDirection)
      render()
    })
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-admin-delete-checkpoint-id]')) {
    button.addEventListener('click', () => {
      syncRouteDraftFromEditor()
      deleteCheckpoint(button.dataset.adminDeleteCheckpointId ?? '')
      render()
    })
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-admin-add-content-type]')) {
    button.addEventListener('click', () => {
      syncRouteDraftFromEditor()
      addContentBlock(button.dataset.adminAddContentType as AdminContentBlockInput['blockType'])
      render()
    })
  }

  for (const input of document.querySelectorAll<HTMLSelectElement | HTMLInputElement | HTMLTextAreaElement>('[data-admin-content-type], [data-admin-content-text], [data-admin-content-caption]')) {
    input.addEventListener('input', syncRouteDraftFromEditor)
    input.addEventListener('change', () => {
      syncRouteDraftFromEditor()
      render()
    })
  }

  for (const input of document.querySelectorAll<HTMLInputElement>('[data-admin-content-file]')) {
    input.addEventListener('change', () => void handleMediaUpload(input, render))
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-admin-remove-media-id]')) {
    button.addEventListener('click', () => void removeMediaFromBlock(button.dataset.adminRemoveMediaId ?? '', render))
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-admin-move-content-id]')) {
    button.addEventListener('click', () => {
      syncRouteDraftFromEditor()
      moveContentBlock(button.dataset.adminMoveContentId ?? '', button.dataset.adminMoveDirection)
      render()
    })
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-admin-delete-content-id]')) {
    button.addEventListener('click', () => {
      syncRouteDraftFromEditor()
      deleteContentBlock(button.dataset.adminDeleteContentId ?? '')
      render()
    })
  }
}

async function checkAdminSession(render: () => void) {
  appState.isAdminSessionLoading = true
  appState.adminError = ''
  render()

  try {
    appState.adminUser = await fetchCurrentAdmin()
  } catch (error) {
    appState.adminError = error instanceof Error ? error.message : 'Could not check admin login.'
  } finally {
    appState.adminSessionChecked = true
    appState.isAdminSessionLoading = false
    render()
  }
}

async function handleAdminLogin(event: Event, render: () => void) {
  event.preventDefault()

  const form = event.currentTarget

  if (!(form instanceof HTMLFormElement)) {
    return
  }

  const formData = new FormData(form)
  const username = String(formData.get('username') ?? '')
  const password = String(formData.get('password') ?? '')

  appState.isAdminLoginLoading = true
  appState.adminError = ''
  render()

  try {
    appState.adminUser = await loginAdmin(username, password)
    appState.adminRoutesLoaded = false
  } catch (error) {
    appState.adminError = error instanceof Error ? error.message : 'Could not log in.'
  } finally {
    appState.isAdminLoginLoading = false
    appState.adminSessionChecked = true
    render()
  }
}

async function handleAdminLogout(render: () => void) {
  await logoutAdmin()
  appState.adminUser = null
  appState.adminRoutes = []
  appState.adminRoutesLoaded = false
  closeRouteEditor()
  appState.adminError = ''
  render()
}

async function loadAdminRoutes(render: () => void) {
  appState.isAdminRoutesLoading = true
  appState.adminError = ''
  render()

  try {
    appState.adminRoutes = await fetchAdminRoutes()
    appState.adminRoutesLoaded = true
  } catch (error) {
    appState.adminError = error instanceof Error ? error.message : 'Could not load routes.'
  } finally {
    appState.isAdminRoutesLoading = false
    render()
  }
}

function openNewRouteEditor() {
  appState.adminRouteView = 'editor'
  appState.adminRouteEditorMode = 'create'
  appState.adminEditingRouteId = ''
  appState.adminSelectedCheckpointId = ''
  appState.adminRouteDraft = {
    title: '',
    description: null,
    isPublished: false,
    checkpoints: [],
  }
  appState.adminUploadedMediaUrls = []
  appState.adminError = ''
}

async function openExistingRouteEditor(button: HTMLButtonElement, render: () => void) {
  const routeId = button.dataset.adminEditRouteId ?? ''

  appState.adminRouteView = 'editor'
  appState.adminRouteEditorMode = 'edit'
  appState.adminEditingRouteId = routeId
  appState.adminRouteDraft = null
  appState.adminSelectedCheckpointId = ''
  appState.isAdminRouteEditorLoading = true
  appState.adminError = ''
  render()

  try {
    const route = await fetchAdminRoute(routeId)
    appState.adminRouteDraft = {
      title: route.title,
      description: route.description,
      isPublished: route.isPublished,
      checkpoints: route.checkpoints.map((checkpoint) => ({
        id: checkpoint.id,
        title: checkpoint.title,
        lat: checkpoint.lat,
        lng: checkpoint.lng,
        arrivalRadiusM: checkpoint.arrivalRadiusM,
        contentBlocks: checkpoint.contentBlocks.map((block) => ({
          id: block.id,
          blockType: block.blockType,
          textContent: block.textContent,
          mediaUrl: block.mediaUrl,
          caption: block.caption,
        })),
      })),
    }
    appState.adminUploadedMediaUrls = []
    appState.adminSelectedCheckpointId = appState.adminRouteDraft.checkpoints[0]?.id ?? ''
  } catch (error) {
    appState.adminError = error instanceof Error ? error.message : 'Could not load route.'
  } finally {
    appState.isAdminRouteEditorLoading = false
    render()
  }
}

async function handleFullRouteSave(render: () => void) {
  syncRouteDraftFromEditor()

  if (!appState.adminRouteDraft) {
    return
  }

  appState.isAdminRouteSaving = true
  appState.adminError = ''
  render()

  try {
    const savedRoute = appState.adminRouteEditorMode === 'edit'
      ? await updateAdminRoute(appState.adminEditingRouteId, appState.adminRouteDraft)
      : await createAdminRoute(appState.adminRouteDraft)

    appState.availableRoutes = []
    appState.adminRoutesLoaded = false
    appState.adminRouteEditorMode = 'edit'
    appState.adminEditingRouteId = savedRoute.id
    appState.adminRouteDraft = {
      title: savedRoute.title,
      description: savedRoute.description,
      isPublished: savedRoute.isPublished,
      checkpoints: savedRoute.checkpoints.map((checkpoint) => ({
        id: checkpoint.id,
        title: checkpoint.title,
        lat: checkpoint.lat,
        lng: checkpoint.lng,
        arrivalRadiusM: checkpoint.arrivalRadiusM,
        contentBlocks: checkpoint.contentBlocks.map((block) => ({
          id: block.id,
          blockType: block.blockType,
          textContent: block.textContent,
          mediaUrl: block.mediaUrl,
          caption: block.caption,
        })),
      })),
    }
    appState.adminUploadedMediaUrls = []
    appState.adminSelectedCheckpointId = appState.adminRouteDraft.checkpoints[0]?.id ?? ''
    closeRouteEditor()
  } catch (error) {
    appState.adminError = error instanceof Error ? error.message : 'Could not save route.'
  } finally {
    appState.isAdminRouteSaving = false
    render()
  }
}

async function handleRouteDelete(button: HTMLButtonElement, render: () => void) {
  const routeId = button.dataset.adminDeleteRouteId ?? ''
  const route = appState.adminRoutes.find((adminRoute) => adminRoute.id === routeId)

  if (!route || !window.confirm(`Delete "${route.title}"?`)) {
    return
  }

  await deleteRouteById(route.id, render, false)
}

async function handleEditorRouteDelete(render: () => void) {
  const routeTitle = appState.adminRouteDraft?.title || 'this route'

  if (
    appState.adminRouteEditorMode !== 'edit' ||
    !appState.adminEditingRouteId ||
    !window.confirm(`Delete "${routeTitle}"?`)
  ) {
    return
  }

  await deleteRouteById(appState.adminEditingRouteId, render, true)
}

async function deleteRouteById(routeId: string, render: () => void, closeEditorAfterDelete: boolean) {
  appState.isAdminRouteDeleting = true
  appState.adminError = ''
  render()

  try {
    await deleteAdminRoute(routeId)
    appState.adminRoutes = appState.adminRoutes.filter((route) => route.id !== routeId)
    appState.availableRoutes = []

    if (closeEditorAfterDelete) {
      closeRouteEditor()
    }
  } catch (error) {
    appState.adminError = error instanceof Error ? error.message : 'Could not delete route.'
  } finally {
    appState.isAdminRouteDeleting = false
    render()
  }
}

function syncRouteDraftFromEditor() {
  const draft = appState.adminRouteDraft

  if (!draft) {
    return
  }

  draft.title = document.querySelector<HTMLInputElement>('#admin-route-title')?.value.trim() ?? draft.title
  draft.description =
    document.querySelector<HTMLTextAreaElement>('#admin-route-description')?.value.trim() || null
  draft.isPublished = document.querySelector<HTMLInputElement>('#admin-route-published')?.checked ?? draft.isPublished

  const checkpoint = getSelectedCheckpoint()

  if (!checkpoint) {
    return
  }

  checkpoint.title =
    document.querySelector<HTMLInputElement>('#admin-checkpoint-title')?.value.trim() ?? checkpoint.title
  checkpoint.lat = getNumberInputValue('#admin-checkpoint-lat', checkpoint.lat)
  checkpoint.lng = getNumberInputValue('#admin-checkpoint-lng', checkpoint.lng)
  checkpoint.arrivalRadiusM = Math.round(getNumberInputValue('#admin-checkpoint-radius', checkpoint.arrivalRadiusM))

  for (const blockElement of document.querySelectorAll<HTMLElement>('[data-admin-content-id]')) {
    const block = checkpoint.contentBlocks.find(
      (contentBlock) => contentBlock.id === blockElement.dataset.adminContentId,
    )

    if (!block) {
      continue
    }

    const selectedBlockType =
      blockElement.querySelector<HTMLSelectElement>('[data-admin-content-type]')?.value as AdminContentBlockInput['blockType']

    if (selectedBlockType !== block.blockType && block.mediaUrl) {
      void deleteUnsavedUploadedMedia(block.mediaUrl)
      block.mediaUrl = selectedBlockType === 'text' ? null : ''
      block.caption = null
    }

    block.blockType = selectedBlockType

    if (block.blockType === 'text') {
      block.textContent =
        blockElement.querySelector<HTMLTextAreaElement>('[data-admin-content-text]')?.value.trim() ?? ''
      block.mediaUrl = null
      block.caption = null
    } else {
      block.textContent = null
      block.caption =
        blockElement.querySelector<HTMLInputElement>('[data-admin-content-caption]')?.value.trim() || null
    }
  }
}

async function handleMediaUpload(input: HTMLInputElement, render: () => void) {
  const file = input.files?.[0]
  const blockId = input.dataset.adminContentFileId ?? ''
  const block = getSelectedCheckpoint()?.contentBlocks.find((contentBlock) => contentBlock.id === blockId)

  if (!file || !block) {
    return
  }

  syncRouteDraftFromEditor()
  appState.isAdminMediaUploading = true
  appState.adminError = ''
  render()

  try {
    const mediaUrl = await uploadAdminMedia(file)
    block.mediaUrl = mediaUrl
    appState.adminUploadedMediaUrls.push(mediaUrl)
  } catch (error) {
    appState.adminError = error instanceof Error ? error.message : 'Could not upload media.'
  } finally {
    appState.isAdminMediaUploading = false
    render()
  }
}

async function removeMediaFromBlock(blockId: string, render: () => void) {
  syncRouteDraftFromEditor()

  const block = getSelectedCheckpoint()?.contentBlocks.find((contentBlock) => contentBlock.id === blockId)

  if (!block?.mediaUrl) {
    return
  }

  await deleteUnsavedUploadedMedia(block.mediaUrl)
  block.mediaUrl = ''
  render()
}

function addCheckpoint() {
  const draft = appState.adminRouteDraft

  if (!draft) {
    return
  }

  const checkpoint = {
    id: createTemporaryId(),
    title: 'New checkpoint',
    lat: 53.2194,
    lng: 6.5665,
    arrivalRadiusM: 25,
    contentBlocks: [],
  }

  draft.checkpoints.push(checkpoint)
  appState.adminSelectedCheckpointId = checkpoint.id
}

function moveCheckpoint(checkpointId: string, direction?: string) {
  const checkpoints = appState.adminRouteDraft?.checkpoints

  if (!checkpoints) {
    return
  }

  moveItem(checkpoints, checkpointId, direction)
}

function deleteCheckpoint(checkpointId: string) {
  const draft = appState.adminRouteDraft

  if (!draft) {
    return
  }

  draft.checkpoints = draft.checkpoints.filter((checkpoint) => checkpoint.id !== checkpointId)
  appState.adminSelectedCheckpointId = draft.checkpoints[0]?.id ?? ''
}

function addContentBlock(blockType: AdminContentBlockInput['blockType']) {
  const checkpoint = getSelectedCheckpoint()

  if (!checkpoint) {
    return
  }

  checkpoint.contentBlocks.push({
    id: createTemporaryId(),
    blockType,
    textContent: blockType === 'text' ? '' : null,
    mediaUrl: blockType === 'text' ? null : '',
    caption: null,
  })
}

function moveContentBlock(blockId: string, direction?: string) {
  const contentBlocks = getSelectedCheckpoint()?.contentBlocks

  if (!contentBlocks) {
    return
  }

  moveItem(contentBlocks, blockId, direction)
}

function deleteContentBlock(blockId: string) {
  const checkpoint = getSelectedCheckpoint()

  if (!checkpoint) {
    return
  }

  const block = checkpoint.contentBlocks.find((contentBlock) => contentBlock.id === blockId)

  if (block?.mediaUrl) {
    void deleteUnsavedUploadedMedia(block.mediaUrl)
  }

  checkpoint.contentBlocks = checkpoint.contentBlocks.filter((block) => block.id !== blockId)
}

async function deleteUnsavedUploadedMedia(mediaUrl: string) {
  if (!appState.adminUploadedMediaUrls.includes(mediaUrl)) {
    return
  }

  try {
    await deleteAdminMedia(mediaUrl)
    appState.adminUploadedMediaUrls = appState.adminUploadedMediaUrls.filter(
      (uploadedMediaUrl) => uploadedMediaUrl !== mediaUrl,
    )
  } catch (error) {
    appState.adminError = error instanceof Error ? error.message : 'Could not delete uploaded media.'
  }
}

function moveItem<T extends { id: string }>(items: T[], itemId: string, direction?: string) {
  const index = items.findIndex((item) => item.id === itemId)
  const offset = direction === 'up' ? -1 : direction === 'down' ? 1 : 0
  const nextIndex = index + offset

  if (index < 0 || nextIndex < 0 || nextIndex >= items.length) {
    return
  }

  const [item] = items.splice(index, 1)
  items.splice(nextIndex, 0, item)
}

function getSelectedCheckpoint() {
  return (
    appState.adminRouteDraft?.checkpoints.find(
      (checkpoint) => checkpoint.id === appState.adminSelectedCheckpointId,
    ) ?? null
  )
}

function closeRouteEditor() {
  appState.adminRouteView = 'overview'
  appState.adminRouteEditorMode = 'create'
  appState.adminEditingRouteId = ''
  appState.adminSelectedCheckpointId = ''
  appState.adminRouteDraft = null
  appState.adminUploadedMediaUrls = []
  appState.adminRoutesLoaded = false
}

function getNumberInputValue(selector: string, fallback: number) {
  const value = Number(document.querySelector<HTMLInputElement>(selector)?.value)
  return Number.isFinite(value) ? value : fallback
}

function createTemporaryId() {
  return `new-${crypto.randomUUID()}`
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatCoordinate(value: number) {
  return Number.isFinite(value) ? value.toFixed(5) : '0.00000'
}

function getAcceptAttribute(blockType: AdminContentBlockInput['blockType']) {
  if (blockType === 'image') {
    return 'image/*'
  }

  if (blockType === 'audio') {
    return 'audio/*'
  }

  if (blockType === 'video') {
    return 'video/*'
  }

  return ''
}

function getMediaFileName(mediaUrl: string) {
  return mediaUrl.split('/').pop() || 'Uploaded media'
}

function renderAdminError() {
  return appState.adminError
    ? `<p class="admin-error" role="alert">${escapeHtml(appState.adminError)}</p>`
    : ''
}
