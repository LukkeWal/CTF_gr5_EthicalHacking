import 'dotenv/config'
import crypto from 'node:crypto'
import readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import { promisify } from 'node:util'
import { getPool } from './client.js'

const scrypt = promisify(crypto.scrypt)
const usernamePattern = /^[a-z0-9_-]{3,40}$/

async function main() {
  const credentials = await promptForCredentials()
  const passwordHash = await hashPassword(credentials.password)
  const pool = getPool()
  const client = await pool.connect()

  try {
    await client.query('begin')

    const existingAdmin = await client.query('select id from admin_users limit 1')

    if (existingAdmin.rowCount > 0) {
      throw new Error('An admin user already exists. This project allows one admin account by default.')
    }

    await client.query(
      `
        insert into admin_users (username, password_hash)
        values ($1, $2)
      `,
      [credentials.username, passwordHash],
    )

    await client.query('commit')
    console.log(`Created admin user "${credentials.username}".`)
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

async function promptForCredentials() {
  const rl = readline.createInterface({ input, output })

  try {
    const username = normalizeUsername(await rl.question('Admin username: '))

    if (!usernamePattern.test(username)) {
      throw new Error('Username must be 3-40 characters and use only lowercase letters, numbers, underscores, or hyphens.')
    }

    const password = await questionHidden(rl, 'Admin password: ')
    const repeatedPassword = await questionHidden(rl, 'Confirm password: ')

    if (password !== repeatedPassword) {
      throw new Error('Passwords do not match.')
    }

    if (password.length < 3) {
      throw new Error('Password must be at least 3 characters long.')
    }

    return { username, password }
  } finally {
    rl.close()
  }
}

function normalizeUsername(username) {
  return username.trim().toLowerCase()
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('base64url')
  const keyLength = 64
  const cost = 16384
  const blockSize = 8
  const parallelization = 1
  const derivedKey = await scrypt(password, salt, keyLength, {
    N: cost,
    r: blockSize,
    p: parallelization,
  })

  return [
    'scrypt',
    cost,
    blockSize,
    parallelization,
    salt,
    derivedKey.toString('base64url'),
  ].join('$')
}

async function questionHidden(rl, prompt) {
  const originalWrite = output.write

  output.write = function writeMuted(chunk, encoding, callback) {
    const text = chunk.toString()

    if (text.includes(prompt)) {
      return originalWrite.call(output, chunk, encoding, callback)
    }

    return true
  }

  try {
    const answer = await rl.question(prompt)
    originalWrite.call(output, '\n')
    return answer
  } finally {
    output.write = originalWrite
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
