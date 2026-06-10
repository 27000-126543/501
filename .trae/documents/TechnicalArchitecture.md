## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层"
        "React App" --> "路由管理"
        "React App" --> "状态管理 Zustand"
        "React App" --> "UI组件库"
    end

    subgraph "后端层"
        "Express API" --> "废弃物服务"
        "Express API" --> "转运服务"
        "Express API" --> "处置服务"
        "Express API" --> "追溯服务"
        "Express API" --> "统计服务"
        "Express API" --> "用户/权限服务"
    end

    subgraph "数据层"
        "SQLite数据库" --> "废弃物表"
        "SQLite数据库" --> "转运任务表"
        "SQLite数据库" --> "处置记录表"
        "SQLite数据库" --> "异常工单表"
        "SQLite数据库" --> "用户表"
        "SQLite数据库" --> "追溯日志表"
    end

    "React App" -->|"HTTP/REST"| "Express API"
    "Express API" -->|"SQL"| "SQLite数据库"
```

## 2. 技术说明

- **前端**：React@18 + TypeScript + Tailwind CSS@3 + Vite
- **初始化工具**：vite-init（react-express-ts 模板）
- **后端**：Express@4 + TypeScript
- **数据库**：SQLite（better-sqlite3），适合单机部署场景
- **状态管理**：Zustand
- **图表库**：Recharts（轻量级 React 图表库）
- **地图**：简易 SVG 地图组件（无需外部地图服务）
- **路由**：react-router-dom@6
- **图标**：lucide-react

## 3. 路由定义

| 路由 | 用途 | 权限 |
|------|------|------|
| `/login` | 登录页面 | 公开 |
| `/dashboard` | 首页大屏 | 所有角色 |
| `/register` | 废弃物登记 | 科室人员+ |
| `/storage` | 暂存处管理 | 科室人员+ |
| `/transport` | 转运调度 | 回收转运员+ |
| `/disposal` | 处置中心 | 处置中心操作员+ |
| `/trace` | 追溯查询 | 所有角色 |
| `/reports` | 统计报表 | 管理员 |
| `/users` | 用户管理 | 管理员 |

## 4. API 定义

### 4.1 认证相关

```typescript
POST /api/auth/login
  Request: { username: string; password: string }
  Response: { token: string; user: { id: number; username: string; role: 'department' | 'collector' | 'disposal' | 'admin'; departmentId?: number } }

GET /api/auth/me
  Response: { id: number; username: string; role: string; departmentId?: number }
```

### 4.2 废弃物管理

```typescript
POST /api/waste/register
  Request: { type: 'infectious' | 'sharp' | 'pathological' | 'chemical' | 'pharmaceutical'; weight: number; departmentId: number; containerId?: number }
  Response: { id: number; tagCode: string; createdAt: string }

GET /api/waste/list
  Query: { departmentId?, status?, type?, startDate?, endDate?, page?, pageSize? }
  Response: { items: WasteItem[]; total: number }

GET /api/waste/:id
  Response: WasteItem & { traceLogs: TraceLog[] }

PUT /api/waste/:id/status
  Request: { status: 'registered' | 'stored' | 'transit' | 'disposed'; note?: string }
  Response: WasteItem
```

### 4.3 暂存处管理

```typescript
GET /api/storage/inventory
  Query: { departmentId? }
  Response: StorageItem[]

POST /api/storage/recommend
  Request: { wasteType: string; weight: number }
  Response: { containerId: number; containerName: string; remainingCapacity: number }

GET /api/storage/alerts
  Response: AlertItem[]
```

### 4.4 转运调度

```typescript
POST /api/transport/plan
  Request: { pointIds: number[] }
  Response: { route: RoutePoint[]; estimatedTime: number; totalDistance: number }

GET /api/transport/tasks
  Query: { status?, collectorId? }
  Response: TransportTask[]

POST /api/transport/tasks/:id/accept
  Response: TransportTask

PUT /api/transport/tasks/:id/progress
  Request: { latitude: number; longitude: number; currentPointId?: number; status: 'in_progress' | 'completed' | 'timeout' }
  Response: TransportTask

GET /api/transport/tasks/:id/track
  Response: { currentLocation: { lat: number; lng: number }; progress: number; estimatedArrival: string }
```

### 4.5 处置中心

```typescript
POST /api/disposal/receive
  Request: { tagCode: string; operatorId: number; inspectionResult: 'qualified' | 'unqualified'; note?: string }
  Response: DisposalRecord

