import { Router, type Response } from 'express'
import { wasteItems, departments, disposalRecords, exceptionOrders, containers, storagePoints, type WasteType } from '../db.js'
import { authMiddleware, type AuthRequest } from '../middleware/auth.js'

const router = Router()

const typeNameMap: Record<string, string> = {
  infectious: '感染性',
  pathological: '病理性',
  sharps: '损伤性',
  pharmaceutical: '药物性',
  chemical: '化学性',
}

const statusNameMap: Record<string, string> = {
  registered: '已登记',
  stored: '已入库',
  transported: '运输中',
  received: '已接收',
  disposed: '已处置',
  exception: '异常',
}

const containerTypeMap: Record<string, string> = {
  yellow_bag: '黄色医疗废物包装袋',
  red_bag: '红色感染性废物袋',
  sharps_box: '利器盒',
  yellow_box: '黄色医疗废物周转箱',
  small_yellow_box: '小型黄色周转箱',
}

function filterWasteByUserRole(req: AuthRequest, items: typeof wasteItems): typeof wasteItems {
  const user = req.user
  if (!user) return []
  if (user.role === 'admin' || user.role === 'manager') return items
  if (user.role === 'department' && user.departmentId) {
    return items.filter(w => w.departmentId === user.departmentId)
  }
  return items
}

router.get('/overview', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const userFiltered = filterWasteByUserRole(req, wasteItems)
    const now = new Date('2026-06-10T08:00:00.000Z')
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
    const todayItems = userFiltered.filter(w => w.registeredAt >= todayStart)
    const todayTotal = todayItems.length
    const todayWeight = Math.round(todayItems.reduce((sum, w) => sum + w.weight, 0) * 100) / 100

    const pendingItems = userFiltered.filter(w => w.status === 'registered' || w.status === 'stored')
    const pendingCount = pendingItems.length

    const overdueCount = userFiltered.filter(w => {
      if (w.status !== 'stored' || !w.storedAt) return false
      return (now.getTime() - new Date(w.storedAt).getTime()) / 3600000 > 48
    }).length

    const exceptionCount = userFiltered.filter(w => w.status === 'exception').length

    const totalItems = userFiltered.length
    const disposedItems = userFiltered.filter(w => w.status === 'disposed').length
    const completionRate = totalItems > 0 ? Math.round((disposedItems / totalItems) * 100) : 0

    const filteredDisposal = disposalRecords.filter(r =>
      userFiltered.some(w => w.id === r.wasteItemId)
    )
    const qualifiedReceived = filteredDisposal.filter(r => r.qualified).length
    const totalReceived = filteredDisposal.length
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
    const { startDate, endDate, departmentId, type } = req.query as Record<string, string>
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

    let filteredWaste = filterWasteByUserRole(req, wasteItems)

    if (departmentId && (req.user?.role === 'admin' || req.user?.role === 'manager')) {
      filteredWaste = filteredWaste.filter(w => w.departmentId === Number(departmentId))
    }
    if (type) {
      filteredWaste = filteredWaste.filter(w => w.type === type)
    }

    const visibleDepts = (req.user?.role === 'department' && req.user.departmentId)
      ? departments.filter(d => d.id === req.user!.departmentId)
      : (departmentId ? departments.filter(d => d.id === Number(departmentId)) : departments)

    const trend = days.map(({ date, dateKey }) => {
      const row: Record<string, number | string> = { date }
      for (const dept of visibleDepts) {
        row[dept.name] = filteredWaste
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

router.get('/type-distribution', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { startDate, endDate, departmentId } = req.query as Record<string, string>

    let filtered = filterWasteByUserRole(req, wasteItems)

    if (departmentId && (req.user?.role === 'admin' || req.user?.role === 'manager')) {
      filtered = filtered.filter(w => w.departmentId === Number(departmentId))
    }
    if (startDate) filtered = filtered.filter(w => w.registeredAt >= startDate)
    if (endDate) filtered = filtered.filter(w => w.registeredAt <= endDate + 'T23:59:59.999Z')

    const types: WasteType[] = ['infectious', 'pathological', 'sharps', 'pharmaceutical', 'chemical']
    const distribution = types.map(t => {
      const typeItems = filtered.filter(w => w.type === t)
      return {
        type: t,
        typeName: typeNameMap[t] ?? t,
        count: typeItems.length,
        weight: Math.round(typeItems.reduce((sum, w) => sum + w.weight, 0) * 10) / 10,
      }
    })

    res.json({ success: true, data: distribution })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取类型分布失败' })
  }
})

router.get('/status-summary', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { startDate, endDate, departmentId, type } = req.query as Record<string, string>

    let filtered = filterWasteByUserRole(req, wasteItems)

    if (departmentId && (req.user?.role === 'admin' || req.user?.role === 'manager')) {
      filtered = filtered.filter(w => w.departmentId === Number(departmentId))
    }
    if (type) filtered = filtered.filter(w => w.type === type)
    if (startDate) filtered = filtered.filter(w => w.registeredAt >= startDate)
    if (endDate) filtered = filtered.filter(w => w.registeredAt <= endDate + 'T23:59:59.999Z')

    const statuses: Array<'registered' | 'stored' | 'transported' | 'received' | 'disposed' | 'exception'> = [
      'registered', 'stored', 'transported', 'received', 'disposed', 'exception'
    ]
    const summary = statuses.map(s => {
      const items = filtered.filter(w => w.status === s)
      return {
        status: s,
        statusName: statusNameMap[s] ?? s,
        count: items.length,
        weight: Math.round(items.reduce((sum, w) => sum + w.weight, 0) * 10) / 10,
      }
    })

    res.json({ success: true, data: summary })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取状态汇总失败' })
  }
})

