import bcryptjs from 'bcryptjs'

export interface Department {
  id: number
  name: string
  code: string
}

export interface StoragePoint {
  id: number
  name: string
  location: string
  lat: number
  lng: number
}

export interface Container {
  id: number
  storagePointId: number
  type: string
  capacity: number
  currentWeight: number
  lastCollectionTime: string | null
}

export interface User {
  id: number
  username: string
  password: string
  name: string
  role: 'admin' | 'department' | 'collector' | 'disposal' | 'manager'
  departmentId: number | null
  phone: string
  active: boolean
}

export type WasteStatus = 'registered' | 'stored' | 'transported' | 'received' | 'disposed' | 'exception'
export type WasteType = 'infectious' | 'pathological' | 'sharps' | 'pharmaceutical' | 'chemical'
export type ExceptionLevel = 'minor' | 'major' | 'critical'

export interface WasteItem {
  id: number
  tagCode: string
  departmentId: number
  type: WasteType
  weight: number
  status: WasteStatus
  containerId: number | null
  registeredAt: string
  storedAt: string | null
  transportedAt: string | null
  receivedAt: string | null
  disposedAt: string | null
  description: string
  registeredBy: number
}

export interface TransportTask {
  id: number
  collectorId: number | null
  status: 'pending' | 'accepted' | 'in_progress' | 'completed'
  route: { storagePointId: number; arrived: boolean; arrivedAt: string | null }[]
  wasteItemIds: number[]
  plannedAt: string
  startedAt: string | null
  completedAt: string | null
  currentLocation: { lat: number; lng: number } | null
  currentPointIndex: number
}

export interface DisposalRecord {
  id: number
  wasteItemId: number
  operatorId: number
  method: string
  qualified: boolean
  inspectedAt: string
  disposedAt: string | null
  remark: string | null
}

export interface ExceptionOrder {
  id: number
  wasteItemId: number
  level: ExceptionLevel
  reason: string
  status: 'pending' | 'approved' | 'rejected'
  approvals: { level: number; userId: number | null; result: 'approved' | 'rejected' | null; comment: string | null; approvedAt: string | null }[]
  createdAt: string
  resolvedAt: string | null
}

export interface TraceLog {
  id: number
  wasteItemId: number
  action: string
  operatorId: number
  timestamp: string
  detail: string
  location: string | null
}

function daysAgo(n: number): string {
  const d = new Date('2026-06-10T08:00:00.000Z')
  d.setDate(d.getDate() - n)
  return d.toISOString()
}

function daysAgoAt(n: number, hour: number, min: number): string {
  const d = new Date('2026-06-10T08:00:00.000Z')
  d.setDate(d.getDate() - n)
  d.setHours(hour, min, 0, 0)
  return d.toISOString()
}

export const departments: Department[] = [
  { id: 1, name: '内科', code: 'MED' },
  { id: 2, name: '外科', code: 'SUR' },
  { id: 3, name: '妇产科', code: 'OBG' },
  { id: 4, name: '儿科', code: 'PED' },
  { id: 5, name: '急诊科', code: 'EMG' },
  { id: 6, name: '检验科', code: 'LAB' },
]

export const storagePoints: StoragePoint[] = [
  { id: 1, name: 'A栋暂存点', location: 'A栋一楼西侧', lat: 31.2304, lng: 121.4737 },
  { id: 2, name: 'B栋暂存点', location: 'B栋负一层', lat: 31.2310, lng: 121.4745 },
  { id: 3, name: 'C栋暂存点', location: 'C栋二楼东侧', lat: 31.2298, lng: 121.4750 },
  { id: 4, name: '急诊暂存点', location: '急诊楼后方', lat: 31.2308, lng: 121.4730 },
  { id: 5, name: '检验科暂存点', location: '检验科地下室', lat: 31.2295, lng: 121.4742 },
]

