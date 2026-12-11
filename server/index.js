import 'dotenv/config'
import express from 'express'
import {
  authenticateAdmin,
  clearSessionCookie,
  requireAdmin,
  setSessionCookie,
} from './auth.js'
import { isDatabaseConfigured, query } from './db/client.js'
import {
  deleteRoute,
  getAdminRouteById,
  getAllRoutes,
  getPublishedRouteBySlug,
  getPublishedRoutes,
  RouteSlugConflictError,
  saveAdminRoute,
} from './db/routes.js'
import {
  deleteManagedMediaFiles,
  isManagedMediaUrl,
  parseMediaUploadInput,
  saveUploadedMedia,
} from './mediaFiles.js'

const app = express()
const port = process.env.PORT ?? 3001
const orsApiKey = process.env.ORS_API_KEY

app.use(express.json({ limit: '35mb' }))

app.get('/api/health', (_request, response) => {
  response.json({
    ok: true,
    databaseConfigured: isDatabaseConfigured(),
  })
})

app.post('/api/admin/login', async (request, response) => {
  if (!isDatabaseConfigured()) {
    response.status(503).json({ error: 'DATABASE_URL is not configured on the backend.' })
    return
  }

  try {
    const adminUser = await authenticateAdmin(request.body?.username, request.body?.password)

    if (!adminUser) {
      response.status(401).json({ error: 'Invalid username or password.' })
      return
    }

    setSessionCookie(response, adminUser)
    response.json(adminUser)
  } catch (error) {
    console.error('Could not log in admin user.', error)
    response.status(500).json({ error: 'Could not log in.' })
  }
})

app.post('/api/admin/logout', (_request, response) => {
  clearSessionCookie(response)
  response.status(204).send()
})

app.get('/api/admin/me', requireAdmin, (request, response) => {
  response.json(request.adminUser)
})

const path = require('path');

app.get('/api/flag', requireAdmin, (request, response) => {
  response.sendFile(path.join(__dirname, 'flag.txt'));
});

app.get('/api/admin/routes', requireAdmin, async (_request, response) => {
  if (!isDatabaseConfigured()) {
    response.status(503).json({ error: 'DATABASE_URL is not configured on the backend.' })
    return
  }

  try {
    const routes = await getAllRoutes()
    response.json(routes)
  } catch (error) {
    console.error('Could not load admin route list.', error)
    response.status(500).json({ error: 'Could not load route list.' })
  }
})

app.get('/api/admin/routes/:id', requireAdmin, async (request, response) => {
  if (!isDatabaseConfigured()) {
    response.status(503).json({ error: 'DATABASE_URL is not configured on the backend.' })
    return
  }

  try {
    const route = await getAdminRouteById(request.params.id)

    if (!route) {
      response.status(404).json({ error: 'Route not found.' })
      return
    }

    response.json(route)
  } catch (error) {
    console.error('Could not load admin route.', error)
    response.status(500).json({ error: 'Could not load route.' })
  }
})

app.post('/api/admin/media', requireAdmin, async (request, response) => {
  const uploadInput = parseMediaUploadInput(request.body)

  if ('error' in uploadInput) {
    response.status(400).json({ error: uploadInput.error })
    return
  }

  try {
    const mediaUrl = await saveUploadedMedia(uploadInput)

    response.status(201).json({
      mediaUrl,
    })
  } catch (error) {
    console.error('Could not upload media.', error)
    response.status(500).json({ error: 'Could not upload media.' })
  }
})

app.delete('/api/admin/media', requireAdmin, async (request, response) => {
  const mediaUrl = typeof request.body?.mediaUrl === 'string' ? request.body.mediaUrl : ''

  if (!isManagedMediaUrl(mediaUrl)) {
    response.status(400).json({ error: 'Media URL is not managed by this app.' })
    return
  }

  try {
    const referenceResult = await query(
      `
        select 1
        from checkpoint_content_blocks
        where media_url = $1
        limit 1
      `,
      [mediaUrl],
    )

    if (referenceResult.rowCount > 0) {
      response.status(409).json({ error: 'Media is still used by saved checkpoint content.' })
      return
    }

    await deleteManagedMediaFiles([mediaUrl])
    response.status(204).send()
  } catch (error) {
    console.error('Could not delete media.', error)
    response.status(500).json({ error: 'Could not delete media.' })
  }
})

