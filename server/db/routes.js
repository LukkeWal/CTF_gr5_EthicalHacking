import { getPool, query } from './client.js'
import { deleteManagedMediaFiles, isManagedMediaUrl } from '../mediaFiles.js'

const uniqueViolationCode = '23505'

export async function getPublishedRoutes() {
  const routeResult = await query(
    `
      select id, slug, title, description, updated_at
      from routes
      where is_published = true
      order by title asc
    `,
  )

  return routeResult.rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    updatedAt: row.updated_at.toISOString(),
  }))
}

export async function getAllRoutes() {
  const routeResult = await query(
    `
      select id, slug, title, description, is_published, updated_at
      from routes
      order by updated_at desc, title asc
    `,
  )

  return routeResult.rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    isPublished: row.is_published,
    updatedAt: row.updated_at.toISOString(),
  }))
}

export async function createRoute(routeInput) {
  try {
    const result = await query(
      `
        insert into routes (slug, title, description, is_published)
        values ($1, $2, $3, $4)
        returning id, slug, title, description, is_published, updated_at
      `,
      [
        routeInput.slug,
        routeInput.title,
        routeInput.description,
        routeInput.isPublished,
      ],
    )

    return mapAdminRouteRow(result.rows[0])
  } catch (error) {
    if (error?.code === uniqueViolationCode) {
      throw new RouteSlugConflictError()
    }

    throw error
  }
}

export async function updateRoute(id, routeInput) {
  try {
    const result = await query(
      `
        update routes
        set slug = $2,
            title = $3,
            description = $4,
            is_published = $5
        where id = $1
        returning id, slug, title, description, is_published, updated_at
      `,
      [
        id,
        routeInput.slug,
        routeInput.title,
        routeInput.description,
        routeInput.isPublished,
      ],
    )

    if (result.rowCount === 0) {
      return null
    }

    return mapAdminRouteRow(result.rows[0])
  } catch (error) {
    if (error?.code === uniqueViolationCode) {
      throw new RouteSlugConflictError()
    }

    throw error
  }
}

