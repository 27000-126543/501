import { Router, type Response } from 'express'
import { wasteItems, addDisposalRecord, addExceptionOrder, addTraceLog, exceptionOrders, departments, users, type ExceptionLevel, containers, storagePoints } from '../db.js'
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

function determineLevel(reason: string): ExceptionLevel {
  const lowerReason = reason.toLowerCase()
  if (lowerReason.includes('破损') || lowerReason.includes('泄漏') || lowerReason.includes('感染') || lowerReason.includes('危急')) {
    return 'critical'
  }
  if (lowerReason.includes('标签') || lowerReason.includes('信息') || lowerReason.includes('分类') || lowerReason.includes('严重')) {
    return 'major'
  }
  return 'minor'
}

router.get('/waste/:tagCode', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const tagCode = req.params.tagCode
    const item = wasteItems.find(w => w.tagCode === tagCode)
    if (!item) {
      res.status(404).json({ success: false, error: '废弃物不存在' })
      return
    }
    const dept = departments.find(d => d.id === item.departmentId)
    const container = item.containerId ? containers.find(c => c.id === item.containerId) : null
    const sp = container ? storagePoints.find(s => s.id === container.storagePointId) : null
    const containerTypeMap: Record<string, string> = {
      yellow_bag: '黄色医疗废物包装袋',
      red_bag: '红色感染性废物袋',
      sharps_box: '利器盒',
      yellow_box: '黄色医疗废物周转箱',
      small_yellow_box: '小型黄色周转箱',
    }
    const statusMap: Record<string, string> = {
      registered: '已登记', stored: '已暂存', transported: '待接收',
      received: '已接收', disposed: '已处置', exception: '异常',
    }
    res.json({
      success: true,
      data: {
        id: item.id,
        tagCode: item.tagCode,
        type: item.type,
        typeName: typeNameMap[item.type] ?? item.type,
        weight: item.weight,
        departmentId: item.departmentId,
        departmentName: dept?.name ?? '',
        status: item.status,
        statusName: statusMap[item.status] ?? item.status,
        description: item.description,
        registeredAt: item.registeredAt.replace('T', ' ').slice(0, 19),
        storedAt: item.storedAt ? item.storedAt.replace('T', ' ').slice(0, 19) : null,
        transportedAt: item.transportedAt ? item.transportedAt.replace('T', ' ').slice(0, 19) : null,
        containerId: item.containerId,
        containerName: container ? containerTypeMap[container.type] ?? container.type : '',
        storagePointName: sp?.name ?? '',
        registeredByName: users.find(u => u.id === item.registeredBy)?.name ?? '',
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '查询失败' })
  }
})