export const containers: Container[] = [
  { id: 1, storagePointId: 1, type: 'yellow_bag', capacity: 50, currentWeight: 22.5, lastCollectionTime: daysAgo(1) },
  { id: 2, storagePointId: 1, type: 'red_bag', capacity: 40, currentWeight: 15.0, lastCollectionTime: daysAgo(2) },
  { id: 3, storagePointId: 1, type: 'sharps_box', capacity: 20, currentWeight: 8.0, lastCollectionTime: daysAgo(1) },
  { id: 4, storagePointId: 2, type: 'yellow_bag', capacity: 50, currentWeight: 35.0, lastCollectionTime: daysAgo(3) },
  { id: 5, storagePointId: 2, type: 'yellow_box', capacity: 30, currentWeight: 12.0, lastCollectionTime: daysAgo(1) },
  { id: 6, storagePointId: 2, type: 'sharps_box', capacity: 20, currentWeight: 18.0, lastCollectionTime: daysAgo(4) },
  { id: 7, storagePointId: 3, type: 'yellow_bag', capacity: 50, currentWeight: 40.0, lastCollectionTime: daysAgo(3) },
  { id: 8, storagePointId: 3, type: 'red_bag', capacity: 40, currentWeight: 10.0, lastCollectionTime: daysAgo(2) },
  { id: 9, storagePointId: 3, type: 'small_yellow_box', capacity: 15, currentWeight: 5.0, lastCollectionTime: daysAgo(1) },
  { id: 10, storagePointId: 4, type: 'yellow_bag', capacity: 50, currentWeight: 45.0, lastCollectionTime: daysAgo(2) },
  { id: 11, storagePointId: 4, type: 'sharps_box', capacity: 20, currentWeight: 14.0, lastCollectionTime: daysAgo(5) },
  { id: 12, storagePointId: 4, type: 'red_bag', capacity: 40, currentWeight: 20.0, lastCollectionTime: daysAgo(1) },
  { id: 13, storagePointId: 5, type: 'yellow_bag', capacity: 50, currentWeight: 28.0, lastCollectionTime: daysAgo(2) },
  { id: 14, storagePointId: 5, type: 'yellow_box', capacity: 30, currentWeight: 22.0, lastCollectionTime: daysAgo(3) },
  { id: 15, storagePointId: 5, type: 'sharps_box', capacity: 20, currentWeight: 6.0, lastCollectionTime: daysAgo(1) },
]

export const users: User[] = [
  { id: 1, username: 'admin', password: bcryptjs.hashSync('admin123', 10), name: '系统管理员', role: 'admin', departmentId: null, phone: '13800000001', active: true },
  { id: 2, username: 'dept1', password: bcryptjs.hashSync('123456', 10), name: '张医生', role: 'department', departmentId: 1, phone: '13800000002', active: true },
  { id: 3, username: 'dept2', password: bcryptjs.hashSync('123456', 10), name: '李医生', role: 'department', departmentId: 2, phone: '13800000003', active: true },
  { id: 4, username: 'collector1', password: bcryptjs.hashSync('123456', 10), name: '王收集员', role: 'collector', departmentId: null, phone: '13800000004', active: true },
  { id: 5, username: 'collector2', password: bcryptjs.hashSync('123456', 10), name: '赵收集员', role: 'collector', departmentId: null, phone: '13800000005', active: true },
  { id: 6, username: 'disposal1', password: bcryptjs.hashSync('123456', 10), name: '陈处置员', role: 'disposal', departmentId: null, phone: '13800000006', active: true },
  { id: 7, username: 'disposal2', password: bcryptjs.hashSync('123456', 10), name: '刘处置员', role: 'disposal', departmentId: null, phone: '13800000007', active: true },
  { id: 8, username: 'manager', password: bcryptjs.hashSync('123456', 10), name: '周主管', role: 'manager', departmentId: null, phone: '13800000008', active: true },
]

