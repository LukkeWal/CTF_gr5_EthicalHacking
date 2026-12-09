import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { query } from './db/client.js'

const scrypt = promisify(crypto.scrypt)
const sessionCookieName = 'admin_session'
const sessionMaxAgeSeconds = 60 * 60 * 8

export function requireAdmin(request, response, next) {
  const session = verifySessionCookie(request)

  if (!session) {
    response.status(401).json({ error: 'Admin login is required.' })
    return
  }

  request.adminUser = session
  next()
}

export async function authenticateAdmin(username, password) {
  const normalizedUsername = normalizeUsername(username)

  if (!normalizedUsername || typeof password !== 'string') {
    return null
  }

  const result = await query(
    `
      select id, username, password_hash
      from admin_users
      where username = $1
      limit 1
    `,
    [normalizedUsername],
  )

  if (result.rowCount === 0) {
    return null
  }

  const admin = result.rows[0]
  const passwordMatches = await verifyPassword(password, admin.password_hash)

  if (!passwordMatches) {
    return null
  }

  return {
    id: admin.id,
    username: admin.username,
  }
}

export function setSessionCookie(response, adminUser) {
  const token = createSessionToken(adminUser)
  response.setHeader('Set-Cookie', serializeCookie(sessionCookieName, token, {
    httpOnly: true,
    maxAge: sessionMaxAgeSeconds,
    path: '/',
    sameSite: 'Lax',
    secure: isSecureCookie(),
  }))
}

export function clearSessionCookie(response) {
  response.setHeader('Set-Cookie', serializeCookie(sessionCookieName, '', {
    httpOnly: true,
    maxAge: 0,
    path: '/',
    sameSite: 'Lax',
    secure: isSecureCookie(),
  }))
}

function isSecureCookie() {
  return process.env.SESSION_COOKIE_SECURE === undefined
    ? process.env.NODE_ENV === 'production'
    : process.env.SESSION_COOKIE_SECURE === 'true'
}

function createSessionToken(adminUser) {
  const payload = Buffer.from(JSON.stringify({
    id: adminUser.id,
    username: adminUser.username,
    expiresAt: Date.now() + sessionMaxAgeSeconds * 1000,
  })).toString('base64url')
  const signature = sign(payload)

  return `${payload}.${signature}`
}

function verifySessionCookie(request) {
  const token = getCookie(request, sessionCookieName)

  if (!token) {
    return null
  }

  const [payload, signature] = token.split('.')

  if (!payload || !signature || !secureCompare(signature, sign(payload))) {
    return null
  }

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))

    if (
      typeof session.id !== 'string' ||
      typeof session.username !== 'string' ||
      typeof session.expiresAt !== 'number' ||
      session.expiresAt <= Date.now()
    ) {
      return null
    }

    return {
      id: session.id,
      username: session.username,
    }
  } catch {
    return null
  }
}

async function verifyPassword(password, passwordHash) {
  const [algorithm, cost, blockSize, parallelization, salt, storedHash] = passwordHash.split('$')

  if (algorithm !== 'scrypt' || !cost || !blockSize || !parallelization || !salt || !storedHash) {
    return false
  }

  const derivedKey = await scrypt(password, salt, 64, {
    N: Number(cost),
    r: Number(blockSize),
    p: Number(parallelization),
  })

  return secureCompare(derivedKey.toString('base64url'), storedHash)
}

function sign(payload) {
  const secret = getSessionSecret()

  return crypto.createHmac('sha256', secret).update(payload).digest('base64url')
}

function getSessionSecret() {
  if (!process.env.ADMIN_SESSION_SECRET) {
    throw new Error('ADMIN_SESSION_SECRET is not configured.')
  }

  return process.env.ADMIN_SESSION_SECRET
}

function secureCompare(left, right) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)

  if (leftBuffer.length !== rightBuffer.length) {
    return false
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer)
}

function getCookie(request, name) {
  const cookieHeader = request.headers.cookie

  if (!cookieHeader) {
    return ''
  }

  for (const cookie of cookieHeader.split(';')) {
    const [cookieName, ...cookieValueParts] = cookie.trim().split('=')

    if (cookieName === name) {
      return decodeURIComponent(cookieValueParts.join('='))
    }
  }

  return ''
}

function serializeCookie(name, value, options) {
  const parts = [`${name}=${encodeURIComponent(value)}`]

  if (options.maxAge !== undefined) {
    parts.push(`Max-Age=${options.maxAge}`)
  }

  if (options.path) {
    parts.push(`Path=${options.path}`)
  }

  if (options.httpOnly) {
    parts.push('HttpOnly')
  }

  if (options.secure) {
    parts.push('Secure')
  }

  if (options.sameSite) {
    parts.push(`SameSite=${options.sameSite}`)
  }

  return parts.join('; ')
}

function normalizeUsername(username) {
  return typeof username === 'string' ? username.trim().toLowerCase() : ''
}
