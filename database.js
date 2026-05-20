const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'logs.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL,
      service TEXT NOT NULL,
      message TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      metadata TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_logs_service ON logs(service)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_logs_level ON logs(level)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs(timestamp)`);
});

const insertLog = (level, service, message, timestamp, metadata, callback) => {
  const stmt = db.prepare(`
    INSERT INTO logs (level, service, message, timestamp, metadata)
    VALUES (?, ?, ?, ?, ?)
  `);
  
  stmt.run(level, service, message, timestamp, metadata, function(err) {
    if (err) {
      return callback(err);
    }
    callback(null, { lastInsertRowid: this.lastID });
  });
  
  stmt.finalize();
};

const insertLogBatch = (logs, callback) => {
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    const stmt = db.prepare(`
      INSERT INTO logs (level, service, message, timestamp, metadata)
      VALUES (?, ?, ?, ?, ?)
    `);
    
    let completed = 0;
    let hasError = false;
    let isFinalized = false;
    
    const finalizeAndCommit = () => {
      if (isFinalized) return;
      isFinalized = true;
      
      stmt.finalize((finalizeErr) => {
        if (finalizeErr && !hasError) {
          hasError = true;
          db.run('ROLLBACK');
          return callback(finalizeErr);
        }
        
        if (!hasError) {
          db.run('COMMIT', (commitErr) => {
            if (commitErr) {
              return callback(commitErr);
            }
            callback(null, logs.length);
          });
        }
      });
    };
    
    if (logs.length === 0) {
      finalizeAndCommit();
      return;
    }
    
    for (const log of logs) {
      const metadataStr = log.metadata ? JSON.stringify(log.metadata) : null;
      
      stmt.run(log.level, log.service, log.message, log.timestamp, metadataStr, (err) => {
        if (hasError || isFinalized) return;
        
        if (err) {
          hasError = true;
          stmt.finalize(() => {
            db.run('ROLLBACK');
            callback(err);
          });
          return;
        }
        
        completed++;
        if (completed === logs.length) {
          finalizeAndCommit();
        }
      });
    }
  });
};

const searchLogs = (options, callback) => {
  const { keyword, level, service, page = 1, pageSize = 20 } = options;
  const offset = (page - 1) * pageSize;
  
  let countQuery = `SELECT COUNT(*) as total FROM logs WHERE 1=1`;
  let dataQuery = `SELECT * FROM logs WHERE 1=1`;
  let countParams = [];
  let dataParams = [];

  // 使用 LIKE 进行模糊搜索（性能妥协方案）
  // 注意：SQLite FTS5 的 unicode61 分词器对中文支持有限
  // unicode61 主要基于空格和标点符号分词，无法正确分词中文
  // 因此使用 LIKE '%keyword%' 进行模糊匹配，虽然无法利用全文索引
  // 但可以确保中文关键词搜索的正确性
  // 性能优化建议：对于大规模数据，建议引入专门的中文搜索引擎（如 Elasticsearch）
  if (keyword) {
    const likeParam = `%${keyword}%`;
    countQuery += ` AND message LIKE ?`;
    dataQuery += ` AND message LIKE ?`;
    countParams.push(likeParam);
    dataParams.push(likeParam);
  }

  if (level) {
    countQuery += ` AND level = ?`;
    dataQuery += ` AND level = ?`;
    countParams.push(level);
    dataParams.push(level);
  }

  if (service) {
    countQuery += ` AND service = ?`;
    dataQuery += ` AND service = ?`;
    countParams.push(service);
    dataParams.push(service);
  }

  dataQuery += ` ORDER BY timestamp DESC LIMIT ? OFFSET ?`;
  dataParams.push(pageSize, offset);

  db.get(countQuery, countParams, (err, countResult) => {
    if (err) {
      return callback(err);
    }

    db.all(dataQuery, dataParams, (err, logs) => {
      if (err) {
        return callback(err);
      }

      const processedLogs = logs.map(log => ({
        ...log,
        metadata: log.metadata ? JSON.parse(log.metadata) : null
      }));

      callback(null, {
        total: countResult.total,
        page,
        page_size: pageSize,
        data: processedLogs
      });
    });
  });
};

const getStats = (startDate, endDate, callback) => {
  let whereClause = 'WHERE 1=1';
  let params = [];

  if (startDate) {
    whereClause += ' AND timestamp >= ?';
    params.push(startDate);
  }

  if (endDate) {
    whereClause += ' AND timestamp <= ?';
    params.push(endDate);
  }

  const totalQuery = `SELECT COUNT(*) as total FROM logs ${whereClause}`;
  const byLevelQuery = `SELECT level, COUNT(*) as count FROM logs ${whereClause} GROUP BY level`;
  const byServiceQuery = `SELECT service, COUNT(*) as count FROM logs ${whereClause} GROUP BY service`;

  db.get(totalQuery, params, (err, totalResult) => {
    if (err) {
      return callback(err);
    }

    db.all(byLevelQuery, params, (err, byLevelResults) => {
      if (err) {
        return callback(err);
      }

      db.all(byServiceQuery, params, (err, byServiceResults) => {
        if (err) {
          return callback(err);
        }

        const byLevel = {};
        byLevelResults.forEach(item => {
          byLevel[item.level] = item.count;
        });

        const byService = {};
        byServiceResults.forEach(item => {
          byService[item.service] = item.count;
        });

        callback(null, {
          total_logs: totalResult.total,
          by_level: byLevel,
          by_service: byService
        });
      });
    });
  });
};

module.exports = {
  db,
  insertLog,
  insertLogBatch,
  searchLogs,
  getStats
};