const wasteItemsData: Omit<WasteItem, 'id'>[] = [
  { tagCode: 'MW-20260610-0001', departmentId: 1, type: 'infectious', weight: 3.5, status: 'registered', containerId: 1, registeredAt: daysAgoAt(0, 8, 30), storedAt: null, transportedAt: null, receivedAt: null, disposedAt: null, description: '内科感染性废物', registeredBy: 2 },
  { tagCode: 'MW-20260610-0002', departmentId: 2, type: 'sharps', weight: 1.2, status: 'registered', containerId: 3, registeredAt: daysAgoAt(0, 9, 0), storedAt: null, transportedAt: null, receivedAt: null, disposedAt: null, description: '外科损伤性废物', registeredBy: 3 },
  { tagCode: 'MW-20260610-0003', departmentId: 5, type: 'infectious', weight: 5.0, status: 'stored', containerId: 10, registeredAt: daysAgoAt(0, 7, 0), storedAt: daysAgoAt(0, 7, 30), transportedAt: null, receivedAt: null, disposedAt: null, description: '急诊感染性废物', registeredBy: 2 },
  { tagCode: 'MW-20260609-0001', departmentId: 1, type: 'pathological', weight: 2.0, status: 'stored', containerId: 2, registeredAt: daysAgoAt(1, 10, 0), storedAt: daysAgoAt(1, 10, 30), transportedAt: null, receivedAt: null, disposedAt: null, description: '内科病理性废物', registeredBy: 2 },
  { tagCode: 'MW-20260609-0002', departmentId: 3, type: 'pharmaceutical', weight: 0.8, status: 'stored', containerId: 8, registeredAt: daysAgoAt(1, 9, 30), storedAt: daysAgoAt(1, 10, 0), transportedAt: null, receivedAt: null, disposedAt: null, description: '妇产科药物性废物', registeredBy: 3 },
  { tagCode: 'MW-20260609-0003', departmentId: 6, type: 'chemical', weight: 4.0, status: 'transported', containerId: 13, registeredAt: daysAgoAt(1, 8, 0), storedAt: daysAgoAt(1, 8, 30), transportedAt: daysAgoAt(1, 14, 0), receivedAt: null, disposedAt: null, description: '检验科化学性废物', registeredBy: 2 },
  { tagCode: 'MW-20260608-0001', departmentId: 2, type: 'infectious', weight: 6.0, status: 'transported', containerId: 5, registeredAt: daysAgoAt(2, 8, 30), storedAt: daysAgoAt(2, 9, 0), transportedAt: daysAgoAt(2, 15, 0), receivedAt: null, disposedAt: null, description: '外科感染性废物', registeredBy: 3 },
  { tagCode: 'MW-20260608-0002', departmentId: 4, type: 'sharps', weight: 1.5, status: 'received', containerId: 9, registeredAt: daysAgoAt(2, 11, 0), storedAt: daysAgoAt(2, 11, 30), transportedAt: daysAgoAt(2, 16, 0), receivedAt: daysAgoAt(1, 9, 0), disposedAt: null, description: '儿科损伤性废物', registeredBy: 2 },
  { tagCode: 'MW-20260608-0003', departmentId: 5, type: 'infectious', weight: 4.5, status: 'received', containerId: 10, registeredAt: daysAgoAt(2, 7, 30), storedAt: daysAgoAt(2, 8, 0), transportedAt: daysAgoAt(2, 14, 0), receivedAt: daysAgoAt(1, 10, 0), disposedAt: null, description: '急诊感染性废物', registeredBy: 3 },
  { tagCode: 'MW-20260607-0001', departmentId: 1, type: 'infectious', weight: 3.0, status: 'disposed', containerId: 1, registeredAt: daysAgoAt(3, 9, 0), storedAt: daysAgoAt(3, 9, 30), transportedAt: daysAgoAt(3, 15, 0), receivedAt: daysAgoAt(2, 9, 0), disposedAt: daysAgoAt(1, 14, 0), description: '内科感染性废物', registeredBy: 2 },
  { tagCode: 'MW-20260607-0002', departmentId: 6, type: 'chemical', weight: 2.5, status: 'disposed', containerId: 14, registeredAt: daysAgoAt(3, 8, 0), storedAt: daysAgoAt(3, 8, 30), transportedAt: daysAgoAt(3, 14, 30), receivedAt: daysAgoAt(2, 10, 0), disposedAt: daysAgoAt(1, 15, 0), description: '检验科化学性废物', registeredBy: 2 },
  { tagCode: 'MW-20260607-0003', departmentId: 3, type: 'pathological', weight: 1.8, status: 'disposed', containerId: 8, registeredAt: daysAgoAt(3, 10, 30), storedAt: daysAgoAt(3, 11, 0), transportedAt: daysAgoAt(3, 16, 0), receivedAt: daysAgoAt(2, 11, 0), disposedAt: daysAgoAt(1, 16, 0), description: '妇产科病理性废物', registeredBy: 3 },
  { tagCode: 'MW-20260606-0001', departmentId: 2, type: 'sharps', weight: 2.0, status: 'disposed', containerId: 6, registeredAt: daysAgoAt(4, 9, 30), storedAt: daysAgoAt(4, 10, 0), transportedAt: daysAgoAt(4, 15, 30), receivedAt: daysAgoAt(3, 9, 0), disposedAt: daysAgoAt(2, 14, 0), description: '外科损伤性废物', registeredBy: 3 },
  { tagCode: 'MW-20260606-0002', departmentId: 4, type: 'infectious', weight: 5.5, status: 'disposed', containerId: 9, registeredAt: daysAgoAt(4, 8, 30), storedAt: daysAgoAt(4, 9, 0), transportedAt: daysAgoAt(4, 14, 0), receivedAt: daysAgoAt(3, 10, 0), disposedAt: daysAgoAt(2, 15, 0), description: '儿科感染性废物', registeredBy: 2 },
  { tagCode: 'MW-20260606-0003', departmentId: 5, type: 'pharmaceutical', weight: 0.5, status: 'disposed', containerId: 11, registeredAt: daysAgoAt(4, 11, 0), storedAt: daysAgoAt(4, 11, 30), transportedAt: daysAgoAt(4, 16, 0), receivedAt: daysAgoAt(3, 11, 0), disposedAt: daysAgoAt(2, 16, 0), description: '急诊药物性废物', registeredBy: 3 },
  { tagCode: 'MW-20260605-0001', departmentId: 1, type: 'infectious', weight: 4.0, status: 'disposed', containerId: 2, registeredAt: daysAgoAt(5, 9, 0), storedAt: daysAgoAt(5, 9, 30), transportedAt: daysAgoAt(5, 15, 0), receivedAt: daysAgoAt(4, 9, 0), disposedAt: daysAgoAt(3, 14, 0), description: '内科感染性废物', registeredBy: 2 },
  { tagCode: 'MW-20260605-0002', departmentId: 3, type: 'infectious', weight: 3.8, status: 'disposed', containerId: 7, registeredAt: daysAgoAt(5, 10, 0), storedAt: daysAgoAt(5, 10, 30), transportedAt: daysAgoAt(5, 15, 30), receivedAt: daysAgoAt(4, 10, 0), disposedAt: daysAgoAt(3, 15, 0), description: '妇产科感染性废物', registeredBy: 3 },
  { tagCode: 'MW-20260605-0003', departmentId: 6, type: 'pathological', weight: 1.5, status: 'disposed', containerId: 13, registeredAt: daysAgoAt(5, 8, 30), storedAt: daysAgoAt(5, 9, 0), transportedAt: daysAgoAt(5, 14, 0), receivedAt: daysAgoAt(4, 11, 0), disposedAt: daysAgoAt(3, 16, 0), description: '检验科病理性废物', registeredBy: 2 },
  { tagCode: 'MW-20260604-0001', departmentId: 2, type: 'chemical', weight: 3.0, status: 'disposed', containerId: 5, registeredAt: daysAgoAt(6, 9, 0), storedAt: daysAgoAt(6, 9, 30), transportedAt: daysAgoAt(6, 15, 0), receivedAt: daysAgoAt(5, 9, 0), disposedAt: daysAgoAt(4, 14, 0), description: '外科化学性废物', registeredBy: 3 },
  { tagCode: 'MW-20260604-0002', departmentId: 4, type: 'sharps', weight: 1.0, status: 'disposed', containerId: 9, registeredAt: daysAgoAt(6, 11, 0), storedAt: daysAgoAt(6, 11, 30), transportedAt: daysAgoAt(6, 16, 0), receivedAt: daysAgoAt(5, 10, 0), disposedAt: daysAgoAt(4, 15, 0), description: '儿科损伤性废物', registeredBy: 2 },
  { tagCode: 'MW-20260603-0001', departmentId: 1, type: 'pharmaceutical', weight: 0.6, status: 'disposed', containerId: 1, registeredAt: daysAgoAt(7, 9, 30), storedAt: daysAgoAt(7, 10, 0), transportedAt: daysAgoAt(7, 15, 0), receivedAt: daysAgoAt(6, 9, 0), disposedAt: daysAgoAt(5, 14, 0), description: '内科药物性废物', registeredBy: 2 },
  { tagCode: 'MW-20260603-0002', departmentId: 5, type: 'infectious', weight: 7.0, status: 'disposed', containerId: 10, registeredAt: daysAgoAt(7, 8, 0), storedAt: daysAgoAt(7, 8, 30), transportedAt: daysAgoAt(7, 14, 0), receivedAt: daysAgoAt(6, 10, 0), disposedAt: daysAgoAt(5, 15, 0), description: '急诊感染性废物', registeredBy: 3 },
  { tagCode: 'MW-20260602-0001', departmentId: 3, type: 'sharps', weight: 1.3, status: 'disposed', containerId: 8, registeredAt: daysAgoAt(8, 10, 0), storedAt: daysAgoAt(8, 10, 30), transportedAt: daysAgoAt(8, 15, 30), receivedAt: daysAgoAt(7, 9, 0), disposedAt: daysAgoAt(6, 14, 0), description: '妇产科损伤性废物', registeredBy: 3 },
  { tagCode: 'MW-20260602-0002', departmentId: 6, type: 'infectious', weight: 4.2, status: 'disposed', containerId: 14, registeredAt: daysAgoAt(8, 8, 30), storedAt: daysAgoAt(8, 9, 0), transportedAt: daysAgoAt(8, 14, 0), receivedAt: daysAgoAt(7, 10, 0), disposedAt: daysAgoAt(6, 15, 0), description: '检验科感染性废物', registeredBy: 2 },
  { tagCode: 'MW-20260601-0001', departmentId: 2, type: 'pathological', weight: 2.2, status: 'disposed', containerId: 5, registeredAt: daysAgoAt(9, 9, 0), storedAt: daysAgoAt(9, 9, 30), transportedAt: daysAgoAt(9, 15, 0), receivedAt: daysAgoAt(8, 9, 0), disposedAt: daysAgoAt(7, 14, 0), description: '外科病理性废物', registeredBy: 3 },
  { tagCode: 'MW-20260531-0001', departmentId: 4, type: 'infectious', weight: 3.3, status: 'disposed', containerId: 9, registeredAt: daysAgoAt(10, 8, 0), storedAt: daysAgoAt(10, 8, 30), transportedAt: daysAgoAt(10, 14, 0), receivedAt: daysAgoAt(9, 9, 0), disposedAt: daysAgoAt(8, 14, 0), description: '儿科感染性废物', registeredBy: 2 },
  { tagCode: 'MW-20260530-0001', departmentId: 1, type: 'sharps', weight: 0.9, status: 'disposed', containerId: 3, registeredAt: daysAgoAt(11, 9, 0), storedAt: daysAgoAt(11, 9, 30), transportedAt: daysAgoAt(11, 15, 0), receivedAt: daysAgoAt(10, 9, 0), disposedAt: daysAgoAt(9, 14, 0), description: '内科损伤性废物', registeredBy: 2 },
  { tagCode: 'MW-20260529-0001', departmentId: 5, type: 'chemical', weight: 2.8, status: 'disposed', containerId: 12, registeredAt: daysAgoAt(12, 10, 0), storedAt: daysAgoAt(12, 10, 30), transportedAt: daysAgoAt(12, 15, 30), receivedAt: daysAgoAt(11, 9, 0), disposedAt: daysAgoAt(10, 14, 0), description: '急诊化学性废物', registeredBy: 3 },
  { tagCode: 'MW-20260528-0001', departmentId: 3, type: 'infectious', weight: 5.2, status: 'exception', containerId: 7, registeredAt: daysAgoAt(13, 8, 0), storedAt: daysAgoAt(13, 8, 30), transportedAt: daysAgoAt(13, 14, 0), receivedAt: daysAgoAt(12, 9, 0), disposedAt: null, description: '妇产科感染性废物-异常', registeredBy: 3 },
  { tagCode: 'MW-20260527-0001', departmentId: 6, type: 'pharmaceutical', weight: 1.0, status: 'exception', containerId: 13, registeredAt: daysAgoAt(14, 9, 0), storedAt: daysAgoAt(14, 9, 30), transportedAt: daysAgoAt(14, 15, 0), receivedAt: daysAgoAt(13, 10, 0), disposedAt: null, description: '检验科药物性废物-异常', registeredBy: 2 },
  { tagCode: 'MW-20260525-0001', departmentId: 2, type: 'infectious', weight: 6.5, status: 'stored', containerId: 4, registeredAt: daysAgoAt(16, 8, 0), storedAt: daysAgoAt(16, 8, 30), transportedAt: null, receivedAt: null, disposedAt: null, description: '外科感染性废物-超期', registeredBy: 3 },
  { tagCode: 'MW-20260524-0001', departmentId: 1, type: 'pathological', weight: 2.3, status: 'stored', containerId: 1, registeredAt: daysAgoAt(17, 10, 0), storedAt: daysAgoAt(17, 10, 30), transportedAt: null, receivedAt: null, disposedAt: null, description: '内科病理性废物-超期', registeredBy: 2 },
  { tagCode: 'MW-20260522-0001', departmentId: 4, type: 'infectious', weight: 3.7, status: 'exception', containerId: 9, registeredAt: daysAgoAt(19, 9, 0), storedAt: daysAgoAt(19, 9, 30), transportedAt: daysAgoAt(19, 15, 0), receivedAt: daysAgoAt(18, 9, 0), disposedAt: null, description: '儿科感染性废物-异常', registeredBy: 2 },
]

