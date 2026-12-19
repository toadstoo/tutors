import { Pool } from 'pg'

function shouldUseSsl() {
  const url = process.env.DATABASE_URL || ''
  if (process.env.DB_SSL === '0' || process.env.DB_SSL === 'false') return false
  if (process.env.DB_SSL === '1' || process.env.DB_SSL === 'true') return true
  if (url.includes('sslmode=require')) return true
  if (url.includes('render.com')) return true
  return false
}

function createPool() {
  if (process.env.DB_IN_MEMORY_TESTS === '1') {
    return import('pg-mem').then(({ newDb }) => {
      const database = newDb()
      const { Pool: MemoryPool } = database.adapters.createPg()
      return new MemoryPool()
    })
  }

  const schema = process.env.DB_SCHEMA
  if (schema && !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema)) {
    throw new Error('DB_SCHEMA must be a valid PostgreSQL schema identifier.')
  }

  const poolConfig = {
    connectionString: process.env.DATABASE_URL,
    options: schema ? `-c search_path=${schema}` : undefined,
  }

  if (shouldUseSsl()) {
    poolConfig.ssl = { rejectUnauthorized: false }
  }

  return Promise.resolve(new Pool(poolConfig))
}

const pool = await createPool()

function prepareQuery(sql, parameters = {}) {
  const values = []
  const indexes = new Map()
  const text = sql.replace(/\$([a-zA-Z_]\w*)/g, (placeholder, name) => {
    if (!Object.hasOwn(parameters, `$${name}`)) {
      throw new Error(`Missing database parameter: $${name}`)
    }

    if (!indexes.has(name)) {
      indexes.set(name, values.push(parameters[`$${name}`]))
    }

    return `$${indexes.get(name)}`
  })

  return { text, values }
}

function createQueryMethods(client) {
  const query = async (sql, parameters) => {
    const prepared = prepareQuery(sql, parameters)
    return client.query(prepared.text, prepared.values)
  }

  return {
    all: async (sql, parameters) => (await query(sql, parameters)).rows,
    get: async (sql, parameters) => (await query(sql, parameters)).rows[0] || null,
    run: async (sql, parameters) => (await query(sql, parameters)).rowCount,
  }
}

const queries = createQueryMethods(pool)

export const all = queries.all
export const get = queries.get
export const run = queries.run

export async function transaction(callback) {
  const client = await pool.connect()
  const tx = createQueryMethods(client)

  try {
    await client.query('BEGIN')
    const result = await callback(tx)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function close() {
  await pool.end()
}