import type {
  AdminFullRoute,
  AdminFullRouteInput,
  AdminRouteInput,
  AdminRouteSummary,
  AdminUser,
} from '../types'

export async function fetchCurrentAdmin() {
  const response = await fetch('/api/admin/me')

  if (response.status === 401) {
    return null
  }

  if (!response.ok) {
    throw new Error(await getAdminErrorMessage(response, 'Could not check admin login.'))
  }

  return (await response.json()) as AdminUser
}

export async function loginAdmin(username: string, password: string) {
  const response = await fetch('/api/admin/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  })

  if (!response.ok) {
    throw new Error(await getAdminErrorMessage(response, 'Could not log in.'))
  }

  return (await response.json()) as AdminUser
}

export async function logoutAdmin() {
  await fetch('/api/admin/logout', {
    method: 'POST',
  })
}

export async function fetchAdminRoutes() {
  const response = await fetch('/api/admin/routes')

  if (!response.ok) {
    throw new Error(await getAdminErrorMessage(response, 'Could not load routes.'))
  }

  return (await response.json()) as AdminRouteSummary[]
}

export async function fetchAdminRoute(routeId: string) {
  const response = await fetch(`/api/admin/routes/${encodeURIComponent(routeId)}`)

  if (!response.ok) {
    throw new Error(await getAdminErrorMessage(response, 'Could not load route.'))
  }

  return (await response.json()) as AdminFullRoute
}

export async function createAdminRoute(routeInput: AdminRouteInput | AdminFullRouteInput) {
  const response = await fetch('/api/admin/routes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(routeInput),
  })

  if (!response.ok) {
    throw new Error(await getAdminErrorMessage(response, 'Could not create route.'))
  }

  return (await response.json()) as AdminFullRoute
}

export async function updateAdminRoute(
  routeId: string,
  routeInput: AdminRouteInput | AdminFullRouteInput,
) {
  const response = await fetch(`/api/admin/routes/${encodeURIComponent(routeId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(routeInput),
  })

  if (!response.ok) {
    throw new Error(await getAdminErrorMessage(response, 'Could not update route.'))
  }

  return (await response.json()) as AdminFullRoute
}

export async function deleteAdminRoute(routeId: string) {
  const response = await fetch(`/api/admin/routes/${encodeURIComponent(routeId)}`, {
    method: 'DELETE',
  })

  if (!response.ok) {
    throw new Error(await getAdminErrorMessage(response, 'Could not delete route.'))
  }
}

export async function uploadAdminMedia(file: File) {
  const response = await fetch('/api/admin/media', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type,
      data: await fileToBase64(file),
    }),
  })

  if (!response.ok) {
    throw new Error(await getAdminErrorMessage(response, 'Could not upload media.'))
  }

  const result = (await response.json()) as { mediaUrl: string }
  return result.mediaUrl
}

export async function deleteAdminMedia(mediaUrl: string) {
  const response = await fetch('/api/admin/media', {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ mediaUrl }),
  })

  if (!response.ok && response.status !== 409) {
    throw new Error(await getAdminErrorMessage(response, 'Could not delete media.'))
  }
}

async function fileToBase64(file: File) {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''

  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }

  return btoa(binary)
}

async function getAdminErrorMessage(response: Response, fallback: string) {
  try {
    const data = (await response.json()) as { error?: string }
    return data.error || fallback
  } catch {
    return fallback
  }
}
