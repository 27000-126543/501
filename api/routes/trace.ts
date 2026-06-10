import { Router, type Response } from 'express'
import { wasteItems, traceLogs, departments, users, containers, storagePoints, type WasteItem } from '../db.js'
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
  stored: '已暂存',
  transported: '转运中',
  received: '已接收',
  disposed: '已处置',
  exception: '异常',
}

function buildTimeline(item: WasteItem) {
  const logs = traceLogs
    .filter(l => l.wasteItemId === item.id)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))

  return logs.map(l => ({
    id: l.id,
    action: l.action,
    timestamp: l.timestamp.replace('T', ' ').slice(0, 19),
    operatorId: l.operatorId,
    operatorName: users.find(u => u.id === l.operatorId)?.name ?? '未知',
    detail: l.detail,
    location: l.location,
  }))
}

function enrichWasteItem(item: WasteItem) {
  const dept = departments.find(d => d.id === item.departmentId)
  const container = item.containerId ? containers.find(c => c.id === item.containerId) : null
  const storagePoint = container ? storagePoints.find(s => s.id === container.storagePointId) : null
  const containerTypeMap: Record<string, string> = {
    yellow_bag: '黄色医疗废物包装袋',
    red_bag: '红色感染性废物袋',
    sharps_box: '利器盒',
    yellow_box: '黄色医疗废物周转箱',
    small_yellow_box: '小型黄色周转箱',
  }
  return {
    id: item.id,
    tagCode: item.tagCode,
    type: item.type,
    typeName: typeNameMap[item.type] ?? item.type,
    weight: item.weight,
    status: item.status,
    statusName: statusNameMap[item.status] ?? item.status,
    departmentId: item.departmentId,
    departmentName: dept?.name ?? '',
    containerId: item.containerId,
    containerName: container ? containerTypeMap[container.type] ?? container.type : '',
    containerType: container?.type ?? '',
    containerCapacity: container?.capacity ?? 0,
    storagePointId: storagePoint?.id,
    storagePointName: storagePoint?.name ?? '',
    registeredAt: item.registeredAt.replace('T', ' ').slice(0, 19),
    storedAt: item.storedAt ? item.storedAt.replace('T', ' ').slice(0, 19) : null,
    transportedAt: item.transportedAt ? item.transportedAt.replace('T', ' ').slice(0, 19) : null,
    receivedAt: item.receivedAt ? item.receivedAt.replace('T', ' ').slice(0, 19) : null,
    disposedAt: item.disposedAt ? item.disposedAt.replace('T', ' ').slice(0, 19) : null,
    description: item.description,
    registeredBy: item.registeredBy,
    registeredByName: users.find(u => u.id === item.registeredBy)?.name ?? '',
  }
}

function canAccessWasteItem(req: AuthRequest, item: WasteItem): boolean {
  const user = req.user
  if (!user) return false
  if (user.role === 'admin' || user.role === 'manager') return true
  if (user.role === 'department') {
    return item.departmentId === user.departmentId
  }
  return true
}

router.get('/:tagCode', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const tagCode = req.params.tagCode
    const item = wasteItems.find(w => w.tagCode === tagCode)
    if (!item) {
      res.status(404).json({ success: false, error: '未找到该标签的废弃物记录' })
      return
    }
    if (!canAccessWasteItem(req, item)) {
      res.status(403).json({ success: false, error: '无权限查看该批次废弃物信息' })
      return
    }
    const timeline = buildTimeline(item)
    const enriched = enrichWasteItem(item)
    res.json({
      success: true,
      data: {
        waste: enriched,
        timeline,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '追溯查询失败' })
  }
})

router.get('/search/list', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { departmentId, type, startDate, endDate, keyword, page = '1', pageSize = '10', status } = req.query as Record<string, string>
    const user = req.user

    let filtered = [...wasteItems]

    if (user?.role === 'department' && user.departmentId) {
      filtered = filtered.filter(w => w.departmentId === user.departmentId)
    } else if (departmentId && user && (user.role === 'admin' || user.role === 'manager')) {
      filtered = filtered.filter(w => w.departmentId === Number(departmentId))
    }
    if (type) filtered = filtered.filter(w => w.type === type)
    if (status) filtered = filtered.filter(w => w.status === status)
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
    const enriched = items.map(w => enrichWasteItem(w))
    res.json({ success: true, data: { items: enriched, total, page: p, pageSize: ps } })
  } catch (error) {
    res.status(500).json({ success: false, error: '搜索失败' })
  }
})

export default router