app.post('/api/admin/routes', requireAdmin, async (request, response) => {
  if (!isDatabaseConfigured()) {
    response.status(503).json({ error: 'DATABASE_URL is not configured on the backend.' })
    return
  }

  const routeInput = parseAdminFullRouteInput(request.body)

  if ('error' in routeInput) {
    response.status(400).json({ error: routeInput.error })
    return
  }

  try {
    const route = await saveAdminRoute(null, routeInput)
    response.status(201).json(route)
  } catch (error) {
    if (error instanceof RouteSlugConflictError) {
      response.status(409).json({ error: error.message })
      return
    }

    console.error('Could not create route.', error)
    response.status(500).json({ error: 'Could not create route.' })
  }
})

app.put('/api/admin/routes/:id', requireAdmin, async (request, response) => {
  if (!isDatabaseConfigured()) {
    response.status(503).json({ error: 'DATABASE_URL is not configured on the backend.' })
    return
  }

  const routeInput = parseAdminFullRouteInput(request.body)

  if ('error' in routeInput) {
    response.status(400).json({ error: routeInput.error })
    return
  }

  try {
    const route = await saveAdminRoute(request.params.id, routeInput)

    if (!route) {
      response.status(404).json({ error: 'Route not found.' })
      return
    }

    response.json(route)
  } catch (error) {
    if (error instanceof RouteSlugConflictError) {
      response.status(409).json({ error: error.message })
      return
    }

    console.error('Could not update route.', error)
    response.status(500).json({ error: 'Could not update route.' })
  }
})

app.delete('/api/admin/routes/:id', requireAdmin, async (request, response) => {
  if (!isDatabaseConfigured()) {
    response.status(503).json({ error: 'DATABASE_URL is not configured on the backend.' })
    return
  }

  try {
    const wasDeleted = await deleteRoute(request.params.id)

    if (!wasDeleted) {
      response.status(404).json({ error: 'Route not found.' })
      return
    }

    response.status(204).send()
  } catch (error) {
    console.error('Could not delete route.', error)
    response.status(500).json({ error: 'Could not delete route.' })
  }
})

app.get('/api/routes', async (_request, response) => {
  if (!isDatabaseConfigured()) {
    response.status(503).json({ error: 'DATABASE_URL is not configured on the backend.' })
    return
  }

  try {
    const routes = await getPublishedRoutes()
    response.json(routes)
  } catch (error) {
    console.error('Could not load route list.', error)
    response.status(500).json({ error: 'Could not load route list.' })
  }
})

app.get('/api/routes/:slug', async (request, response) => {
  if (!isDatabaseConfigured()) {
    response.status(503).json({ error: 'DATABASE_URL is not configured on the backend.' })
    return
  }

  try {
    const route = await getPublishedRouteBySlug(request.params.slug)

    if (!route) {
      response.status(404).json({ error: 'Route not found.' })
      return
    }

    response.json(route)
  } catch (error) {
    console.error('Could not load route data.', error)
    response.status(500).json({ error: 'Could not load route data.' })
  }
})

app.post('/api/routes/walking', async (request, response) => {
  if (!orsApiKey) {
    response.status(503).json({ error: 'ORS_API_KEY is not configured on the backend.' })
    return
  }

  const { start, end, preference = 'standard' } = request.body

  if (!isCoordinate(start) || !isCoordinate(end)) {
    response.status(400).json({ error: 'Expected start and end coordinates.' })
    return
  }

  const routeOptions = getRouteOptions(preference)

  try {
    const orsResponse = await fetch(
      'https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson',
      {
        method: 'POST',
        headers: {
          Authorization: orsApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          coordinates: [
            [start.lng, start.lat],
            [end.lng, end.lat],
          ],
          ...routeOptions,
        }),
      },
    )

    const data = await orsResponse.json()

    if (!orsResponse.ok) {
      response.status(orsResponse.status).json({
        error: 'OpenRouteService could not calculate this route.',
        details: data,
      })
      return
    }

    response.json(data)
  } catch (error) {
    console.error('Could not reach OpenRouteService.', error)
    response.status(502).json({ error: 'Could not reach OpenRouteService.' })
  }
})