router.post('/inspect', authMiddleware, requireRole('disposal'), (req: AuthRequest, res: Response): void => {
  try {
    const { tagCode, qualified, reason, method } = req.body as {
      tagCode: string
      qualified: boolean
      reason?: string
      method?: string
    }
    if (!tagCode || qualified === undefined) {
      res.status(400).json({ success: false, error: '缺少标签号或检验结果' })
      return
    }
    const item = wasteItems.find(w => w.tagCode === tagCode)
    if (!item) {
      res.status(404).json({ success: false, error: '废弃物不存在' })
      return
    }
    if (item.status !== 'transported' && item.status !== 'received') {
      res.status(400).json({ success: false, error: '当前状态不允许检验，废弃物需处于转运中或已接收状态' })
      return
    }

    const now = new Date().toISOString()
    const operatorId = req.user!.id

    if (item.status !== 'received') {
      item.status = 'received'
      item.receivedAt = now
      addTraceLog({
        wasteItemId: item.id,
        action: '接收',
        operatorId,
        timestamp: now,
        detail: '处置中心接收',
        location: null,
      })
    }

    const disposalMethod = method ?? '高温焚烧'

    if (qualified) {
      item.status = 'disposed'
      item.disposedAt = now

      addDisposalRecord({
        wasteItemId: item.id,
        operatorId,
        method: disposalMethod,
        qualified: true,
        inspectedAt: now,
        disposedAt: now,
        remark: null,
      })

      addTraceLog({
        wasteItemId: item.id,
        action: '处置',
        operatorId,
        timestamp: now,
        detail: `检验合格，${disposalMethod}处置完成`,
        location: null,
      })

      res.json({
        success: true,
        data: {
          wasteItem: {
            ...item,
            typeName: typeNameMap[item.type] ?? item.type,
            departmentName: departments.find(d => d.id === item.departmentId)?.name ?? '',
          },
          disposalRecord: { method: disposalMethod, inspectedAt: now, disposedAt: now, qualified: true },
        },
      })
    } else {
      if (!reason || reason.trim().length === 0) {
        res.status(400).json({ success: false, error: '不合格必须填写原因说明' })
        return
      }

      item.status = 'exception'

      const level: ExceptionLevel = determineLevel(reason)
      const requiredLevels = level === 'minor' ? 1 : level === 'major' ? 2 : 3
      const approvals = Array.from({ length: requiredLevels }, (_, i) => ({
        level: i + 1,
        userId: null as number | null,
        result: null as 'approved' | 'rejected' | null,
        comment: null as string | null,
        approvedAt: null as string | null,
      }))

      addDisposalRecord({
        wasteItemId: item.id,
        operatorId,
        method: disposalMethod,
        qualified: false,
        inspectedAt: now,
        disposedAt: null,
        remark: reason,
      })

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
        operatorId,
        timestamp: now,
        detail: `检验不合格，创建异常工单（${levelNameMap[level]}），原因：${reason}`,
        location: null,
      })

      res.status(201).json({
        success: true,
        data: {
          wasteItem: {
            ...item,
            typeName: typeNameMap[item.type] ?? item.type,
            departmentName: departments.find(d => d.id === item.departmentId)?.name ?? '',
          },
          exceptionOrder: {
            id: order.id,
            level: order.level,
            levelLabel: levelNameMap[order.level],
            reason: order.reason,
            status: order.status,
            currentLevel: 1,
            totalLevels: requiredLevels,
          },
        },
      })
    }
  } catch (error) {
    res.status(500).json({ success: false, error: '检验提交失败' })
  }
})

router.get('/exceptions', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { status, level, page = '1', pageSize = '20' } = req.query as Record<string, string>
    const user = req.user
    let filtered = [...exceptionOrders]

    if (user?.role === 'department' && user.departmentId) {
      const deptWasteIds = wasteItems
        .filter(w => w.departmentId === user.departmentId)
        .map(w => w.id)
      filtered = filtered.filter(e => deptWasteIds.includes(e.wasteItemId))
    }

    if (status) filtered = filtered.filter(e => e.status === status)
    if (level) filtered = filtered.filter(e => e.level === level)

    const containerTypeMap: Record<string, string> = {
      yellow_bag: '黄色医疗废物包装袋',
      red_bag: '红色感染性废物袋',
      sharps_box: '利器盒',
      yellow_box: '黄色医疗废物周转箱',
      small_yellow_box: '小型黄色周转箱',
    }

    const enriched = filtered.map(e => {
      const wasteItem = wasteItems.find(w => w.id === e.wasteItemId) ?? null
      const deptName = wasteItem ? departments.find(d => d.id === wasteItem.departmentId)?.name ?? '' : ''
      const container = wasteItem?.containerId ? containers.find(c => c.id === wasteItem.containerId) : null
      const storagePoint = container ? storagePoints.find(s => s.id === container.storagePointId) : null

      const currentApprovalIndex = e.approvals.findIndex(a => a.result === null)
      const currentLevel = currentApprovalIndex === -1 ? e.approvals.length + 1 : currentApprovalIndex + 1
      const totalLevels = e.approvals.length
      const lastApproved = e.approvals.filter(a => a.result === 'approved').length

      const canApprove =
        (user?.role === 'admin' || user?.role === 'manager') &&
        e.status === 'pending' &&
        currentApprovalIndex !== -1

      return {
        id: e.id,
        wasteItemId: e.wasteItemId,
        tagCode: wasteItem?.tagCode ?? '',
        wasteType: wasteItem?.type ?? '',
        wasteTypeName: wasteItem ? (typeNameMap[wasteItem.type] ?? wasteItem.type) : '',
        weight: wasteItem?.weight ?? 0,
        reason: e.reason,
        level: e.level,
        levelLabel: levelNameMap[e.level] ?? e.level,
        status: e.status,
        statusLabel: e.status === 'pending' ? '待审批' : e.status === 'approved' ? '已批准' : '已驳回',
        department: deptName,
        storagePoint: storagePoint?.name ?? '',
        containerName: container ? containerTypeMap[container.type] ?? container.type : '',
        createdAt: e.createdAt.replace('T', ' ').slice(0, 16),
        reportedBy: '处置中心',
        currentLevel,
        totalLevels,
        approvedLevels: lastApproved,
        canApprove,
        approvals: e.approvals.map(a => ({
          level: a.level,
          userId: a.userId,
          userName: a.userId ? users.find(u => u.id === a.userId)?.name ?? '' : null,
          result: a.result,
          resultLabel: a.result === 'approved' ? '通过' : a.result === 'rejected' ? '驳回' : '待审批',
          comment: a.comment,
          approvedAt: a.approvedAt ? a.approvedAt.replace('T', ' ').slice(0, 16) : null,
        })),
      }
    })

    const total = enriched.length
    const p = Math.max(1, Number(page))
    const ps = Math.max(1, Number(pageSize))
    const items = enriched
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice((p - 1) * ps, p * ps)

    res.json({ success: true, data: { items, total, page: p, pageSize: ps } })
  } catch (error) {
    res.status(500).json({ success: false, error: '查询异常工单失败' })
  }
})

