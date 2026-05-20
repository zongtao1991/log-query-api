const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'logs.db');
const db = new sqlite3.Database(dbPath);

console.log('Testing encoding...');

// 先写入一条测试数据
const testLog = {
  level: 'info',
  service: 'encoding-test',
  message: '这是一条中文测试日志，包含关键词：数据库、连接失败',
  timestamp: '2026-05-03T03:00:00Z',
  metadata: null
};

db.run(
  `INSERT INTO logs (level, service, message, timestamp, metadata) VALUES (?, ?, ?, ?, ?)`,
  [testLog.level, testLog.service, testLog.message, testLog.timestamp, testLog.metadata],
  function(err) {
    if (err) {
      console.error('Insert error:', err);
      return;
    }
    
    const newId = this.lastID;
    console.log(`Inserted log with ID: ${newId}`);
    
    // 立即读取这条数据
    db.get('SELECT id, message FROM logs WHERE id = ?', [newId], (err, row) => {
      if (err) {
        console.error('Read error:', err);
        return;
      }
      
      console.log(`\nRead back log ID ${row.id}:`);
      console.log(`  Message: ${row.message}`);
      console.log(`  Message includes '数据库': ${row.message.includes('数据库')}`);
      
      // 测试 LIKE 查询
      const keyword = '数据库';
      const likeParam = `%${keyword}%`;
      console.log(`\nSearching for keyword: "${keyword}"`);
      
      db.get(
        'SELECT COUNT(*) as total FROM logs WHERE message LIKE ?',
        [likeParam],
        (err, result) => {
          if (err) {
            console.error('Search error:', err);
            return;
          }
          
          console.log(`Found ${result.total} records with LIKE query`);
          
          // 再查询具体数据
          db.all(
            'SELECT id, message FROM logs WHERE message LIKE ? LIMIT 5',
            [likeParam],
            (err, rows) => {
              if (err) {
                console.error('Query error:', err);
                return;
              }
              
              console.log(`\nFound ${rows.length} records:`);
              rows.forEach(row => {
                console.log(`  ID: ${row.id}, Message: ${row.message}`);
              });
              
              db.close();
            }
          );
        }
      );
    });
  }
);
