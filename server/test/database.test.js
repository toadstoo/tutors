import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

test('демонстрационная база создаёт преподавателя и тестовых пользователей', async () => {
  const dbPath = path.resolve(process.cwd(), 'server', 'data', 'tutors.sqlite')
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath)

  const { migrate } = await import('../src/migrate.js')
  const { all, get, close } = await import('../src/db.js')

  migrate()

  assert.equal(get('SELECT COUNT(*) AS count FROM tutors').count, 1)
  assert.equal(get('SELECT COUNT(*) AS count FROM users').count, 2)
  assert.equal(all('SELECT * FROM slots WHERE tutor_id = $tutor', { $tutor: 'maria-smirnova' }).length, 2)

  close()
})
