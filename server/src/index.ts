import { app } from './app'
import { migrate } from './migrate'

const PORT = process.env.PORT || 4000

// don't accept requests until the database is ready
migrate()
  .then(() => app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`)))
  .catch((err) => { console.error('Database setup failed', err); process.exit(1) })
