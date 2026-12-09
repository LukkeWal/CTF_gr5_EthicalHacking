import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPool } from './client.js'

const directory = path.dirname(fileURLToPath(import.meta.url))
const pool = getPool()
const client = await pool.connect()

try {
  await client.query('begin')
  await client.query("select pg_advisory_xact_lock(hashtext('walking-platform-initial-setup'))")
  await client.query('create table if not exists app_initial_setup (id integer primary key check (id = 1))')
  const initialized = await client.query('select 1 from app_initial_setup where id = 1')
  if (!initialized.rowCount) {
    await client.query(await readFile(path.join(directory, 'schema.sql'), 'utf8'))
    const seedDirectory = path.join(directory, 'seeds')
    for (const file of (await readdir(seedDirectory)).filter((name) => name.endsWith('.sql')).sort()) {
      await client.query(await readFile(path.join(seedDirectory, file), 'utf8'))
    }
    await client.query('insert into app_initial_setup (id) values (1)')
    console.log('Database initialized with challenge data.')
  } else {
    console.log('Database already initialized; preserving existing data.')
  }
  await client.query('commit')
} catch (error) {
  await client.query('rollback')
  console.error('Database setup failed.', error)
  process.exitCode = 1
} finally {
  client.release()
  await pool.end()
}
