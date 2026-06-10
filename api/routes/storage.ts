import { Router, type Response } from 'express'
import { containers, storagePoints, wasteItems } from '../db.js'
import { authMiddleware, type AuthRequest } from '../middleware/auth.js'

const router = Router()

const containerTypeMap: Record<string, string> = {
  yellow_bag: '黄色医疗废物包装袋',
  red_bag: '红色感染性废物袋',
  sharps_box: '利器盒',
  yellow_box: '黄色医疗废物周转箱',
  small_yellow_box: '小型黄色周转箱',
}

const containerWasteTypeMap: Record<string, string> = {
  yellow_bag: 'infectious',
  red_bag: 'pharmaceutical',
  sharps_box: 'sharps',
  yellow_box: 'infectious',
  small_yellow_box: 'chemical',
}

const wasteTypeLabelMap: Record<string, string> = {
  infectious: '感染性',
  pathological: '病理性',
  sharps: '损伤性',
  pharmaceutical: '药物性',
  chemical: '化学性',
}

const wasteTypeContainerCompat: Record<string, string[]> = {
  infectious: ['yellow_bag', 'yellow_box', 'small_yellow_box'],
  pathological: ['yellow_bag', 'yellow_box', 'small_yellow_box'],
  sharps: ['sharps_box'],
  pharmaceutical: ['red_bag', 'yellow_box'],
  chemical: ['yellow_box', 'small_yellow_box'],
}

router.get('/containers', authMiddleware, (_req: AuthRequest, res: Response): void => {
  try {
    const now = new Date('2026-06-10T08:00:00.000Z').getTime()
    const list = containers.map(c => {
      const sp = storagePoints.find(s => s.id === c.storagePointId)!
      const capacityPercent = Math.round((c.currentWeight / c.capacity) * 100)
      const wasteType = containerWasteTypeMap[c.type] ?? 'infectious'
      let isOverdue = false
      if (c.lastCollectionTime) {
        const hours = (now - new Date(c.lastCollectionTime).getTime()) / 3600000
        isOverdue = hours > 48
      }
      return {
        id: c.id,
        name: `容器-${String(c.id).padStart(3, '0')}`,
        type: wasteType,
        typeName: wasteTypeLabelMap[wasteType] ?? containerTypeMap[c.type] ?? c.type,
        containerType: c.type,
        containerTypeName: containerTypeMap[c.type] ?? c.type,
        capacity: c.capacity,
        currentWeight: c.currentWeight,
        remainingCapacity: Math.round((c.capacity - c.currentWeight) * 10) / 10,
        capacityPercent,
        storagePointId: c.storagePointId,
        storagePointName: sp.name,
        storagePointLocation: sp.location,
        location: sp.name,
        label: wasteTypeLabelMap[wasteType] ?? c.type,
        lastCollectionTime: c.lastCollectionTime,
        storedAt: c.lastCollectionTime ? c.lastCollectionTime.replace('T', ' ').slice(0, 16) : '',
        isOverdue,
      }
    })
    res.json({ success: true, data: list })
  } catch (error) {
    res.status(500).json({ success: false, error: '查询容器列表失败' })
  }
})

router.get('/inventory', authMiddleware, (_req: AuthRequest, res: Response): void => {
  try {
    const now = new Date('2026-06-10T08:00:00.000Z').getTime()
    const inventory = containers.map(c => {
      const sp = storagePoints.find(s => s.id === c.storagePointId)!
      const percentage = Math.round((c.currentWeight / c.capacity) * 100)
      let hoursSinceCollection = null
      if (c.lastCollectionTime) {
        hoursSinceCollection = Math.round((now - new Date(c.lastCollectionTime).getTime()) / 3600000)
      }
      return {
        ...c,
        storagePointName: sp.name,
        storagePointLocation: sp.location,
        typeName: containerTypeMap[c.type] ?? c.type,
        percentage,
        hoursSinceCollection,
        remainingCapacity: Math.round((c.capacity - c.currentWeight) * 10) / 10,
      }
    })
    res.json({ success: true, data: inventory })
  } catch (error) {
    res.status(500).json({ success: false, error: '查询库存失败' })
  }
})

router.post('/recommend', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { wasteType, weight, departmentId } = req.body
    if (!wasteType || !weight) {
      res.status(400).json({ success: false, error: '缺少废物类型或重量' })
      return
    }
    const compatibleTypes = wasteTypeContainerCompat[wasteType]
    if (!compatibleTypes) {
      res.status(400).json({ success: false, error: '无效的废物类型' })
      return
    }
    const numWeight = Number(weight)
    const candidates = containers
      .filter(c => compatibleTypes.includes(c.type) && (c.capacity - c.currentWeight) >= numWeight)
      .sort((a, b) => {
        const pctA = a.currentWeight / a.capacity
        const pctB = b.currentWeight / b.capacity
        return pctB - pctA
      })
    if (candidates.length === 0) {
      res.status(404).json({ success: false, error: '没有找到合适的容器' })
      return
    }
    const recommended = candidates[0]
    const sp = storagePoints.find(s => s.id === recommended.storagePointId)!
    const remainingCapacity = recommended.capacity - recommended.currentWeight
    const percentage = Math.round((recommended.currentWeight / recommended.capacity) * 100)
    const afterPercentage = Math.round(((recommended.currentWeight + numWeight) / recommended.capacity) * 100)

    res.json({
      success: true,
      data: {
        containerId: recommended.id,
        containerType: recommended.type,
        containerName: containerTypeMap[recommended.type] ?? recommended.type,
        storagePointId: sp.id,
        storagePointName: sp.name,
        storagePointLocation: sp.location,
        capacity: recommended.capacity,
        currentWeight: recommended.currentWeight,
        remainingCapacity: Math.round(remainingCapacity * 10) / 10,
        percentage,
        afterFillPercentage: afterPercentage,
        wasteType,
        wasteTypeName: wasteTypeLabelMap[wasteType] ?? wasteType,
        recommendationReason: `该容器已有 ${recommended.currentWeight}kg，放入 ${numWeight}kg 后总重 ${recommended.currentWeight + numWeight}kg，利用率 ${afterPercentage}%，最合适`,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '推荐失败' })
  }
})

router.get('/alerts', authMiddleware, (_req: AuthRequest, res: Response): void => {
  try {
    const now = new Date('2026-06-10T08:00:00.000Z').getTime()
    const overdueItems = wasteItems.filter(w => {
      if (w.status !== 'stored' || !w.storedAt) return false
      const hours = (now - new Date(w.storedAt).getTime()) / 3600000
      return hours > 48
    }).map(w => ({
      ...w,
      hoursStored: Math.round((now - new Date(w.storedAt!).getTime()) / 3600000),
    }))
    const fullContainers = containers
      .filter(c => (c.currentWeight / c.capacity) >= 0.9)
      .map(c => ({
        ...c,
        storagePointName: storagePoints.find(s => s.id === c.storagePointId)?.name ?? '',
        percentage: Math.round((c.currentWeight / c.capacity) * 100),
        containerName: containerTypeMap[c.type] ?? c.type,
      }))
    res.json({ success: true, data: { overdueItems, fullContainers } })
  } catch (error) {
    res.status(500).json({ success: false, error: '查询预警失败' })
  }
})

export default router