export let wasteItems: WasteItem[] = wasteItemsData.map((w, i) => ({ id: i + 1, ...w }))

export let transportTasks: TransportTask[] = [
  {
    id: 1, collectorId: 4, status: 'completed',
    route: [
      { storagePointId: 1, arrived: true, arrivedAt: daysAgoAt(3, 14, 0) },
      { storagePointId: 2, arrived: true, arrivedAt: daysAgoAt(3, 14, 30) },
      { storagePointId: 3, arrived: true, arrivedAt: daysAgoAt(3, 15, 0) },
    ],
    wasteItemIds: [10, 11, 12], plannedAt: daysAgoAt(3, 13, 0), startedAt: daysAgoAt(3, 13, 30), completedAt: daysAgoAt(3, 15, 30),
    currentLocation: { lat: 31.2304, lng: 121.4737 }, currentPointIndex: 3,
  },
  {
    id: 2, collectorId: 5, status: 'completed',
    route: [
      { storagePointId: 4, arrived: true, arrivedAt: daysAgoAt(2, 14, 0) },
      { storagePointId: 5, arrived: true, arrivedAt: daysAgoAt(2, 14, 30) },
    ],
    wasteItemIds: [8, 9], plannedAt: daysAgoAt(2, 13, 0), startedAt: daysAgoAt(2, 13, 30), completedAt: daysAgoAt(2, 15, 0),
    currentLocation: { lat: 31.2295, lng: 121.4742 }, currentPointIndex: 2,
  },
  {
    id: 3, collectorId: 4, status: 'in_progress',
    route: [
      { storagePointId: 1, arrived: true, arrivedAt: daysAgoAt(1, 14, 0) },
      { storagePointId: 3, arrived: false, arrivedAt: null },
      { storagePointId: 5, arrived: false, arrivedAt: null },
    ],
    wasteItemIds: [4, 5, 6, 7], plannedAt: daysAgoAt(1, 13, 0), startedAt: daysAgoAt(1, 13, 30), completedAt: null,
    currentLocation: { lat: 31.2304, lng: 121.4737 }, currentPointIndex: 1,
  },
  {
    id: 4, collectorId: null, status: 'pending',
    route: [
      { storagePointId: 2, arrived: false, arrivedAt: null },
      { storagePointId: 4, arrived: false, arrivedAt: null },
    ],
    wasteItemIds: [], plannedAt: daysAgoAt(0, 8, 0), startedAt: null, completedAt: null,
    currentLocation: null, currentPointIndex: 0,
  },
  {
    id: 5, collectorId: 5, status: 'accepted',
    route: [
      { storagePointId: 1, arrived: false, arrivedAt: null },
      { storagePointId: 2, arrived: false, arrivedAt: null },
    ],
    wasteItemIds: [], plannedAt: daysAgoAt(0, 7, 0), startedAt: null, completedAt: null,
    currentLocation: null, currentPointIndex: 0,
  },
]

