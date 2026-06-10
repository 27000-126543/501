import { Router, type Response } from 'express'
import bcryptjs from 'bcryptjs'
import { users, addUser, departments } from '../db.js'
import { authMiddleware, requireRole, type AuthRequest } from '../middleware/auth.js'

const router = Router()

const roleLabelMap: Record<string, string> = {
  admin: '管理员',
  department: '科室人员',
  collector: '收集员',
  disposal: '处置员',
  manager: '主管',
}

const deptLabelMap: Record<number, string> = {
  0: '信息科',
}

function getUserDepartmentName(user: { departmentId: number | null; role: string }): string {
  if (user.departmentId) {
    const dept = departments.find(d => d.id === user.departmentId)
    if (dept) return dept.name
  }
  if (user.role === 'collector') return '后勤部'
  if (user.role === 'disposal') return '处置中心'
  if (user.role === 'admin' || user.role === 'manager') return '信息科'
  return ''
}

router.get('/', authMiddleware, (_req: AuthRequest, res: Response): void => {
  try {
    const list = users.map(({ password, ...rest }) => ({
      ...rest,
      department: getUserDepartmentName(rest),
      roleLabel: roleLabelMap[rest.role] ?? rest.role,
    }))
    res.json({ success: true, data: list })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取用户列表失败' })
  }
})

router.post('/', authMiddleware, requireRole('admin', 'manager'), (req: AuthRequest, res: Response): void => {
  try {
    const { username, password, name, role, departmentId, phone } = req.body
    if (!username || !password || !name || !role) {
      res.status(400).json({ success: false, error: '缺少必填字段' })
      return
    }
    if (users.find(u => u.username === username)) {
      res.status(409).json({ success: false, error: '用户名已存在' })
      return
    }
    const validRoles = ['admin', 'department', 'collector', 'disposal', 'manager']
    if (!validRoles.includes(role)) {
      res.status(400).json({ success: false, error: '无效的角色' })
      return
    }
    const hashedPassword = bcryptjs.hashSync(password, 10)
    const user = addUser({
      username,
      password: hashedPassword,
      name,
      role,
      departmentId: departmentId ?? null,
      phone: phone ?? '',
      active: true,
    })
    const { password: _, ...userWithoutPassword } = user
    res.status(201).json({ success: true, data: userWithoutPassword })
  } catch (error) {
    res.status(500).json({ success: false, error: '创建用户失败' })
  }
})

router.put('/:id', authMiddleware, requireRole('admin', 'manager'), (req: AuthRequest, res: Response): void => {
  try {
    const user = users.find(u => u.id === Number(req.params.id))
    if (!user) {
      res.status(404).json({ success: false, error: '用户不存在' })
      return
    }
    const { name, role, departmentId, phone, active, password } = req.body
    if (name !== undefined) user.name = name
    if (role !== undefined) user.role = role
    if (departmentId !== undefined) user.departmentId = departmentId
    if (phone !== undefined) user.phone = phone
    if (active !== undefined) user.active = active
    if (password) user.password = bcryptjs.hashSync(password, 10)
    const { password: _, ...userWithoutPassword } = user
    res.json({ success: true, data: userWithoutPassword })
  } catch (error) {
    res.status(500).json({ success: false, error: '更新用户失败' })
  }
})

router.delete('/:id', authMiddleware, requireRole('admin'), (req: AuthRequest, res: Response): void => {
  try {
    const idx = users.findIndex(u => u.id === Number(req.params.id))
    if (idx === -1) {
      res.status(404).json({ success: false, error: '用户不存在' })
      return
    }
    if (users[idx].id === req.user!.id) {
      res.status(400).json({ success: false, error: '不能删除自己' })
      return
    }
    const deleted = users.splice(idx, 1)[0]
    const { password: _, ...userWithoutPassword } = deleted
    res.json({ success: true, data: userWithoutPassword })
  } catch (error) {
    res.status(500).json({ success: false, error: '删除用户失败' })
  }
})

export default router
