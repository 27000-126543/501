import { Router, type Response } from 'express'
import { wasteItems, addDisposalRecord, addExceptionOrder, addTraceLog, exceptionOrders, departments, users, type ExceptionLevel } from '../db.js'
import { authMiddleware, requireRole, type AuthRequest } from '../middleware/auth.js'

const router = Router()

const typeNameMap: Record<string, string> = {
  infectious: '感染性',
  pathological: '病理性',
  sharps: '损伤性',
  pharmaceutical: '药物性',
  chemical: '化学性',
}

const levelNameMap: Record<string, string> = {
  minor: '轻微',
  major: '严重',
  critical: '危急',
}

router.post('/receive', authMiddleware, requireRole('disposal'), (req: AuthRequest, res: Response): void => {
  try {
    const { tagCode, method, qualified, inspectionResult, remark } = req.body
    if (!tagCode) {
      res.status(400).json({ success: false, error: '缺少标签号' })
      return
    }
    const item = wasteItems.find(w => w.tagCode === tagCode)
    if (!item) {
      res.status(404).json({ success: false, error: '废弃物不存在' })
      return
    }
    if (item.status !== 'transported') {
      res.status(400).json({ success: false, error: '废弃物状态不允许接收' })
      return
    }
    const now = new Date().toISOString()
    item.status = 'received'
    item.receivedAt = now

    const isQualified = inspectionResult === 'qualified' || qualified !== false

    const record = addDisposalRecord({
      wasteItemId: item.id,
      operatorId: req.user!.id,
      method: method ?? '焚烧',
      qualified: isQualified,
      inspectedAt: now,
      disposedAt: isQualified ? now : null,
      remark: remark ?? null,
    })

    addTraceLog({
      wasteItemId: item.id,
      action: '接收',
      operatorId: req.user!.id,
      timestamp: now,
      detail: `处置中心接收，检验${isQualified ? '合格' : '不合格'}`,
      location: null,
    })

    if (isQualified) {
      item.status = 'disposed'
      item.disposedAt = now
      addTraceLog({
        wasteItemId: item.id,
        action: '处置',
        operatorId: req.user!.id,
        timestamp: now,
        detail: `已完成处置，方式：${method ?? '焚烧'}`,
        location: null,
      })
    }

    res.status(201).json({ success: true, data: { wasteItem: item, disposalRecord: record } })
  } catch (error) {
    res.status(500).json({ success: false, error: '接收失败' })
  }
})

router.post('/inspect', authMiddleware, requireRole('disposal'), (req: AuthRequest, res: Response): void => {
  try {
    const { tagCode, result } = req.body
    if (!tagCode || !result) {
      res.status(400).json({ success: false, error: '缺少标签号或检验结果' })
      return
    }
    const item = wasteItems.find(w => w.tagCode === tagCode)
    if (!item) {
      res.status(404).json({ success: false, error: '废弃物不存在' })
      return
    }
    if (item.status !== 'transported' && item.status !== 'received') {
      res.status(400).json({ success: false, error: '废弃物状态不允许检验' })
      return
    }

    const now = new Date().toISOString()
    const isQualified = result === 'qualified'

    if (item.status !== 'received') {
      item.status = 'received'
      item.receivedAt = now
    }

    const record = addDisposalRecord({
      wasteItemId: item.id,
      operatorId: req.user!.id,
      method: '焚烧',
      qualified: isQualified,
      inspectedAt: now,
      disposedAt: isQualified ? now : null,
      remark: null,
    })

    addTraceLog({
      wasteItemId: item.id,
      action: '检验',
      operatorId: req.user!.id,
      timestamp: now,
      detail: `处置中心检验结果：${isQualified ? '合格' : '不合格'}`,
      location: null,
    })

    if (isQualified) {
      item.status = 'disposed'
      item.disposedAt = now
      addTraceLog({
        wasteItemId: item.id,
        action: '处置',
        operatorId: req.user!.id,
        timestamp: now,
        detail: '检验合格，已完成处置',
        location: null,
      })
    } else {
      item.status = 'exception'
    }

    res.json({ success: true, data: { wasteItem: item, disposalRecord: record } })
  } catch (error) {
    res.status(500).json({ success: false, error: '检验提交失败' })
  }
})

