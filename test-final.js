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
  console.log('\n=== 测试写入单条日志（包含中文） ===');
  const logData = {
    level: 'info',
    service: 'final-test-service',
    message: '最终测试：中文关键词搜索验证，包含数据、连接、失败等词汇',
    timestamp: '2026-05-03T06:00:00Z'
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

async function testSearchWithLIKE() {
  console.log('\n=== 测试 LIKE 模糊搜索（中文关键词） ===');
  
  const testCases = [
    { 
      keyword: '数据', 
      desc: '搜索"数据"（应匹配包含"数据"的所有日志）',
      expectedMin: 1
    },
    { 
      keyword: '连接', 
      desc: '搜索"连接"（应匹配包含"连接"的所有日志）',
      expectedMin: 1
    },
    { 
      keyword: '测试', 
      desc: '搜索"测试"（应匹配包含"测试"的所有日志）',
      expectedMin: 1
    }
  ];
  
  let allPassed = true;
  
  for (const testCase of testCases) {
    console.log(`\n${testCase.desc}:`);
    const encodedKeyword = encodeURIComponent(testCase.keyword);
    console.log(`  原始关键词: ${testCase.keyword}`);
    console.log(`  URL 编码后: ${encodedKeyword}`);
    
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
      console.log(`  ❌ 测试失败（状态码错误）`);
    } else if (result.data.total < testCase.expectedMin) {
      allPassed = false;
      console.log(`  ⚠️  测试结果: 找到 ${result.data.total} 条（预期至少 ${testCase.expectedMin} 条）`);
    } else {
      console.log(`  ✅ 测试通过`);
      if (result.data.data.length > 0) {
        console.log(`  第一条匹配: ${result.data.data[0].message}`);
      }
    }
  }
  
  return allPassed;
}

async function testBatchInsert() {
  console.log('\n=== 测试批量导入（事务修复验证） ===');
  const logs = [];
  for (let i = 1; i <= 5; i++) {
    logs.push({
      level: 'info',
      service: 'batch-final-test',
      message: `批量最终测试 ${i}：中文关键词验证 ${i}`,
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
  
  const passed = result.statusCode === 200 && result.data.success && result.data.inserted === 5;
  if (passed) {
    console.log(`✅ 批量导入测试通过`);
  } else {
    console.log(`❌ 批量导入测试失败`);
  }
  
  return passed;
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
  results.push({ name: '单条写入（含中文）', passed: await testWriteLog() });
  results.push({ name: 'LIKE 模糊搜索（中文）', passed: await testSearchWithLIKE() });
  results.push({ name: '批量导入（事务修复）', passed: await testBatchInsert() });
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
  console.log('修复说明:');
  console.log('========================================');
  console.log('1. FTS5 中文搜索: 已改用 LIKE %keyword% 模糊匹配');
  console.log('   - 原因: SQLite FTS5 unicode61 分词器对中文支持有限');
  console.log('   - 限制: 无法利用全文索引，10万条内可接受');
  console.log('');
  console.log('2. FTS 建表注释: 已补充 unicode61 分词器限制说明');
  console.log('   - unicode61 基于空格和标点分词，无法正确分词中文');
  console.log('   - 例如: "数据库连接失败" 无法通过"数据"或"连接"匹配');
  console.log('');
  console.log('3. URL 编码: 已移除手动 decode，依赖 Express 自动解码');
  console.log('   - README 中已明确要求客户端必须进行 URL 编码');
  console.log('   - 示例: "数据库" -> %E6%95%B0%E6%8D%AE%E5%BA%93');
  
  console.log('\n========================================');
  if (allPassed) {
    console.log('🎉 所有测试通过！所有修复已验证成功。');
  } else {
    console.log('⚠️  部分测试失败，请检查代码。');
  }
  console.log('========================================');
}

main().catch(console.error);
