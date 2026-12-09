import 'dotenv/config'
import { Pool } from 'pg'

const connectionString = process.env.DATABASE_URL
const sslEnabled = process.env.DATABASE_SSL === 'true'

let pool

export function isDatabaseConfigured() {
  return Boolean(connectionString)
}

export function getPool() {
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured.')
  }

  if (!pool) {
    pool = new Pool({
      connectionString,
      ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
    })
  }

  return pool
}

export async function query(text, values) {
  return getPool().query(text, values)
}