router.post('/exception', authMiddleware, requireRole('disposal'), (req: AuthRequest, res: Response): void => {
  try {
    const { wasteItemId, tagCode, level, reason } = req.body
    let resolvedWasteId: number | null = null
    if (wasteItemId) {
      resolvedWasteId = Number(wasteItemId)
    } else if (tagCode) {
      const item = wasteItems.find(w => w.tagCode === tagCode)
      if (item) resolvedWasteId = item.id
    }
    if (!resolvedWasteId || !level || !reason) {
      res.status(400).json({ success: false, error: '缺少必填字段' })
      return
    }
    const validLevels: ExceptionLevel[] = ['minor', 'major', 'critical']
    if (!validLevels.includes(level)) {
      res.status(400).json({ success: false, error: '无效的异常等级' })
      return
    }
    const item = wasteItems.find(w => w.id === resolvedWasteId)
    if (!item) {
      res.status(404).json({ success: false, error: '废弃物不存在' })
      return
    }

    const requiredApprovals = level === 'minor' ? 1 : level === 'major' ? 2 : 3
    const approvals = Array.from({ length: requiredApprovals }, (_, i) => ({
      level: i + 1,
      userId: null,
      result: null as 'approved' | 'rejected' | null,
      comment: null as string | null,
      approvedAt: null as string | null,
    }))

    const now = new Date().toISOString()
    item.status = 'exception'

    const order = addExceptionOrder({
      wasteItemId: item.id,
      level,
      reason,
      status: 'pending',
      approvals,
      createdAt: now,
      resolvedAt: null,
    })

    addTraceLog({
      wasteItemId: item.id,
      action: '异常',
      operatorId: req.user!.id,
      timestamp: now,
      detail: `创建异常工单，等级：${level}，原因：${reason}`,
      location: null,
    })

    res.status(201).json({ success: true, data: order })
  } catch (error) {
    res.status(500).json({ success: false, error: '创建异常工单失败' })
  }
})

router.get('/exceptions', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { status, level } = req.query as Record<string, string>
    let filtered = [...exceptionOrders]
    if (status) filtered = filtered.filter(e => e.status === status)
    if (level) filtered = filtered.filter(e => e.level === level)

    const enriched = filtered.map(e => {
      const wasteItem = wasteItems.find(w => w.id === e.wasteItemId) ?? null
      const deptName = wasteItem ? departments.find(d => d.id === wasteItem.departmentId)?.name ?? '' : ''
      const reporter = e.approvals[0]?.userId ? users.find(u => u.id === e.approvals[0].userId) : null
      return {
        id: e.id,
        wasteItemId: e.wasteItemId,
        tagCode: wasteItem?.tagCode ?? '',
        type: wasteItem ? (typeNameMap[wasteItem.type] ?? wasteItem.type) : '',
        description: e.reason,
        severity: e.level,
        severityLabel: levelNameMap[e.level] ?? e.level,
        status: e.status,
        reportedAt: e.createdAt.replace('T', ' ').slice(0, 16),
        reportedBy: reporter?.name ?? '处置员',
        department: deptName,
        approvals: e.approvals,
      }
    })
    res.json({ success: true, data: enriched })
  } catch (error) {
    res.status(500).json({ success: false, error: '查询异常工单失败' })
  }
})

router.put('/exceptions/:id/approve', authMiddleware, requireRole('admin', 'manager'), (req: AuthRequest, res: Response): void => {
  try {
    const order = exceptionOrders.find(e => e.id === Number(req.params.id))
    if (!order) {
      res.status(404).json({ success: false, error: '异常工单不存在' })
      return
    }
    if (order.status !== 'pending') {
      res.status(400).json({ success: false, error: '工单已处理' })
      return
    }
    const { result, comment } = req.body as { result: 'approved' | 'rejected'; comment?: string }
    if (!result || !['approved', 'rejected'].includes(result)) {
      res.status(400).json({ success: false, error: '无效的审批结果' })
      return
    }

    const pendingApproval = order.approvals.find(a => a.result === null)
    if (!pendingApproval) {
      res.status(400).json({ success: false, error: '没有待审批的层级' })
      return
    }

    const now = new Date().toISOString()
    pendingApproval.userId = req.user!.id
    pendingApproval.result = result
    pendingApproval.comment = comment ?? null
    pendingApproval.approvedAt = now

    if (result === 'rejected') {
      order.status = 'rejected'
      order.resolvedAt = now
    } else {
      const allApproved = order.approvals.every(a => a.result === 'approved')
      if (allApproved) {
        order.status = 'approved'
        order.resolvedAt = now
      }
    }

    addTraceLog({
      wasteItemId: order.wasteItemId,
      action: '审批',
      operatorId: req.user!.id,
      timestamp: now,
      detail: `异常工单第${pendingApproval.level}级审批：${result === 'approved' ? '通过' : '拒绝'}${comment ? '，' + comment : ''}`,
      location: null,
    })

    res.json({ success: true, data: order })
  } catch (error) {
    res.status(500).json({ success: false, error: '审批失败' })
  }
})

export default router