export let disposalRecords: DisposalRecord[] = [
  { id: 1, wasteItemId: 10, operatorId: 6, method: '焚烧', qualified: true, inspectedAt: daysAgoAt(2, 9, 0), disposedAt: daysAgoAt(1, 14, 0), remark: null },
  { id: 2, wasteItemId: 11, operatorId: 7, method: '化学消毒', qualified: true, inspectedAt: daysAgoAt(2, 10, 0), disposedAt: daysAgoAt(1, 15, 0), remark: null },
  { id: 3, wasteItemId: 12, operatorId: 6, method: '焚烧', qualified: true, inspectedAt: daysAgoAt(2, 11, 0), disposedAt: daysAgoAt(1, 16, 0), remark: null },
  { id: 4, wasteItemId: 13, operatorId: 7, method: '焚烧', qualified: true, inspectedAt: daysAgoAt(3, 9, 0), disposedAt: daysAgoAt(2, 14, 0), remark: null },
  { id: 5, wasteItemId: 14, operatorId: 6, method: '化学消毒', qualified: true, inspectedAt: daysAgoAt(3, 10, 0), disposedAt: daysAgoAt(2, 15, 0), remark: null },
  { id: 6, wasteItemId: 15, operatorId: 7, method: '焚烧', qualified: true, inspectedAt: daysAgoAt(3, 11, 0), disposedAt: daysAgoAt(2, 16, 0), remark: null },
  { id: 7, wasteItemId: 16, operatorId: 6, method: '焚烧', qualified: true, inspectedAt: daysAgoAt(4, 9, 0), disposedAt: daysAgoAt(3, 14, 0), remark: null },
  { id: 8, wasteItemId: 17, operatorId: 7, method: '焚烧', qualified: true, inspectedAt: daysAgoAt(4, 10, 0), disposedAt: daysAgoAt(3, 15, 0), remark: null },
  { id: 9, wasteItemId: 29, operatorId: 6, method: '焚烧', qualified: false, inspectedAt: daysAgoAt(12, 9, 0), disposedAt: null, remark: '包装破损，废物外泄' },
  { id: 10, wasteItemId: 30, operatorId: 7, method: '化学消毒', qualified: false, inspectedAt: daysAgoAt(13, 10, 0), disposedAt: null, remark: '分类不正确，混入生活垃圾' },
  { id: 11, wasteItemId: 33, operatorId: 6, method: '焚烧', qualified: false, inspectedAt: daysAgoAt(18, 9, 0), disposedAt: null, remark: '标签信息不完整' },
]