export async function deleteRoute(id) {
  const pool = getPool()
  const client = await pool.connect()

  try {
    await client.query('begin')

    const existingLinksResult = await client.query(
      `
        select checkpoint_id
        from route_checkpoints
        where route_id = $1
      `,
      [id],
    )
    const checkpointIds = existingLinksResult.rows.map((row) => row.checkpoint_id)
    const oldManagedMediaUrls = await getManagedMediaUrlsForCheckpoints(client, checkpointIds)
    const result = await client.query(
      `
        delete from routes
        where id = $1
      `,
      [id],
    )

    if (checkpointIds.length > 0) {
      await client.query(
        `
          delete from checkpoints c
          where c.id = any($1::uuid[])
            and not exists (
              select 1
              from route_checkpoints rc
              where rc.checkpoint_id = c.id
            )
        `,
        [checkpointIds],
      )
    }

    const unreferencedRemovedMediaUrls = await getUnreferencedManagedMediaUrls(
      client,
      oldManagedMediaUrls,
    )

    await client.query('commit')
    await deleteManagedMediaFiles(unreferencedRemovedMediaUrls)

    return result.rowCount > 0
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function getAdminRouteById(id) {
  const routeResult = await query(
    `
      select id, slug, title, description, is_published, updated_at
      from routes
      where id = $1
      limit 1
    `,
    [id],
  )

  if (routeResult.rowCount === 0) {
    return null
  }

  const route = routeResult.rows[0]
  const checkpointsResult = await query(
    `
      select
        rc.sequence_no,
        c.id,
        c.title,
        c.lat,
        c.lng,
        c.arrival_radius_m,
        c.updated_at
      from route_checkpoints rc
      join checkpoints c on c.id = rc.checkpoint_id
      where rc.route_id = $1
      order by rc.sequence_no asc
    `,
    [route.id],
  )

  return {
    ...mapAdminRouteRow(route),
    checkpoints: await getCheckpointsWithContent(checkpointsResult.rows),
  }
}

export async function saveAdminRoute(routeId, routeInput) {
  const pool = getPool()
  const client = await pool.connect()

  try {
    await client.query('begin')

    const route = routeId
      ? await updateRouteInTransaction(client, routeId, routeInput)
      : await createRouteInTransaction(client, routeInput)

    if (!route) {
      await client.query('rollback')
      return null
    }

    const existingLinksResult = await client.query(
      `
        select checkpoint_id
        from route_checkpoints
        where route_id = $1
      `,
      [route.id],
    )
    const existingCheckpointIds = existingLinksResult.rows.map((row) => row.checkpoint_id)
    const oldManagedMediaUrls = await getManagedMediaUrlsForCheckpoints(client, existingCheckpointIds)
    const submittedExistingCheckpointIds = routeInput.checkpoints
      .map((checkpoint) => checkpoint.id)
      .filter((checkpointId) => existingCheckpointIds.includes(checkpointId))
    const removedCheckpointIds = existingCheckpointIds.filter(
      (checkpointId) => !submittedExistingCheckpointIds.includes(checkpointId),
    )

    await client.query(
      `
        delete from route_checkpoints
        where route_id = $1
      `,
      [route.id],
    )

    if (removedCheckpointIds.length > 0) {
      await client.query(
        `
          delete from checkpoints c
          where c.id = any($1::uuid[])
            and not exists (
              select 1
              from route_checkpoints rc
              where rc.checkpoint_id = c.id
            )
        `,
        [removedCheckpointIds],
      )
    }

    const checkpointIds = []

    for (const [index, checkpointInput] of routeInput.checkpoints.entries()) {
      const checkpointId = await saveCheckpoint(client, checkpointInput, existingCheckpointIds)
      checkpointIds.push(checkpointId)

      await client.query(
        `
          insert into route_checkpoints (route_id, checkpoint_id, sequence_no)
          values ($1, $2, $3)
        `,
        [route.id, checkpointId, index + 1],
      )

      await saveContentBlocks(client, checkpointId, checkpointInput.contentBlocks)
    }

    const newManagedMediaUrls = getManagedMediaUrlsFromRouteInput(routeInput)
    const removedMediaUrls = oldManagedMediaUrls.filter(
      (mediaUrl) => !newManagedMediaUrls.includes(mediaUrl),
    )
    const unreferencedRemovedMediaUrls = await getUnreferencedManagedMediaUrls(
      client,
      removedMediaUrls,
    )

    const checkpointsResult = checkpointIds.length > 0
      ? await client.query(
          `
            select
              rc.sequence_no,
              c.id,
              c.title,
              c.lat,
              c.lng,
              c.arrival_radius_m,
              c.updated_at
            from route_checkpoints rc
            join checkpoints c on c.id = rc.checkpoint_id
            where rc.route_id = $1
            order by rc.sequence_no asc
          `,
          [route.id],
        )
      : { rows: [] }

    await client.query('commit')
    await deleteManagedMediaFiles(unreferencedRemovedMediaUrls)

    return {
      ...route,
      checkpoints: await getCheckpointsWithContent(checkpointsResult.rows, client),
    }
  } catch (error) {
    await client.query('rollback')

    if (error?.code === uniqueViolationCode) {
      throw new RouteSlugConflictError()
    }

    throw error
  } finally {
    client.release()
  }
}

export async function getPublishedRouteBySlug(slug) {
  const routeResult = await query(
    `
      select id, slug, title, description, updated_at
      from routes
      where slug = $1 and is_published = true
      limit 1
    `,
    [slug],
  )

  if (routeResult.rowCount === 0) {
    return null
  }

  const route = routeResult.rows[0]
  const checkpointsResult = await query(
    `
      select
        rc.sequence_no,
        c.id,
        c.title,
        c.lat,
        c.lng,
        c.arrival_radius_m,
        c.updated_at
      from route_checkpoints rc
      join checkpoints c on c.id = rc.checkpoint_id
      where rc.route_id = $1
      order by rc.sequence_no asc
    `,
    [route.id],
  )

  return {
    id: route.id,
    slug: route.slug,
    title: route.title,
    description: route.description,
    updatedAt: route.updated_at.toISOString(),
    checkpoints: await getCheckpointsWithContent(checkpointsResult.rows),
  }
}

async function getCheckpointsWithContent(checkpointRows, database = { query }) {
  const checkpointIds = checkpointRows.map((row) => row.id)
  const contentBlocksByCheckpointId = new Map()

  if (checkpointIds.length > 0) {
    const contentBlocksResult = await database.query(
      `
        select
          id,
          checkpoint_id,
          sort_order,
          block_type,
          text_content,
          media_url,
          caption,
          updated_at
        from checkpoint_content_blocks
        where checkpoint_id = any($1::uuid[])
        order by checkpoint_id asc, sort_order asc
      `,
      [checkpointIds],
    )

    for (const row of contentBlocksResult.rows) {
      const blocks = contentBlocksByCheckpointId.get(row.checkpoint_id) ?? []
      blocks.push({
        id: row.id,
        sortOrder: row.sort_order,
        blockType: row.block_type,
        textContent: row.text_content,
        mediaUrl: row.media_url,
        caption: row.caption,
        updatedAt: row.updated_at.toISOString(),
      })
      contentBlocksByCheckpointId.set(row.checkpoint_id, blocks)
    }
  }

  return checkpointRows.map((row) => ({
    id: row.id,
    title: row.title,
    lat: row.lat,
    lng: row.lng,
    arrivalRadiusM: row.arrival_radius_m,
    sequenceNo: row.sequence_no,
    updatedAt: row.updated_at.toISOString(),
    contentBlocks: contentBlocksByCheckpointId.get(row.id) ?? [],
  }))
}

async function createRouteInTransaction(client, routeInput) {
  const result = await client.query(
    `
      insert into routes (slug, title, description, is_published)
      values ($1, $2, $3, $4)
      returning id, slug, title, description, is_published, updated_at
    `,
    [
      routeInput.slug,
      routeInput.title,
      routeInput.description,
      routeInput.isPublished,
    ],
  )

  return mapAdminRouteRow(result.rows[0])
}

async function updateRouteInTransaction(client, routeId, routeInput) {
  const result = await client.query(
    `
      update routes
      set slug = $2,
          title = $3,
          description = $4,
          is_published = $5
      where id = $1
      returning id, slug, title, description, is_published, updated_at
    `,
    [
      routeId,
      routeInput.slug,
      routeInput.title,
      routeInput.description,
      routeInput.isPublished,
    ],
  )

  if (result.rowCount === 0) {
    return null
  }

  return mapAdminRouteRow(result.rows[0])
}

async function saveCheckpoint(client, checkpointInput, existingCheckpointIds) {
  if (existingCheckpointIds.includes(checkpointInput.id)) {
    const result = await client.query(
      `
        update checkpoints
        set title = $2,
            lat = $3,
            lng = $4,
            arrival_radius_m = $5
        where id = $1
        returning id
      `,
      [
        checkpointInput.id,
        checkpointInput.title,
        checkpointInput.lat,
        checkpointInput.lng,
        checkpointInput.arrivalRadiusM,
      ],
    )

    return result.rows[0].id
  }

  const result = await client.query(
    `
      insert into checkpoints (title, lat, lng, arrival_radius_m)
      values ($1, $2, $3, $4)
      returning id
    `,
    [
      checkpointInput.title,
      checkpointInput.lat,
      checkpointInput.lng,
      checkpointInput.arrivalRadiusM,
    ],
  )

  return result.rows[0].id
}

async function saveContentBlocks(client, checkpointId, contentBlocks) {
  await client.query(
    `
      delete from checkpoint_content_blocks
      where checkpoint_id = $1
    `,
    [checkpointId],
  )

  for (const [index, block] of contentBlocks.entries()) {
    await client.query(
      `
        insert into checkpoint_content_blocks (
          checkpoint_id,
          sort_order,
          block_type,
          text_content,
          media_url,
          caption
        )
        values ($1, $2, $3, $4, $5, $6)
      `,
      [
        checkpointId,
        index + 1,
        block.blockType,
        block.blockType === 'text' ? block.textContent : null,
        block.blockType === 'text' ? null : block.mediaUrl,
        block.blockType === 'text' ? null : block.caption,
      ],
    )
  }
}

async function getManagedMediaUrlsForCheckpoints(client, checkpointIds) {
  if (checkpointIds.length === 0) {
    return []
  }

  const result = await client.query(
    `
      select distinct media_url
      from checkpoint_content_blocks
      where checkpoint_id = any($1::uuid[])
        and media_url is not null
    `,
    [checkpointIds],
  )

  return result.rows
    .map((row) => row.media_url)
    .filter(isManagedMediaUrl)
}

function getManagedMediaUrlsFromRouteInput(routeInput) {
  const mediaUrls = []

  for (const checkpoint of routeInput.checkpoints) {
    for (const block of checkpoint.contentBlocks) {
      if (isManagedMediaUrl(block.mediaUrl)) {
        mediaUrls.push(block.mediaUrl)
      }
    }
  }

  return [...new Set(mediaUrls)]
}

async function getUnreferencedManagedMediaUrls(client, mediaUrls) {
  const uniqueMediaUrls = [...new Set(mediaUrls)].filter(isManagedMediaUrl)

  if (uniqueMediaUrls.length === 0) {
    return []
  }

  const result = await client.query(
    `
      select media_url
      from checkpoint_content_blocks
      where media_url = any($1::text[])
    `,
    [uniqueMediaUrls],
  )
  const referencedMediaUrls = new Set(result.rows.map((row) => row.media_url))

  return uniqueMediaUrls.filter((mediaUrl) => !referencedMediaUrls.has(mediaUrl))
}

export class RouteSlugConflictError extends Error {
  constructor() {
    super('A route with this slug already exists.')
    this.name = 'RouteSlugConflictError'
  }
}

function mapAdminRouteRow(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    isPublished: row.is_published,
    updatedAt: row.updated_at.toISOString(),
  }
}
