import { Router, type Response } from 'express'
import { wasteItems, traceLogs, departments, containers, generateTagCode, addWasteItem, addTraceLog, type WasteType, type WasteStatus, users } from '../db.js'
import { authMiddleware, type AuthRequest } from '../middleware/auth.js'

const router = Router()

const typeNameMap: Record<string, string> = {
  infectious: '感染性',
  pathological: '病理性',
  sharps: '损伤性',
  pharmaceutical: '药物性',
  chemical: '化学性',
}

const containerTypeNameMap: Record<string, string> = {
  yellow_bag: '黄色医疗废物包装袋',
  red_bag: '红色感染性废物袋',
  sharps_box: '利器盒',
  yellow_box: '黄色医疗废物周转箱',
  small_yellow_box: '小型黄色周转箱',
}

function normalizeType(type: string): WasteType | null {
  const map: Record<string, WasteType> = {
    infectious: 'infectious',
    pathological: 'pathological',
    sharps: 'sharps',
    sharp: 'sharps',
    pharmaceutical: 'pharmaceutical',
    chemical: 'chemical',
  }
  return map[type] ?? null
}

router.post('/register', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { departmentId, department, type, weight, description, containerId, responsibleUserId } = req.body

    let resolvedDeptId: number | null = null
    if (departmentId) {
      resolvedDeptId = Number(departmentId)
    } else if (department) {
      const dept = departments.find(d => d.name === department || d.code === department)
      if (dept) resolvedDeptId = dept.id
    }
    if (!resolvedDeptId) {
      resolvedDeptId = req.user?.departmentId ?? null
    }
    if (!resolvedDeptId) {
      res.status(400).json({ success: false, error: '缺少科室信息' })
      return
    }
    const dept = departments.find(d => d.id === resolvedDeptId)
    if (!dept) {
      res.status(400).json({ success: false, error: '科室不存在' })
      return
    }

    const normalizedType = normalizeType(type as string)
    if (!normalizedType) {
      res.status(400).json({ success: false, error: '无效的废物类型' })
      return
    }
    if (!weight || Number(weight) <= 0) {
      res.status(400).json({ success: false, error: '重量必须大于0' })
      return
    }
    const numWeight = Number(weight)

    const tagCode = generateTagCode()
    const now = new Date().toISOString()
    const item = addWasteItem({
      tagCode,
      departmentId: resolvedDeptId,
      type: normalizedType,
      weight: numWeight,
      status: 'registered',
      containerId: containerId ? Number(containerId) : null,
      registeredAt: now,
      storedAt: null,
      transportedAt: null,
      receivedAt: null,
      disposedAt: null,
      description: description ?? '',
      registeredBy: responsibleUserId ? Number(responsibleUserId) : req.user!.id,
    })
    addTraceLog({
      wasteItemId: item.id,
      action: '登记',
      operatorId: responsibleUserId ? Number(responsibleUserId) : req.user!.id,
      timestamp: now,
      detail: `在${dept.name}登记废弃物，标签号${tagCode}`,
      location: null,
    })
    if (containerId) {
      const c = containers.find(c => c.id === Number(containerId))
      if (c) {
        c.currentWeight += numWeight
      }
    }
    res.status(201).json({ success: true, data: { ...item, departmentName: dept.name, tagCode } })
  } catch (error) {
    res.status(500).json({ success: false, error: '登记失败' })
  }
})

router.get('/list', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { departmentId, status, type, startDate, endDate, page = '1', pageSize = '10' } = req.query as Record<string, string>
    const user = req.user
    let filtered = [...wasteItems]

    if (user?.role === 'department' && user.departmentId) {
      filtered = filtered.filter(w => w.departmentId === user.departmentId)
    } else if (departmentId && user && (user.role === 'admin' || user.role === 'manager')) {
      filtered = filtered.filter(w => w.departmentId === Number(departmentId))
    }

    if (status) filtered = filtered.filter(w => w.status === status)
    if (type) filtered = filtered.filter(w => w.type === type)
    if (startDate) filtered = filtered.filter(w => w.registeredAt >= startDate)
    if (endDate) filtered = filtered.filter(w => w.registeredAt <= endDate + 'T23:59:59.999Z')
    const total = filtered.length
    const p = Math.max(1, Number(page))
    const ps = Math.max(1, Number(pageSize))
    const items = filtered.sort((a, b) => b.registeredAt.localeCompare(a.registeredAt)).slice((p - 1) * ps, p * ps)
    const enriched = items.map(w => ({
      ...w,
      departmentName: departments.find(d => d.id === w.departmentId)?.name ?? '',
      typeName: typeNameMap[w.type] ?? w.type,
    }))
    res.json({ success: true, data: { items: enriched, total, page: p, pageSize: ps } })
  } catch (error) {
    res.status(500).json({ success: false, error: '查询失败' })
  }
})

