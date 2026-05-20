const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'logs.db');
const db = new sqlite3.Database(dbPath);

console.log('Testing database search...');

// 先查询所有数据
db.all('SELECT id, level, service, message FROM logs LIMIT 5', (err, rows) => {
  if (err) {
    console.error('Error querying:', err);
    return;
  }
  console.log('\nSample data:');
  rows.forEach(row => {
    console.log(`  ID: ${row.id}, Level: ${row.level}, Service: ${row.service}`);
    console.log(`  Message: ${row.message}`);
    console.log();
  });
});

// 测试 LIKE 查询
const keyword = '数据库';
const likeParam = `%${keyword}%`;
console.log(`\nSearching for keyword: "${keyword}"`);
console.log(`LIKE parameter: "${likeParam}"`);

db.get('SELECT COUNT(*) as total FROM logs WHERE message LIKE ?', [likeParam], (err, result) => {
  if (err) {
    console.error('Error counting:', err);
    return;
  }
  console.log(`Count with LIKE: ${result.total}`);
});

// 测试不带 LIKE 的查询
db.all('SELECT id, message FROM logs WHERE id = 52', (err, rows) => {
  if (err) {
    console.error('Error:', err);
    return;
  }
  console.log('\nRecord with ID 52:');
  rows.forEach(row => {
    console.log(`  ID: ${row.id}`);
    console.log(`  Message: ${row.message}`);
    console.log(`  Message length: ${row.message.length}`);
    console.log(`  Message includes '数据库': ${row.message.includes('数据库')}`);
  });
});

db.close();
