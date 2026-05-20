const http = require('http');

// 测试搜索 API
function testSearch(keyword) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 7891,
      path: `/api/logs/search?keyword=${encodeURIComponent(keyword)}&page=1&page_size=10`,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          resolve(result);
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', (e) => {
      reject(e);
    });

    req.end();
  });
}

// 测试写入 API
function testWriteLog(log) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(log);
    
    const options = {
      hostname: 'localhost',
      port: 7891,
      path: '/api/logs',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          resolve(result);
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', (e) => {
      reject(e);
    });

    req.write(postData);
    req.end();
  });
}

// 主测试函数
async function main() {
  console.log('=== 测试日志查询 API 服务 ===\n');
  
  // 1. 写入一条包含中文关键词的日志
  console.log('1. 写入测试日志...');
  const testLog = {
    level: 'error',
    service: 'api-test-service',
    message: 'API 测试日志：数据库连接失败，请检查网络连接',
    timestamp: '2026-05-03T04:00:00Z',
    metadata: { test: true }
  };
  
  try {
    const writeResult = await testWriteLog(testLog);
    console.log(`   写入成功，log_id: ${writeResult.log_id}\n`);
  } catch (e) {
    console.log(`   写入失败: ${e.message}\n`);
  }
  
  // 2. 测试搜索"数据库"关键词
  console.log('2. 搜索关键词"数据库"...');
  try {
    const searchResult = await testSearch('数据库');
    console.log(`   找到 ${searchResult.total} 条记录`);
    console.log(`   当前页: ${searchResult.page}, 每页条数: ${searchResult.page_size}`);
    console.log(`   数据条数: ${searchResult.data.length}`);
    
    if (searchResult.data.length > 0) {
      console.log('\n   第一条记录:');
      console.log(`     ID: ${searchResult.data[0].id}`);
      console.log(`     Level: ${searchResult.data[0].level}`);
      console.log(`     Service: ${searchResult.data[0].service}`);
      console.log(`     Message: ${searchResult.data[0].message}`);
    }
  } catch (e) {
    console.log(`   搜索失败: ${e.message}`);
  }
  
  // 3. 测试搜索"连接"关键词（模糊匹配）
  console.log('\n3. 搜索关键词"连接"（模糊匹配）...');
  try {
    const searchResult = await testSearch('连接');
    console.log(`   找到 ${searchResult.total} 条记录`);
  } catch (e) {
    console.log(`   搜索失败: ${e.message}`);
  }
  
  console.log('\n=== 测试完成 ===');
}

main().catch(console.error);
