import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import authRoutes from './routes/auth.js'
import wasteRoutes from './routes/waste.js'
import storageRoutes from './routes/storage.js'
import transportRoutes from './routes/transport.js'
import disposalRoutes from './routes/disposal.js'
import traceRoutes from './routes/trace.js'
import statsRoutes from './routes/stats.js'
import userRoutes from './routes/users.js'
import dashboardRoutes from './routes/dashboard.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config()

const app: express.Application = express()

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

app.use('/api/auth', authRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/waste', wasteRoutes)
app.use('/api/storage', storageRoutes)
app.use('/api/transport', transportRoutes)
app.use('/api/disposal', disposalRoutes)
app.use('/api/trace', traceRoutes)
app.use('/api/stats', statsRoutes)
app.use('/api/users', userRoutes)

app.use(
  '/api/health',
  (req: Request, res: Response, next: NextFunction): void => {
    res.status(200).json({
      success: true,
      message: 'ok',
    })
  },
)

app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  res.status(500).json({
    success: false,
    error: 'Server internal error',
  })
})

app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'API not found',
  })
})

export default app