router.put('/exceptions/:id/approve', authMiddleware, requireRole('admin', 'manager'), (req: AuthRequest, res: Response): void => {
  try {
    const orderId = Number(req.params.id)
    const order = exceptionOrders.find(e => e.id === orderId)
    if (!order) {
      res.status(404).json({ success: false, error: '异常工单不存在' })
      return
    }
    if (order.status !== 'pending') {
      res.status(400).json({ success: false, error: `工单已${order.status === 'approved' ? '批准' : '驳回'}，无需重复审批` })
      return
    }
    const { result, comment } = req.body as { result: 'approved' | 'rejected'; comment?: string }
    if (!result || !['approved', 'rejected'].includes(result)) {
      res.status(400).json({ success: false, error: '无效的审批结果' })
      return
    }

    const pendingIndex = order.approvals.findIndex(a => a.result === null)
    if (pendingIndex === -1) {
      res.status(400).json({ success: false, error: '没有待审批的层级' })
      return
    }

    const now = new Date().toISOString()
    const approval = order.approvals[pendingIndex]
    approval.userId = req.user!.id
    approval.result = result
    approval.comment = comment ?? null
    approval.approvedAt = now

    let finalStatus = order.status
    let resolved: string | null = null

    if (result === 'rejected') {
      order.status = 'rejected'
      order.resolvedAt = now
      finalStatus = 'rejected'
      resolved = now

      const item = wasteItems.find(w => w.id === order.wasteItemId)
      if (item) {
        item.status = 'received'
        addTraceLog({
          wasteItemId: item.id,
          action: '审批',
          operatorId: req.user!.id,
          timestamp: now,
          detail: `异常工单第${approval.level}级审批驳回：${comment ?? '无说明'}，退回重新处理`,
          location: null,
        })
      }
    } else {
      const allApproved = order.approvals.every(a => a.result === 'approved')
      if (allApproved) {
        order.status = 'approved'
        order.resolvedAt = now
        finalStatus = 'approved'
        resolved = now

        const item = wasteItems.find(w => w.id === order.wasteItemId)
        if (item) {
          item.status = 'disposed'
          item.disposedAt = now
          addTraceLog({
            wasteItemId: item.id,
            action: '处置',
            operatorId: req.user!.id,
            timestamp: now,
            detail: '异常工单全部审批通过，完成特殊处置',
            location: null,
          })
        }
      } else {
        finalStatus = 'pending'
      }

      const item = wasteItems.find(w => w.id === order.wasteItemId)
      if (item) {
        addTraceLog({
          wasteItemId: item.id,
          action: '审批',
          operatorId: req.user!.id,
          timestamp: now,
          detail: `异常工单第${approval.level}级审批通过${comment ? '：' + comment : ''}`,
          location: null,
        })
      }
    }

    const currentLevel = finalStatus === 'pending'
      ? order.approvals.findIndex(a => a.result === null) + 1
      : order.approvals.length + 1

    res.json({
      success: true,
      data: {
        id: order.id,
        status: finalStatus,
        statusLabel: finalStatus === 'approved' ? '已批准' : finalStatus === 'rejected' ? '已驳回' : '待审批',
        currentLevel,
        totalLevels: order.approvals.length,
        resolvedAt: resolved ? resolved.replace('T', ' ').slice(0, 16) : null,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '审批失败' })
  }
})

export default router