export let exceptionOrders: ExceptionOrder[] = [
  {
    id: 1, wasteItemId: 29, level: 'major', reason: '包装破损导致废物外泄，需重新包装处理', status: 'pending',
    approvals: [
      { level: 1, userId: 8, result: 'approved', comment: '确认需要重新包装', approvedAt: daysAgoAt(11, 10, 0) },
      { level: 2, userId: 1, result: null, comment: null, approvedAt: null },
    ],
    createdAt: daysAgoAt(12, 9, 30), resolvedAt: null,
  },
  {
    id: 2, wasteItemId: 30, level: 'minor', reason: '废物分类不正确，混入少量生活垃圾', status: 'approved',
    approvals: [
      { level: 1, userId: 8, result: 'approved', comment: '已确认重新分类', approvedAt: daysAgoAt(12, 14, 0) },
    ],
    createdAt: daysAgoAt(13, 10, 30), resolvedAt: daysAgoAt(12, 14, 0),
  },
  {
    id: 3, wasteItemId: 33, level: 'critical', reason: '标签信息严重不完整，无法追溯来源', status: 'pending',
    approvals: [
      { level: 1, userId: 8, result: 'approved', comment: '已确认信息不完整', approvedAt: daysAgoAt(17, 10, 0) },
      { level: 2, userId: 1, result: 'approved', comment: '需要进一步调查来源', approvedAt: daysAgoAt(16, 9, 0) },
      { level: 3, userId: null, result: null, comment: null, approvedAt: null },
    ],
    createdAt: daysAgoAt(18, 9, 30), resolvedAt: null,
  },
]

