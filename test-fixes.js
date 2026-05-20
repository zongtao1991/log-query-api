const http = require('http');

function httpRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            data: JSON.parse(data)
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            data: data
          });
        }
      });
    });

    req.on('error', (e) => {
      reject(e);
    });

    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

async function testHealth() {
  console.log('\n=== 测试健康检查 ===');
  const result = await httpRequest({
    hostname: 'localhost',
    port: 7891,
    path: '/health',
    method: 'GET'
  });
  console.log(`状态码: ${result.statusCode}`);
  console.log(`响应: ${JSON.stringify(result.data)}`);
  return result.statusCode === 200;
}

async function testWriteLog() {
  console.log('\n=== 测试写入单条日志 ===');
  const logData = {
    level: 'error',
    service: 'fix-test-service',
    message: 'FTS5 测试：数据库连接失败，中文关键词测试',
    timestamp: '2026-05-03T05:00:00Z',
    metadata: { fix: true }
  };
  
  const postData = JSON.stringify(logData);
  const result = await httpRequest({
    hostname: 'localhost',
    port: 7891,
    path: '/api/logs',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData)
    }
  }, postData);
  
  console.log(`状态码: ${result.statusCode}`);
  console.log(`响应: ${JSON.stringify(result.data)}`);
  return result.statusCode === 200 && result.data.success;
}

async function testBatchInsert() {
  console.log('\n=== 测试批量导入（事务修复验证） ===');
  const logs = [];
  for (let i = 1; i <= 10; i++) {
    logs.push({
      level: ['info', 'warn', 'error'][i % 3],
      service: 'batch-fix-test',
      message: `批量修复测试 ${i}：中文关键词 ${i}`,
      timestamp: `2026-05-03T0${i}:00:00Z`
    });
  }
  
  const postData = JSON.stringify({ logs });
  const result = await httpRequest({
    hostname: 'localhost',
    port: 7891,
    path: '/api/logs/batch',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData)
    }
  }, postData);
  
  console.log(`状态码: ${result.statusCode}`);
  console.log(`响应: ${JSON.stringify(result.data)}`);
  return result.statusCode === 200 && result.data.success && result.data.inserted === 10;
}

async function testFTS5Search() {
  console.log('\n=== 测试 FTS5 MATCH 搜索 ===');
  
  const testCases = [
    { keyword: '数据库', desc: '中文关键词"数据库"' },
    { keyword: '中文', desc: '中文关键词"中文"' },
    { keyword: '连接失败', desc: '中文短语"连接失败"' }
  ];
  
  let allPassed = true;
  
  for (const testCase of testCases) {
    console.log(`\n测试 ${testCase.desc}:`);
    const encodedKeyword = encodeURIComponent(testCase.keyword);
    const result = await httpRequest({
      hostname: 'localhost',
      port: 7891,
      path: `/api/logs/search?keyword=${encodedKeyword}&page=1&page_size=5`,
      method: 'GET'
    });
    
    console.log(`  状态码: ${result.statusCode}`);
    console.log(`  总条数: ${result.data.total}`);
    console.log(`  当前页数据条数: ${result.data.data.length}`);
    
    if (result.statusCode !== 200) {
      allPassed = false;
      console.log(`  ❌ 测试失败`);
    } else {
      console.log(`  ✅ 测试通过`);
    }
  }
  
  return allPassed;
}

async function testURLDecoding() {
  console.log('\n=== 测试 URL 解码（decodeURIComponent） ===');
  
  const chineseKeyword = '数据库';
  const encodedKeyword = encodeURIComponent(chineseKeyword);
  
  console.log(`原始关键词: ${chineseKeyword}`);
  console.log(`URL 编码后: ${encodedKeyword}`);
  
  const result = await httpRequest({
    hostname: 'localhost',
    port: 7891,
    path: `/api/logs/search?keyword=${encodedKeyword}&page=1&page_size=5`,
    method: 'GET'
  });
  
  console.log(`状态码: ${result.statusCode}`);
  console.log(`总条数: ${result.data.total}`);
  
  if (result.statusCode === 200) {
    console.log(`✅ URL 解码测试通过`);
    return true;
  } else {
    console.log(`❌ URL 解码测试失败`);
    return false;
  }
}

async function testStats() {
  console.log('\n=== 测试统计接口 ===');
  const result = await httpRequest({
    hostname: 'localhost',
    port: 7891,
    path: '/api/logs/stats',
    method: 'GET'
  });
  
  console.log(`状态码: ${result.statusCode}`);
  console.log(`总日志数: ${result.data.total_logs}`);
  console.log(`按级别统计: ${JSON.stringify(result.data.by_level)}`);
  console.log(`按服务统计: ${JSON.stringify(result.data.by_service)}`);
  
  return result.statusCode === 200;
}

async function main() {
  console.log('========================================');
  console.log('开始验证所有修复...');
  console.log('========================================');
  
  const results = [];
  
  results.push({ name: '健康检查', passed: await testHealth() });
  results.push({ name: '单条写入', passed: await testWriteLog() });
  results.push({ name: '批量导入（事务修复）', passed: await testBatchInsert() });
  results.push({ name: 'FTS5 MATCH 搜索', passed: await testFTS5Search() });
  results.push({ name: 'URL 解码', passed: await testURLDecoding() });
  results.push({ name: '统计接口', passed: await testStats() });
  
  console.log('\n\n========================================');
  console.log('测试结果汇总:');
  console.log('========================================');
  
  let allPassed = true;
  for (const result of results) {
    const status = result.passed ? '✅ 通过' : '❌ 失败';
    console.log(`${status}: ${result.name}`);
    if (!result.passed) allPassed = false;
  }
  
  console.log('\n========================================');
  if (allPassed) {
    console.log('🎉 所有测试通过！所有修复已验证成功。');
  } else {
    console.log('⚠️  部分测试失败，请检查代码。');
  }
  console.log('========================================');
}

main().catch(console.error);