POST /api/disposal/exception
  Request: { wasteId: number; reason: string; severity: 'minor' | 'major' | 'critical' }
  Response: ExceptionOrder

GET /api/disposal/exceptions
  Query: { status?, severity? }
  Response: ExceptionOrder[]

PUT /api/disposal/exceptions/:id/approve
  Request: { level: number; comment: string; approved: boolean }
  Response: ExceptionOrder
```

### 4.6 追溯查询

```typescript
GET /api/trace/:tagCode
  Response: { waste: WasteItem; timeline: TraceEvent[] }

GET /api/trace/search
  Query: { departmentId?, type?, startDate?, endDate?, keyword? }
  Response: { items: WasteItem[]; total: number }
```

### 4.7 统计报表

```typescript
GET /api/stats/overview
  Response: { todayTotal: number; pendingTransport: number; overdueAlerts: number; exceptionOrders: number; transportCompletionRate: number; disposalQualificationRate: number }

GET /api/stats/department-trend
  Query: { startDate?, endDate?, departmentId? }
  Response: { dates: string[]; departments: { name: string; data: number[] }[] }

GET /api/stats/export
  Query: { month: string; format: 'excel' }
  Response: Binary file (xlsx)
```

### 4.8 用户管理

```typescript
GET /api/users
  Response: User[]

POST /api/users
  Request: { username: string; password: string; role: string; departmentId?: number; name: string }
  Response: User

PUT /api/users/:id
  Request: Partial<User>
  Response: User

DELETE /api/users/:id
  Response: { success: boolean }