function buildInitialTraceLogs(): TraceLog[] {
  const logs: TraceLog[] = []
  let logId = 1
  for (const w of wasteItems) {
    logs.push({ id: logId++, wasteItemId: w.id, action: '登记', operatorId: w.registeredBy, timestamp: w.registeredAt, detail: `在${departments.find(d => d.id === w.departmentId)?.name ?? ''}登记废弃物`, location: null })
    if (w.storedAt) {
      const c = containers.find(c => c.id === w.containerId)
      logs.push({ id: logId++, wasteItemId: w.id, action: '入库', operatorId: w.registeredBy, timestamp: w.storedAt, detail: `存入${storagePoints.find(s => s.id === c?.storagePointId)?.name ?? ''}-${c?.type ?? ''}`, location: null })
    }
    if (w.transportedAt) {
      logs.push({ id: logId++, wasteItemId: w.id, action: '运输', operatorId: 4, timestamp: w.transportedAt, detail: '开始运输至处置中心', location: null })
    }
    if (w.receivedAt) {
      logs.push({ id: logId++, wasteItemId: w.id, action: '接收', operatorId: 6, timestamp: w.receivedAt, detail: '处置中心接收', location: null })
    }
    if (w.disposedAt) {
      logs.push({ id: logId++, wasteItemId: w.id, action: '处置', operatorId: 6, timestamp: w.disposedAt, detail: '已完成处置', location: null })
    }
    if (w.status === 'exception') {
      logs.push({ id: logId++, wasteItemId: w.id, action: '异常', operatorId: 6, timestamp: w.receivedAt ?? w.transportedAt ?? w.storedAt ?? w.registeredAt, detail: '发现异常，创建异常工单', location: null })
    }
  }
  return logs
}

