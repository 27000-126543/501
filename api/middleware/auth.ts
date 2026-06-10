import { type Request, type Response, type NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { users } from '../db.js'

export const JWT_SECRET = 'medwaste-secret-2024'

export interface AuthUser {
  id: number
  username: string
  name: string
  role: string
  departmentId: number | null
}

export interface AuthRequest extends Request {
  user?: AuthUser
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: '未提供认证令牌' })
    return
  }
  const token = header.slice(7)
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number }
    const user = users.find(u => u.id === decoded.userId)
    if (!user || !user.active) {
      res.status(401).json({ success: false, error: '用户不存在或已禁用' })
      return
    }
    req.user = { id: user.id, username: user.username, name: user.name, role: user.role, departmentId: user.departmentId }
    next()
  } catch {
    res.status(401).json({ success: false, error: '令牌无效或已过期' })
  }
}

export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: '未认证' })
      return
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ success: false, error: '权限不足' })
      return
    }
    next()
  }
}
