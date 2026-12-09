import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPool } from './client.js'

const seedsDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), 'seeds')

async function main() {
  const pool = getPool()
  const seedFilenames = (await readdir(seedsDirectory))
    .filter((filename) => filename.endsWith('.sql'))
    .sort()

  for (const filename of seedFilenames) {
    const sql = await readFile(path.join(seedsDirectory, filename), 'utf8')
    const client = await pool.connect()

    try {
      await client.query('begin')
      await client.query(sql)
      await client.query('commit')
      console.log(`Applied seed ${filename}`)
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally {
      client.release()
    }
  }

  await pool.end()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
