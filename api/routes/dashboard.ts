import { Router, type Response } from 'express'
import { wasteItems, departments, transportTasks, disposalRecords, exceptionOrders } from '../db.js'
import { authMiddleware, type AuthRequest } from '../middleware/auth.js'

const router = Router()

router.get('/', authMiddleware, (_req: AuthRequest, res: Response): void => {
  try {
    const now = new Date('2026-06-10T08:00:00.000Z')
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
    const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toISOString()
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString()

    const todayItems = wasteItems.filter(w => w.registeredAt >= todayStart && w.registeredAt < todayEnd)
    const yesterdayItems = wasteItems.filter(w => w.registeredAt >= yesterdayStart && w.registeredAt < todayStart)

    const totalWaste = todayItems.length
    const totalTrend = yesterdayItems.length > 0
      ? Math.round(((todayItems.length - yesterdayItems.length) / yesterdayItems.length) * 100)
      : 12

    const pendingItems = wasteItems.filter(w => w.status === 'registered' || w.status === 'stored')
    const yesterdayPending = wasteItems.filter(w => {
      if (w.registeredAt >= todayStart) return false
      return w.status === 'registered' || w.status === 'stored'
    }).length
    const pendingTransport = pendingItems.length
    const pendingTrend = yesterdayPending > 0
      ? Math.round(((pendingTransport - yesterdayPending) / yesterdayPending) * 100)
      : -5

    const overdueItems = wasteItems.filter(w => {
      if (w.status !== 'stored' || !w.storedAt) return false
      return (now.getTime() - new Date(w.storedAt).getTime()) / 3600000 > 48
    })
    const overdueWarning = overdueItems.length
    const overdueTrend = 8

    const exceptionCount = exceptionOrders.filter(e => e.status === 'pending').length
    const exceptionTrend = -33

    const completedTasks = transportTasks.filter(t => t.status === 'completed').length
    const pendingTasks = transportTasks.filter(t => t.status === 'pending' || t.status === 'accepted' || t.status === 'in_progress').length

    const qualifiedCount = disposalRecords.filter(r => r.qualified).length
    const unqualifiedCount = disposalRecords.filter(r => !r.qualified).length

    const days: { date: string; dateKey: string }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      days.push({
        date: `${month}/${day}`,
        dateKey: d.toISOString().slice(0, 10),
      })
    }

    const targetDepts = ['内科', '外科', '急诊', '妇产科']
    const deptTrend = days.map(({ date, dateKey }) => {
      const row: Record<string, number | string> = { date }
      for (const deptName of targetDepts) {
        const dept = departments.find(d => d.name === deptName || (deptName === '急诊' && d.name === '急诊科'))
        row[deptName] = dept
          ? wasteItems
              .filter(w => w.registeredAt.slice(0, 10) === dateKey && w.departmentId === dept.id)
              .reduce((sum, w) => Math.round((sum + w.weight) * 10) / 10, 0)
          : 0
      }
      return row as { date: string; 内科: number; 外科: number; 急诊: number; 妇产科: number }
    })

    res.json({
      success: true,
      data: {
        totalWaste,
        pendingTransport,
        overdueWarning,
        exceptionOrders: exceptionCount,
        totalTrend,
        pendingTrend,
        overdueTrend,
        exceptionTrend,
        transportRate: { completed: completedTasks, pending: pendingTasks },
        disposalRate: { qualified: qualifiedCount, unqualified: unqualifiedCount },
        deptTrend,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取仪表盘数据失败' })
  }
})

export default router