```

## 5. 服务端架构图

```mermaid
graph LR
    "Router" --> "AuthMiddleware"
    "AuthMiddleware" --> "WasteController"
    "AuthMiddleware" --> "StorageController"
    "AuthMiddleware" --> "TransportController"
    "AuthMiddleware" --> "DisposalController"
    "AuthMiddleware" --> "TraceController"
    "AuthMiddleware" --> "StatsController"
    "AuthMiddleware" --> "UserController"
    "WasteController" --> "WasteService"
    "StorageController" --> "StorageService"
    "TransportController" --> "TransportService"
    "DisposalController" --> "DisposalService"
    "TraceController" --> "TraceService"
    "StatsController" --> "StatsService"
    "UserController" --> "UserService"
    "WasteService" --> "Database"
    "StorageService" --> "Database"
    "TransportService" --> "Database"
    "DisposalService" --> "Database"
    "TraceService" --> "Database"
    "StatsService" --> "Database"
    "UserService" --> "Database"
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    "User" {
        int id PK
        string username
        string password
        string name
        string role
        int department_id FK
        datetime created_at
    }

    "Department" {
        int id PK
        string name
        string code
        string building
        string floor
    }

    "WasteItem" {
        int id PK
        string tag_code
        string type
        float weight
        string status
        int department_id FK
        int responsible_user_id FK
        int container_id FK
        datetime registered_at
        datetime stored_at
        datetime transit_at
        datetime disposed_at
    }

    "Container" {
        int id PK
        string name
        string type
        float capacity
        float current_weight
        int storage_point_id FK
        string status
    }

    "StoragePoint" {
        int id PK
        string name
        string building
        string floor
        float latitude
        float longitude
    }

    "TransportTask" {
        int id PK
        int collector_id FK
        string status
        string route_points
        datetime assigned_at
        datetime accepted_at
        datetime started_at
        datetime completed_at
        int current_point_index
        float current_lat
        float current_lng
    }

    "TransportDetail" {
        int id PK
        int task_id FK
        int waste_id FK
        int storage_point_id FK
        datetime collected_at
    }

    "DisposalRecord" {
        int id PK
        int waste_id FK
        int operator_id FK
        string inspection_result
        string note
        datetime received_at
    }

    "ExceptionOrder" {
        int id PK
        int waste_id FK
        int creator_id FK
        string reason
        string severity
        string status
        int approval_level
        datetime created_at
        datetime resolved_at
    }

    "ApprovalRecord" {
        int id PK
        int exception_id FK
        int approver_id FK
        int level
        boolean approved
        string comment
        datetime created_at
    }

    "TraceLog" {
        int id PK
        int waste_id FK
        string action
        string detail
        int operator_id FK
        datetime created_at
    }

    "User" ||--o{ "WasteItem" : "registers"
    "Department" ||--o{ "WasteItem" : "produces"
    "Department" ||--o{ "User" : "belongs_to"
    "StoragePoint" ||--o{ "Container" : "has"
    "Container" ||--o{ "WasteItem" : "stores"
    "User" ||--o{ "TransportTask" : "executes"
    "TransportTask" ||--o{ "TransportDetail" : "contains"
    "WasteItem" ||--o{ "TransportDetail" : "collected_in"
    "WasteItem" ||--o| "DisposalRecord" : "disposed_in"
    "WasteItem" ||--o{ "ExceptionOrder" : "triggers"
    "ExceptionOrder" ||--o{ "ApprovalRecord" : "requires"
    "WasteItem" ||--o{ "TraceLog" : "logged_in"
```

### 6.2 数据定义语言

```sql
CREATE TABLE Department (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    building TEXT NOT NULL,
    floor TEXT NOT NULL
);

CREATE TABLE StoragePoint (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    building TEXT NOT NULL,
    floor TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL
);

CREATE TABLE Container (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('infectious', 'sharp', 'pathological', 'chemical', 'pharmaceutical')),
    capacity REAL NOT NULL,
    current_weight REAL NOT NULL DEFAULT 0,
    storage_point_id INTEGER NOT NULL REFERENCES StoragePoint(id),
    status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'full', 'maintenance'))
);

CREATE TABLE User (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('department', 'collector', 'disposal', 'admin')),
    department_id INTEGER REFERENCES Department(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE WasteItem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tag_code TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK(type IN ('infectious', 'sharp', 'pathological', 'chemical', 'pharmaceutical')),
    weight REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'registered' CHECK(status IN ('registered', 'stored', 'transit', 'disposed')),
    department_id INTEGER NOT NULL REFERENCES Department(id),
    responsible_user_id INTEGER NOT NULL REFERENCES User(id),
    container_id INTEGER REFERENCES Container(id),
    registered_at TEXT NOT NULL DEFAULT (datetime('now')),
    stored_at TEXT,
    transit_at TEXT,
    disposed_at TEXT
);

CREATE TABLE TransportTask (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    collector_id INTEGER REFERENCES User(id),
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'in_progress', 'completed', 'timeout')),
    route_points TEXT NOT NULL,
    assigned_at TEXT NOT NULL DEFAULT (datetime('now')),
    accepted_at TEXT,
    started_at TEXT,
    completed_at TEXT,
    current_point_index INTEGER DEFAULT 0,
    current_lat REAL,
    current_lng REAL
);

CREATE TABLE TransportDetail (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL REFERENCES TransportTask(id),
    waste_id INTEGER NOT NULL REFERENCES WasteItem(id),
    storage_point_id INTEGER NOT NULL REFERENCES StoragePoint(id),
    collected_at TEXT
);

CREATE TABLE DisposalRecord (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    waste_id INTEGER NOT NULL REFERENCES WasteItem(id),
    operator_id INTEGER NOT NULL REFERENCES User(id),
    inspection_result TEXT NOT NULL CHECK(inspection_result IN ('qualified', 'unqualified')),
    note TEXT,
    received_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE ExceptionOrder (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    waste_id INTEGER NOT NULL REFERENCES WasteItem(id),
    creator_id INTEGER NOT NULL REFERENCES User(id),
    reason TEXT NOT NULL,
    severity TEXT NOT NULL CHECK(severity IN ('minor', 'major', 'critical')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved_l1', 'approved_l2', 'resolved', 'rejected')),
    approval_level INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    resolved_at TEXT
);

CREATE TABLE ApprovalRecord (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exception_id INTEGER NOT NULL REFERENCES ExceptionOrder(id),
    approver_id INTEGER NOT NULL REFERENCES User(id),
    level INTEGER NOT NULL,
    approved INTEGER NOT NULL,
    comment TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE TraceLog (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    waste_id INTEGER NOT NULL REFERENCES WasteItem(id),
    action TEXT NOT NULL,
    detail TEXT,
    operator_id INTEGER REFERENCES User(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_waste_tag_code ON WasteItem(tag_code);
CREATE INDEX idx_waste_department ON WasteItem(department_id);
CREATE INDEX idx_waste_status ON WasteItem(status);
CREATE INDEX idx_waste_type ON WasteItem(type);
CREATE INDEX idx_waste_registered_at ON WasteItem(registered_at);
CREATE INDEX idx_transport_task_status ON TransportTask(status);
CREATE INDEX idx_transport_task_collector ON TransportTask(collector_id);
CREATE INDEX idx_exception_status ON ExceptionOrder(status);
CREATE INDEX idx_trace_waste_id ON TraceLog(waste_id);
CREATE INDEX idx_trace_created_at ON TraceLog(created_at);
```
