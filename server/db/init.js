import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPool } from './client.js'

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql')

async function main() {
  const pool = getPool()
  const sql = await readFile(schemaPath, 'utf8')
  const client = await pool.connect()

  try {
    await client.query('begin')
    await client.query(sql)
    await client.query('commit')
    console.log('Initialized database schema')
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
