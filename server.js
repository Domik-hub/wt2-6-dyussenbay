const app = require('./app')
const pool = require('./db/pool')
if (!process.env.DATABASE_URL) {
  console.error('Create .env and set DATABASE_URL first.')
  process.exit(1)
}
const port = process.env.PORT || 3000
const server = app.listen(port, () => console.log('Travel Planner listening on port ' + port))
let stopping = false
function shutdown() {
  if (stopping) return
  stopping = true
  server.close(async () => {
    try { await pool.end() } catch (err) { console.error(err); process.exitCode = 1 }
  })
}
process.on('SIGINT',shutdown)
process.on('SIGTERM',shutdown)
