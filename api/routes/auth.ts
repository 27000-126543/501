import { Router, type Response } from 'express'
import bcryptjs from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { users } from '../db.js'
import { authMiddleware, JWT_SECRET, type AuthRequest } from '../middleware/auth.js'

const router = Router()

router.post('/login', (req: AuthRequest, res: Response): void => {
  try {
    const { username, password } = req.body
    if (!username || !password) {
      res.status(400).json({ success: false, error: '用户名和密码不能为空' })
      return
    }
    const user = users.find(u => u.username === username)
    if (!user) {
      res.status(401).json({ success: false, error: '用户名或密码错误' })
      return
    }
    if (!bcryptjs.compareSync(password, user.password)) {
      res.status(401).json({ success: false, error: '用户名或密码错误' })
      return
    }
    if (!user.active) {
      res.status(403).json({ success: false, error: '账号已被禁用' })
      return
    }
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '24h' })
    res.json({
      success: true,
      data: {
        token,
        user: { id: user.id, username: user.username, name: user.name, role: user.role, departmentId: user.departmentId, phone: user.phone },
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '登录失败' })
  }
})

router.get('/me', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const user = users.find(u => u.id === req.user!.id)
    if (!user) {
      res.status(404).json({ success: false, error: '用户不存在' })
      return
    }
    res.json({
      success: true,
      data: { id: user.id, username: user.username, name: user.name, role: user.role, departmentId: user.departmentId, phone: user.phone, active: user.active },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取用户信息失败' })
  }
})

export default router
