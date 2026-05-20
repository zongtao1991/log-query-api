# 日志查询 API 服务 PRD

## 项目概述

构建一个轻量级的日志查询 API 服务，用于存储和检索应用日志。服务需要支持高频写入、快速全文搜索、以及多维度统计分析。

## 技术要求

- **后端框架**：Node.js + Express
- **数据库**：SQLite（轻量级部署，无需额外数据库服务）
- **端口**：7891
- **部署路径**：`E:\ai-task\log-query-api\`

## 核心功能

### 1. 日志写入接口

**POST /api/logs**

请求体：
```json
{
  "level": "error",
  "service": "user-service",
  "message": "数据库连接失败",
  "timestamp": "2026-05-03T01:30:00Z",
  "metadata": {
    "user_id": 12345,
    "request_id": "req-abc-123"
  }
}
```

响应：
```json
{
  "success": true,
  "log_id": 1
}
```

**需求细节**：
- 支持批量写入（单次最多 100 条日志）
- 需要对 service、level、timestamp 建立索引以加速查询
- metadata 字段存储为 JSON 字符串

### 2. 日志搜索接口

**GET /api/logs/search**

查询参数：
- `keyword`：关键词（支持中文搜索，如"数据库"、"连接失败"、"批量导入"）
- `level`：日志级别过滤（可选）
- `service`：服务名过滤（可选）
- `page`：页码（默认 1）
- `page_size`：每页条数（默认 20）

响应：
```json
{
  "total": 150,
  "page": 1,
  "page_size": 20,
  "data": [
    {
      "id": 1,
      "level": "error",
      "service": "user-service",
      "message": "数据库连接失败",
      "timestamp": "2026-05-03T01:30:00Z",
      "metadata": {...}
    }
  ]
}
```

**需求细节**：
- 关键词搜索需要支持模糊匹配（如搜索"数据"能匹配到"数据库连接失败"）
- 搜索结果按时间倒序排列
- 需要返回总条数用于前端分页

### 3. 日志统计接口

**GET /api/logs/stats**

查询参数：
- `start_date`：开始日期（可选）
- `end_date`：结束日期（可选）

响应：
```json
{
  "total_logs": 1500,
  "by_level": {
    "error": 120,
    "warn": 300,
    "info": 1080
  },
  "by_service": {
    "user-service": 500,
    "order-service": 600,
    "payment-service": 400
  }
}
```

### 4. 批量导入接口

**POST /api/logs/batch**

请求体：
```json
{
  "logs": [
    {"level": "info", "service": "test-service", "message": "批量测试1", "timestamp": "2026-05-03T01:00:00Z"},
    {"level": "warn", "service": "test-service", "message": "批量测试2", "timestamp": "2026-05-03T01:01:00Z"}
    // ... 最多 100 条
  ]
}
```

响应：
```json
{
  "success": true,
  "inserted": 100
}
```

**需求细节**：
- 需要使用事务确保批量插入的原子性（要么全部成功，要么全部失败）
- 单次最多支持 100 条日志

## 数据库设计要求

### logs 表结构

```sql
CREATE TABLE logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  level TEXT NOT NULL,
  service TEXT NOT NULL,
  message TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  metadata TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### 索引要求

- 在 `service` 字段上建立索引
- 在 `level` 字段上建立索引
- 在 `timestamp` 字段上建立索引
- 为了支持快速全文搜索，需要在 `message` 字段上建立全文索引

## 性能要求

- 单次日志写入响应时间 < 50ms
- 关键词搜索响应时间 < 200ms（1万条数据内）
- 批量导入 100 条日志响应时间 < 500ms
- 支持至少 10 万条日志的存储和查询

## 交付物

1. 完整的 Node.js 项目代码
2. package.json（包含所有依赖）
3. README.md（包含启动方式、API 文档、测试方法）
4. 数据库初始化脚本（自动创建表和索引）

## 验收标准

1. 服务能正常启动在 7891 端口
2. 所有 4 个接口都能正常响应
3. 中文关键词搜索功能正常（能搜到包含关键词的日志）
4. 批量导入 50 条日志能成功
5. 分页功能正常（能正确返回总数和分页数据）
