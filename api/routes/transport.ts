import { Router, type Response } from 'express'
import { transportTasks, storagePoints, containers, wasteItems, addTransportTask } from '../db.js'
import { authMiddleware, requireRole, type AuthRequest } from '../middleware/auth.js'

const router = Router()

router.get('/route', authMiddleware, (_req: AuthRequest, res: Response): void => {
  try {
    const now = Date.now()
    const pointUrgency = new Map<number, { weight: number; overdueCount: number; wasteCount: number }>()

    for (const w of wasteItems) {
      if (w.status !== 'stored' || !w.containerId) continue
      const c = containers.find(ct => ct.id === w.containerId)
      if (!c) continue
      const existing = pointUrgency.get(c.storagePointId) ?? { weight: 0, overdueCount: 0, wasteCount: 0 }
      existing.weight += w.weight
      existing.wasteCount += 1
      if (w.storedAt && (now - new Date(w.storedAt).getTime()) / 3600000 > 48) {
        existing.overdueCount += 1
      }
      pointUrgency.set(c.storagePointId, existing)
    }

    const sortedPoints = Array.from(pointUrgency.entries())
      .sort((a, b) => {
        if (b[1].overdueCount !== a[1].overdueCount) return b[1].overdueCount - a[1].overdueCount
        return b[1].weight - a[1].weight
      })
      .map(([spId, info]) => ({ spId, ...info }))

    if (sortedPoints.length === 0) {
      res.json({
        success: true,
        data: {
          stops: [],
          stopNames: [],
          totalDistance: 0,
          estimatedDuration: 0,
        },
      })
      return
    }

    const baseTime = new Date()
    const stops = sortedPoints.map((item, i) => {
      const sp = storagePoints.find(s => s.id === item.spId)!
      const eta = new Date(baseTime.getTime() + i * 8 * 60000)
      return {
        id: sp.id,
        name: sp.name,
        location: sp.location,
        weight: Math.round(item.weight * 10) / 10,
        wasteCount: item.wasteCount,
        overdueCount: item.overdueCount,
        estimatedArrival: eta.toISOString().replace('T', ' ').slice(0, 16),
      }
    })

    const stopNames = stops.map(s => s.name)
    stopNames.push('处置中心A')

    res.json({
      success: true,
      data: {
        stops,
        stopNames,
        totalDistance: Math.round(stops.length * 0.8 * 10) / 10,
        estimatedDuration: stops.length * 8 + 15,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '生成路线失败' })
  }
})

router.post('/plan', authMiddleware, requireRole('admin', 'manager'), (_req: AuthRequest, res: Response): void => {
  try {
    const now = Date.now()
    const pointUrgency = new Map<number, { weight: number; overdueCount: number }>()

    for (const w of wasteItems) {
      if (w.status !== 'stored' || !w.containerId) continue
      const c = containers.find(ct => ct.id === w.containerId)
      if (!c) continue
      const existing = pointUrgency.get(c.storagePointId) ?? { weight: 0, overdueCount: 0 }
      existing.weight += w.weight
      if (w.storedAt && (now - new Date(w.storedAt).getTime()) / 3600000 > 48) {
        existing.overdueCount += 1
      }
      pointUrgency.set(c.storagePointId, existing)
    }

    const sortedPoints = Array.from(pointUrgency.entries())
      .sort((a, b) => {
        if (b[1].overdueCount !== a[1].overdueCount) return b[1].overdueCount - a[1].overdueCount
        return b[1].weight - a[1].weight
      })
      .map(([spId]) => spId)

    if (sortedPoints.length === 0) {
      res.json({ success: true, data: { message: '当前没有需要运输的暂存点', route: [] } })
      return
    }

    const route = sortedPoints.map(spId => ({
      storagePointId: spId,
      storagePointName: storagePoints.find(s => s.id === spId)?.name ?? '',
      arrived: false,
      arrivedAt: null,
    }))

    const relatedWasteIds = wasteItems
      .filter(w => w.status === 'stored' && w.containerId && containers.find(c => c.id === w.containerId)?.storagePointId !== undefined && sortedPoints.includes(containers.find(c => c.id === w.containerId)!.storagePointId))
      .map(w => w.id)

    const task = addTransportTask({
      collectorId: null,
      status: 'pending',
      route: sortedPoints.map(spId => ({ storagePointId: spId, arrived: false, arrivedAt: null })),
      wasteItemIds: relatedWasteIds,
      plannedAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      currentLocation: null,
      currentPointIndex: 0,
    })

    res.status(201).json({ success: true, data: { task, route } })
  } catch (error) {
    res.status(500).json({ success: false, error: '生成运输计划失败' })
  }
})

router.get('/tasks', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const { status, collectorId } = req.query as Record<string, string>
    let filtered = [...transportTasks]
    if (status) filtered = filtered.filter(t => t.status === status)
    if (collectorId) filtered = filtered.filter(t => t.collectorId === Number(collectorId))
    const enriched = filtered.map(t => ({
      ...t,
      routeDetails: t.route.map(r => ({
        ...r,
        storagePointName: storagePoints.find(s => s.id === r.storagePointId)?.name ?? '',
      })),
    }))
    res.json({ success: true, data: enriched })
  } catch (error) {
    res.status(500).json({ success: false, error: '查询任务失败' })
  }
})

