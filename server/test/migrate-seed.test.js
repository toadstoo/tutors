import test from 'node:test'
import assert from 'node:assert/strict'

test('migration creates the schema and goal catalog without demo records', async () => {
  process.env.DB_IN_MEMORY_TESTS = '1'
  const { migrate } = await import('../src/migrate.js')
  const { get, close } = await import('../src/db.js')

  try {
    await migrate()
    assert.equal(Number((await get('SELECT COUNT(*) AS count FROM tutors')).count), 0)
    assert.equal(Number((await get('SELECT COUNT(*) AS count FROM users')).count), 0)
    assert.equal(Number((await get('SELECT COUNT(*) AS count FROM slots')).count), 0)
    assert.equal(Number((await get('SELECT COUNT(*) AS count FROM learning_goals')).count), 4)
  } finally {
    await close()
    delete process.env.DB_IN_MEMORY_TESTS
  }
})
