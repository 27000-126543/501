import { Router, type Response } from 'express'
import { wasteItems, departments, disposalRecords, exceptionOrders } from '../db.js'
import { authMiddleware, type AuthRequest } from '../middleware/auth.js'

const router = Router()

router.get('/overview', authMiddleware, (_req: AuthRequest, res: Response): void => {
  try {
    const now = new Date('2026-06-10T08:00:00.000Z')
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
    const todayItems = wasteItems.filter(w => w.registeredAt >= todayStart)
    const todayTotal = todayItems.length
    const todayWeight = Math.round(todayItems.reduce((sum, w) => sum + w.weight, 0) * 100) / 100

    const pendingItems = wasteItems.filter(w => w.status === 'registered' || w.status === 'stored')
    const pendingCount = pendingItems.length

    const overdueCount = wasteItems.filter(w => {
      if (w.status !== 'stored' || !w.storedAt) return false
      return (now.getTime() - new Date(w.storedAt).getTime()) / 3600000 > 48
    }).length

    const exceptionCount = wasteItems.filter(w => w.status === 'exception').length

    const totalItems = wasteItems.length
    const disposedItems = wasteItems.filter(w => w.status === 'disposed').length
    const completionRate = totalItems > 0 ? Math.round((disposedItems / totalItems) * 100) : 0

    const qualifiedReceived = disposalRecords.filter(r => r.qualified).length
    const totalReceived = disposalRecords.length
    const qualificationRate = totalReceived > 0 ? Math.round((qualifiedReceived / totalReceived) * 100) : 100

    res.json({
      success: true,
      data: {
        todayTotal,
        todayWeight,
        pendingCount,
        overdueCount,
        exceptionCount,
        completionRate,
        qualificationRate,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取概览失败' })
  }
})

router.get('/department-trend', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { startDate, endDate } = req.query as Record<string, string>
    const baseNow = new Date('2026-06-10T08:00:00.000Z')
    const start = startDate ? new Date(startDate) : new Date(baseNow.getTime() - 7 * 86400000)
    const end = endDate ? new Date(endDate + 'T23:59:59.999Z') : baseNow

    const days: { date: string; dateKey: string }[] = []
    const d = new Date(start)
    while (d <= end) {
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      days.push({
        date: `${month}/${day}`,
        dateKey: d.toISOString().slice(0, 10),
      })
      d.setDate(d.getDate() + 1)
    }

    const trend = days.map(({ date, dateKey }) => {
      const row: Record<string, number | string> = { date }
      for (const dept of departments) {
        row[dept.name] = wasteItems
          .filter(w => w.registeredAt.slice(0, 10) === dateKey && w.departmentId === dept.id)
          .reduce((sum, w) => Math.round((sum + w.weight) * 10) / 10, 0)
      }
      return row
    })

    res.json({ success: true, data: trend })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取趋势数据失败' })
  }
})

router.get('/export', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { month } = req.query as Record<string, string>
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      res.status(400).json({ success: false, error: '请提供月份参数，格式：YYYY-MM' })
      return
    }
    const prefix = month
    const filtered = wasteItems.filter(w => w.registeredAt.startsWith(prefix))
    const header = '标签号,科室,废物类型,重量(kg),状态,登记时间,入库时间,运输时间,接收时间,处置时间,描述'
    const typeNames: Record<string, string> = {
      infectious: '感染性', pathological: '病理性', sharps: '损伤性', pharmaceutical: '药物性', chemical: '化学性',
    }
    const statusNames: Record<string, string> = {
      registered: '已登记', stored: '已入库', transported: '运输中', received: '已接收', disposed: '已处置', exception: '异常',
    }
    const rows = filtered.map(w => [
      w.tagCode,
      departments.find(d => d.id === w.departmentId)?.name ?? '',
      typeNames[w.type] ?? w.type,
      w.weight,
      statusNames[w.status] ?? w.status,
      w.registeredAt,
      w.storedAt ?? '',
      w.transportedAt ?? '',
      w.receivedAt ?? '',
      w.disposedAt ?? '',
      w.description,
    ].join(','))

    const csv = [header, ...rows].join('\n')
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename=waste_export_${month}.csv`)
    res.send('\uFEFF' + csv)
  } catch (error) {
    res.status(500).json({ success: false, error: '导出失败' })
  }
})

export default router
