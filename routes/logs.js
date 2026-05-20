const express = require('express');
const router = express.Router();
const { insertLog, insertLogBatch, searchLogs, getStats } = require('../database');

const MAX_BATCH_SIZE = 100;

router.post('/logs', (req, res) => {
  try {
    const { level, service, message, timestamp, metadata } = req.body;

    if (!level || !service || !message || !timestamp) {
      return res.status(400).json({
        success: false,
        error: '缺少必要字段: level, service, message, timestamp'
      });
    }

    const metadataStr = metadata ? JSON.stringify(metadata) : null;
    
    insertLog(level, service, message, timestamp, metadataStr, (err, result) => {
      if (err) {
        console.error('写入日志错误:', err);
        return res.status(500).json({
          success: false,
          error: '服务器内部错误'
        });
      }

      res.json({
        success: true,
        log_id: result.lastInsertRowid
      });
    });
  } catch (error) {
    console.error('写入日志错误:', error);
    res.status(500).json({
      success: false,
      error: '服务器内部错误'
    });
  }
});

// 检测 URL 中是否包含未编码的中文字符
// 注意：Express 的 req.query 已自动解码，需要通过 req.originalUrl 检测原始 URL
const containsUnencodedChinese = (url) => {
  if (!url) return false;
  // 匹配中文字符范围：\u4e00-\u9fff
  // 如果原始 URL 中直接包含中文字符，说明未进行 URL 编码
  const chineseRegex = /[\u4e00-\u9fff]/;
  return chineseRegex.test(url);
};

// URL 编码提示信息
const URL_ENCODING_HINT = {
  success: false,
  error: 'URL 参数必须进行 URL 编码',
  hint: '中文关键词需要进行 URL 编码后才能传递',
  example: {
    original: '数据库',
    encoded: '%E6%95%B0%E6%8D%AE%E5%BA%93',
    correctUrl: '/api/logs/search?keyword=%E6%95%B0%E6%8D%AE%E5%BA%93'
  }
};

router.get('/logs/search', (req, res) => {
  try {
    // 防御拦截：检测原始 URL 中是否包含未编码的中文字符
    if (containsUnencodedChinese(req.originalUrl)) {
      console.warn(`检测到未编码的中文参数: ${req.originalUrl}`);
      return res.status(400).json(URL_ENCODING_HINT).end();
    }

    const { keyword, level, service, page = 1, page_size = 20 } = req.query;

    // 额外检查：如果解码后的参数包含中文，但原始 URL 不包含（已编码），这是正常的
    // 只有当原始 URL 直接包含中文字符时才拦截

    const pageNum = parseInt(page, 10) || 1;
    const pageSizeNum = parseInt(page_size, 10) || 20;

    searchLogs({
      keyword,
      level,
      service,
      page: pageNum,
      pageSize: pageSizeNum
    }, (err, result) => {
      if (err) {
        console.error('搜索日志错误:', err);
        return res.status(500).json({
          error: '服务器内部错误'
        });
      }

      res.json(result);
    });
  } catch (error) {
    console.error('搜索日志错误:', error);
    res.status(500).json({
      error: '服务器内部错误'
    });
  }
});

router.get('/logs/stats', (req, res) => {
  try {
    const { start_date: startDate, end_date: endDate } = req.query;

    getStats(startDate, endDate, (err, stats) => {
      if (err) {
        console.error('获取统计数据错误:', err);
        return res.status(500).json({
          error: '服务器内部错误'
        });
      }

      res.json(stats);
    });
  } catch (error) {
    console.error('获取统计数据错误:', error);
    res.status(500).json({
      error: '服务器内部错误'
    });
  }
});

router.post('/logs/batch', (req, res) => {
  try {
    const { logs } = req.body;

    if (!logs || !Array.isArray(logs)) {
      return res.status(400).json({
        success: false,
        error: '请求体必须包含 logs 数组'
      });
    }

    if (logs.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'logs 数组不能为空'
      });
    }

    if (logs.length > MAX_BATCH_SIZE) {
      return res.status(400).json({
        success: false,
        error: `单次最多支持 ${MAX_BATCH_SIZE} 条日志`
      });
    }

    for (const log of logs) {
      if (!log.level || !log.service || !log.message || !log.timestamp) {
        return res.status(400).json({
          success: false,
          error: '每条日志必须包含: level, service, message, timestamp'
        });
      }
    }

    insertLogBatch(logs, (err, inserted) => {
      if (err) {
        console.error('批量导入日志错误:', err);
        return res.status(500).json({
          success: false,
          error: '服务器内部错误'
        });
      }

      res.json({
        success: true,
        inserted
      });
    });
  } catch (error) {
    console.error('批量导入日志错误:', error);
    res.status(500).json({
      success: false,
      error: '服务器内部错误'
    });
  }
});

module.exports = router;