function isCoordinate(value) {
  return (
    value &&
    typeof value.lat === 'number' &&
    typeof value.lng === 'number' &&
    Number.isFinite(value.lat) &&
    Number.isFinite(value.lng)
  )
}

function parseAdminRouteInput(value) {
  const title = typeof value?.title === 'string' ? value.title.trim() : ''
  const description = typeof value?.description === 'string' ? value.description.trim() : ''
  const isPublished = value?.isPublished === true

  if (!title) {
    return { error: 'Route title is required.' }
  }

  const slug = createSlugFromTitle(title)

  if (!slug) {
    return { error: 'Route title must contain at least one letter or number.' }
  }

  return {
    slug,
    title,
    description: description || null,
    isPublished,
  }
}

function parseAdminFullRouteInput(value) {
  const routeInput = parseAdminRouteInput(value)

  if ('error' in routeInput) {
    return routeInput
  }

  if (!Array.isArray(value?.checkpoints)) {
    return {
      ...routeInput,
      checkpoints: [],
    }
  }

  const checkpoints = []

  for (const checkpoint of value.checkpoints) {
    const checkpointInput = parseAdminCheckpointInput(checkpoint)

    if ('error' in checkpointInput) {
      return checkpointInput
    }

    checkpoints.push(checkpointInput)
  }

  return {
    ...routeInput,
    checkpoints,
  }
}

function parseAdminCheckpointInput(value) {
  const id = typeof value?.id === 'string' ? value.id : ''
  const title = typeof value?.title === 'string' ? value.title.trim() : ''
  const lat = Number(value?.lat)
  const lng = Number(value?.lng)
  const arrivalRadiusM = Number(value?.arrivalRadiusM)

  if (!title) {
    return { error: 'Checkpoint title is required.' }
  }

  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return { error: 'Checkpoint latitude must be a number between -90 and 90.' }
  }

  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { error: 'Checkpoint longitude must be a number between -180 and 180.' }
  }

  if (!Number.isInteger(arrivalRadiusM) || arrivalRadiusM <= 0) {
    return { error: 'Checkpoint arrival radius must be a positive whole number.' }
  }

  if (!Array.isArray(value?.contentBlocks)) {
    return {
      id,
      title,
      lat,
      lng,
      arrivalRadiusM,
      contentBlocks: [],
    }
  }

  const contentBlocks = []

  for (const block of value.contentBlocks) {
    const contentBlock = parseAdminContentBlockInput(block)

    if ('error' in contentBlock) {
      return contentBlock
    }

    contentBlocks.push(contentBlock)
  }

  return {
    id,
    title,
    lat,
    lng,
    arrivalRadiusM,
    contentBlocks,
  }
}

function parseAdminContentBlockInput(value) {
  const blockType = value?.blockType
  const textContent = typeof value?.textContent === 'string' ? value.textContent.trim() : ''
  const mediaUrl = typeof value?.mediaUrl === 'string' ? value.mediaUrl.trim() : ''
  const caption = typeof value?.caption === 'string' ? value.caption.trim() : ''

  if (!['text', 'image', 'audio', 'video'].includes(blockType)) {
    return { error: 'Content block type must be text, image, audio, or video.' }
  }

  if (blockType === 'text') {
    if (!textContent) {
      return { error: 'Text content blocks cannot be empty.' }
    }

    return {
      blockType,
      textContent,
      mediaUrl: null,
      caption: null,
    }
  }

  if (!mediaUrl) {
    return { error: 'Media content blocks require a URL.' }
  }

  return {
    blockType,
    textContent: null,
    mediaUrl,
    caption: caption || null,
  }
}

function createSlugFromTitle(title) {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function getRouteOptions(preference) {
  if (preference === 'green') {
    return {
      options: {
        profile_params: {
          weightings: {
            green: 1,
          },
        },
      },
    }
  }

  if (preference === 'quiet') {
    return {
      options: {
        profile_params: {
          weightings: {
            quiet: 1,
          },
        },
      },
    }
  }

  return {}
}

app.listen(port, () => {
  console.log(`Backend API listening on http://localhost:${port}`)
})