router.get('/export', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { month, startDate, endDate, departmentId, type, status } = req.query as Record<string, string>

    let filtered = filterWasteByUserRole(req, wasteItems)

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      filtered = filtered.filter(w => w.registeredAt.startsWith(month))
    }
    if (startDate && !month) filtered = filtered.filter(w => w.registeredAt >= startDate)
    if (endDate && !month) filtered = filtered.filter(w => w.registeredAt <= endDate + 'T23:59:59.999Z')
    if (departmentId && (req.user?.role === 'admin' || req.user?.role === 'manager')) {
      filtered = filtered.filter(w => w.departmentId === Number(departmentId))
    }
    if (type) filtered = filtered.filter(w => w.type === type)
    if (status) filtered = filtered.filter(w => w.status === status)

    const header = '标签号,科室,废物类型,重量(kg),状态,登记时间,入库时间,运输时间,接收时间,处置时间,描述,容器,暂存点'
    const rows = filtered.map(w => {
      const dept = departments.find(d => d.id === w.departmentId)?.name ?? ''
      const c = w.containerId ? containers.find(ct => ct.id === w.containerId) : null
      const sp = c ? storagePoints.find(s => s.id === c.storagePointId) : null
      return [
        w.tagCode,
        dept,
        typeNameMap[w.type] ?? w.type,
        w.weight,
        statusNameMap[w.status] ?? w.status,
        w.registeredAt.replace('T', ' ').slice(0, 19),
        w.storedAt ? w.storedAt.replace('T', ' ').slice(0, 19) : '',
        w.transportedAt ? w.transportedAt.replace('T', ' ').slice(0, 19) : '',
        w.receivedAt ? w.receivedAt.replace('T', ' ').slice(0, 19) : '',
        w.disposedAt ? w.disposedAt.replace('T', ' ').slice(0, 19) : '',
        w.description,
        c ? (containerTypeMap[c.type] ?? c.type) : '',
        sp ? sp.name : '',
      ].join(',')
    })

    const csv = [header, ...rows].join('\n')
    const filename = month ? `waste_report_${month}.csv` : 'waste_report.csv'
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`)
    res.send('\uFEFF' + csv)
  } catch (error) {
    res.status(500).json({ success: false, error: '导出失败' })
  }
})

export default router
