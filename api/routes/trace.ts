import { Router, type Response } from 'express'
import { wasteItems, traceLogs, departments, users } from '../db.js'
import { authMiddleware, type AuthRequest } from '../middleware/auth.js'

const router = Router()

router.get('/:tagCode', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const item = wasteItems.find(w => w.tagCode === req.params.tagCode)
    if (!item) {
      res.status(404).json({ success: false, error: '废弃物不存在' })
      return
    }
    const logs = traceLogs
      .filter(l => l.wasteItemId === item.id)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
      .map(l => ({
        ...l,
        operatorName: users.find(u => u.id === l.operatorId)?.name ?? '',
      }))

    res.json({
      success: true,
      data: {
        wasteItem: {
          ...item,
          departmentName: departments.find(d => d.id === item.departmentId)?.name ?? '',
        },
        timeline: logs,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '追溯查询失败' })
  }
})

router.get('/search', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { departmentId, type, startDate, endDate, keyword, page = '1', pageSize = '10' } = req.query as Record<string, string>
    let filtered = [...wasteItems]
    if (departmentId) filtered = filtered.filter(w => w.departmentId === Number(departmentId))
    if (type) filtered = filtered.filter(w => w.type === type)
    if (startDate) filtered = filtered.filter(w => w.registeredAt >= startDate)
    if (endDate) filtered = filtered.filter(w => w.registeredAt <= endDate + 'T23:59:59.999Z')
    if (keyword) {
      const kw = keyword.toLowerCase()
      filtered = filtered.filter(w =>
        w.tagCode.toLowerCase().includes(kw) ||
        w.description.toLowerCase().includes(kw)
      )
    }
    const total = filtered.length
    const p = Math.max(1, Number(page))
    const ps = Math.max(1, Number(pageSize))
    const items = filtered.sort((a, b) => b.registeredAt.localeCompare(a.registeredAt)).slice((p - 1) * ps, p * ps)
    const enriched = items.map(w => ({
      ...w,
      departmentName: departments.find(d => d.id === w.departmentId)?.name ?? '',
    }))
    res.json({ success: true, data: { items: enriched, total, page: p, pageSize: ps } })
  } catch (error) {
    res.status(500).json({ success: false, error: '搜索失败' })
  }
})

export default router