router.post('/tasks/:id/accept', authMiddleware, requireRole('collector'), (req: AuthRequest, res: Response): void => {
  try {
    const task = transportTasks.find(t => t.id === Number(req.params.id))
    if (!task) {
      res.status(404).json({ success: false, error: '任务不存在' })
      return
    }
    if (task.status !== 'pending') {
      res.status(400).json({ success: false, error: '任务状态不允许接受' })
      return
    }
    task.collectorId = req.user!.id
    task.status = 'accepted'
    res.json({ success: true, data: task })
  } catch (error) {
    res.status(500).json({ success: false, error: '接受任务失败' })
  }
})

router.put('/tasks/:id/progress', authMiddleware, requireRole('collector'), (req: AuthRequest, res: Response): void => {
  try {
    const task = transportTasks.find(t => t.id === Number(req.params.id))
    if (!task) {
      res.status(404).json({ success: false, error: '任务不存在' })
      return
    }
    if (task.status !== 'accepted' && task.status !== 'in_progress') {
      res.status(400).json({ success: false, error: '任务状态不允许更新进度' })
      return
    }
    const { lat, lng, currentPointIndex, status } = req.body
    const now = new Date().toISOString()
    if (task.status === 'accepted') {
      task.status = 'in_progress'
      task.startedAt = now
    }
    if (lat !== undefined && lng !== undefined) {
      task.currentLocation = { lat, lng }
    }
    if (currentPointIndex !== undefined) {
      task.currentPointIndex = currentPointIndex
      if (currentPointIndex < task.route.length) {
        task.route[currentPointIndex].arrived = true
        task.route[currentPointIndex].arrivedAt = now
      }
    }
    if (status === 'completed') {
      task.status = 'completed'
      task.completedAt = now
      for (const wid of task.wasteItemIds) {
        const w = wasteItems.find(w => w.id === wid)
        if (w && w.status === 'stored') {
          w.status = 'transported'
          w.transportedAt = now
        }
      }
    }
    res.json({ success: true, data: task })
  } catch (error) {
    res.status(500).json({ success: false, error: '更新进度失败' })
  }
})

router.get('/tasks/:id/track', authMiddleware, (req: AuthRequest, res: Response): void => {
  try {
    const task = transportTasks.find(t => t.id === Number(req.params.id))
    if (!task) {
      res.status(404).json({ success: false, error: '任务不存在' })
      return
    }
    res.json({
      success: true,
      data: {
        id: task.id,
        status: task.status,
        currentLocation: task.currentLocation,
        currentPointIndex: task.currentPointIndex,
        route: task.route.map(r => ({
          ...r,
          storagePointName: storagePoints.find(s => s.id === r.storagePointId)?.name ?? '',
          location: (() => { const sp = storagePoints.find(s => s.id === r.storagePointId); return sp ? { lat: sp.lat, lng: sp.lng } : null })(),
        })),
        wasteItemCount: task.wasteItemIds.length,
        startedAt: task.startedAt,
        completedAt: task.completedAt,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: '获取跟踪信息失败' })
  }
})

export default router
