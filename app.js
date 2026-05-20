const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const logsRoutes = require('./routes/logs');

const app = express();
const PORT = process.env.PORT || 7891;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

app.use('/api', logsRoutes);

app.use((err, req, res, next) => {
  console.error('未捕获的错误:', err);
  res.status(500).json({
    success: false,
    error: '服务器内部错误'
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: '接口不存在'
  });
});

app.listen(PORT, () => {
  console.log(`日志查询 API 服务已启动，端口: ${PORT}`);
  console.log(`健康检查: http://localhost:${PORT}/health`);
  console.log(`API 文档:`);
  console.log(`  - POST /api/logs - 写入单条日志`);
  console.log(`  - GET /api/logs/search - 搜索日志`);
  console.log(`  - GET /api/logs/stats - 获取统计数据`);
  console.log(`  - POST /api/logs/batch - 批量导入日志`);
});

module.exports = app;
