import fs from 'node:fs'
import path from 'node:path'
import initSqlJs from 'sql.js'

const dataDir = path.resolve(process.cwd(), 'server', 'data')
const databasePath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(dataDir, 'tutors.sqlite')

fs.mkdirSync(path.dirname(databasePath), { recursive: true })

const SQL = await initSqlJs({
  locateFile: (file) => path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
})

let db

if (fs.existsSync(databasePath)) {
  db = new SQL.Database(fs.readFileSync(databasePath))
} else {
  db = new SQL.Database()
}

export function all(sql, parameters = {}) {
  const statement = db.prepare(sql)
  if (Array.isArray(parameters)) statement.bind(parameters)
  else statement.bind(parameters)
  const rows = []
  while (statement.step()) rows.push(statement.getAsObject())
  statement.free()
  return rows
}

export function get(sql, parameters = {}) {
  return all(sql, parameters)[0] || null
}

export function run(sql, parameters = {}) {
  const statement = db.prepare(sql)
  if (Array.isArray(parameters)) statement.bind(parameters)
  else statement.bind(parameters)
  statement.step()
  statement.free()
  save()
  return true
}

export function save() {
  fs.writeFileSync(databasePath, Buffer.from(db.export()))
}

export function close() {
  db.close()
}