router.get('/trace/:tagCode', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const tagCode = req.params.tagCode
    const item = wasteItems.find(w => w.tagCode === tagCode)
    if (!item) {
      res.status(404).json({ success: false, error: '废弃物不存在' })
      return
    }
    const logs = traceLogs
      .filter(l => l.wasteItemId === item.id)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp))

    const stageMap: Record<string, 'registered' | 'stored' | 'transit' | 'disposed'> = {
      '登记': 'registered',
      '入库': 'stored',
      '运输': 'transit',
      '接收': 'transit',
      '处置': 'disposed',
      '异常': 'transit',
    }

    const events = logs.map(l => ({
      stage: stageMap[l.action] ?? 'registered',
      title: l.action + '操作',
      time: l.timestamp.replace('T', ' ').slice(0, 19),
      operator: users.find(u => u.id === l.operatorId)?.name ?? '',
      detail: l.detail,
    }))

    const statusNameMap: Record<string, string> = {
      registered: '已登记',
      stored: '已暂存',
      transported: '转运中',
      received: '已接收',
      disposed: '已处置',
      exception: '异常',
    }

    res.json({
      success: true,
      data: {
        tagCode: item.tagCode,
        type: typeNameMap[item.type] ?? item.type,
        weight: item.weight,
        department: departments.find(d => d.id === item.departmentId)?.name ?? '',
        status: statusNameMap[item.status] ?? item.status,
        events,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '追溯查询失败' })
  }
})

router.get('/:id', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const param = req.params.id
    let item = wasteItems.find(w => w.id === Number(param))
    if (!item) {
      item = wasteItems.find(w => w.tagCode === param)
    }
    if (!item) {
      res.status(404).json({ success: false, error: '废弃物不存在' })
      return
    }
    const c = item.containerId ? containers.find(ct => ct.id === item.containerId) : null
    const logs = traceLogs.filter(l => l.wasteItemId === item.id).sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    res.json({
      success: true,
      data: {
        id: item.id,
        tagCode: item.tagCode,
        type: typeNameMap[item.type] ?? item.type,
        weight: item.weight,
        department: departments.find(d => d.id === item.departmentId)?.name ?? '',
        departmentId: item.departmentId,
        registeredAt: item.registeredAt.replace('T', ' ').slice(0, 19),
        containerType: c ? containerTypeNameMap[c.type] ?? c.type : '',
        containerId: item.containerId,
        status: item.status,
        description: item.description,
        traceLogs: logs.map(l => ({
          ...l,
          operatorName: users.find(u => u.id === l.operatorId)?.name ?? '',
        })),
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '查询失败' })
  }
})

router.put('/:id/status', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    let item = wasteItems.find(w => w.id === Number(req.params.id))
    if (!item) {
      item = wasteItems.find(w => w.tagCode === req.params.id)
    }
    if (!item) {
      res.status(404).json({ success: false, error: '废弃物不存在' })
      return
    }
    const { status, detail } = req.body as { status: WasteStatus; detail?: string }
    const validStatuses: WasteStatus[] = ['registered', 'stored', 'transported', 'received', 'disposed', 'exception']
    if (!validStatuses.includes(status)) {
      res.status(400).json({ success: false, error: '无效的状态' })
      return
    }
    const now = new Date().toISOString()
    const actionMap: Record<WasteStatus, string> = {
      registered: '登记', stored: '入库', transported: '运输', received: '接收', disposed: '处置', exception: '异常',
    }
    item.status = status
    if (status === 'stored') item.storedAt = now
    if (status === 'transported') item.transportedAt = now
    if (status === 'received') item.receivedAt = now
    if (status === 'disposed') item.disposedAt = now
    addTraceLog({
      wasteItemId: item.id,
      action: actionMap[status],
      operatorId: req.user!.id,
      timestamp: now,
      detail: detail ?? `状态更新为${actionMap[status]}`,
      location: null,
    })
    res.json({ success: true, data: item })
  } catch (error) {
    res.status(500).json({ success: false, error: '状态更新失败' })
  }
})

export default router