export let traceLogs: TraceLog[] = buildInitialTraceLogs()

let nextWasteId = wasteItems.length + 1
let nextTaskId = transportTasks.length + 1
let nextDisposalId = disposalRecords.length + 1
let nextExceptionId = exceptionOrders.length + 1
let nextLogId = traceLogs.length + 1
let nextUserId = users.length + 1
let nextTagSeq = 4

export function generateTagCode(): string {
  const now = new Date()
  const dateStr = now.getFullYear().toString() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0')
  const seq = String(nextTagSeq++).padStart(4, '0')
  return `MW-${dateStr}-${seq}`
}

export function addWasteItem(item: Omit<WasteItem, 'id'>): WasteItem {
  const newItem = { id: nextWasteId++, ...item }
  wasteItems.push(newItem)
  return newItem
}

export function addTransportTask(task: Omit<TransportTask, 'id'>): TransportTask {
  const newTask = { id: nextTaskId++, ...task }
  transportTasks.push(newTask)
  return newTask
}

export function addDisposalRecord(record: Omit<DisposalRecord, 'id'>): DisposalRecord {
  const newRecord = { id: nextDisposalId++, ...record }
  disposalRecords.push(newRecord)
  return newRecord
}

export function addExceptionOrder(order: Omit<ExceptionOrder, 'id'>): ExceptionOrder {
  const newOrder = { id: nextExceptionId++, ...order }
  exceptionOrders.push(newOrder)
  return newOrder
}

export function addTraceLog(log: Omit<TraceLog, 'id'>): TraceLog {
  const newLog = { id: nextLogId++, ...log }
  traceLogs.push(newLog)
  return newLog
}

export function addUser(user: Omit<User, 'id'>): User {
  const newUser = { id: nextUserId++, ...user }
  users.push(newUser)
  return newUser
}
