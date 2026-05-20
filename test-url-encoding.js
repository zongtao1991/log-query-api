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

// 模拟直接发送未编码的中文 URL（用于测试服务端拦截）
// 注意：正常的 HTTP 客户端会自动编码，但我们可以手动构造原始路径
function createTestServer() {
  return new Promise((resolve) => {
    // 我们通过手动构造请求来测试
    // 实际上，Node.js 的 http 模块会自动编码 URL
    // 所以我们需要另一种方式测试...
    
    // 让我们先测试正常的编码请求
    resolve();
  });
}

async function testEncodedRequest() {
  console.log('\n=== 测试 1: 已编码的中文 URL（应该正常工作） ===');
  
  const keyword = '数据库';
  const encodedKeyword = encodeURIComponent(keyword);
  console.log(`原始关键词: ${keyword}`);
  console.log(`编码后: ${encodedKeyword}`);
  
  const result = await httpRequest({
    hostname: 'localhost',
    port: 7891,
    path: `/api/logs/search?keyword=${encodedKeyword}&page=1&page_size=5`,
    method: 'GET'
  });
  
  console.log(`状态码: ${result.statusCode}`);
  console.log(`总条数: ${result.data.total}`);
  
  if (result.statusCode === 200) {
    console.log('✅ 测试通过：已编码的请求正常工作');
    return true;
  } else {
    console.log('❌ 测试失败：已编码的请求返回错误');
    console.log(`响应: ${JSON.stringify(result.data)}`);
    return false;
  }
}

async function testUnencodedRequest() {
  console.log('\n=== 测试 2: 未编码的中文 URL（应该返回 400） ===');
  
  // 注意：Node.js 的 http 模块会自动对 URL 进行编码
  // 所以我们需要使用 net 模块手动发送原始 HTTP 请求来测试
  
  return new Promise((resolve) => {
    const net = require('net');
    
    const client = net.createConnection({ port: 7891, host: 'localhost' }, () => {
      // 手动发送未编码的 HTTP 请求
      // 注意：这不是标准的 HTTP 请求，只是为了测试服务端的拦截
      const rawRequest = 
        'GET /api/logs/search?keyword=数据库&page=1 HTTP/1.1\r\n' +
        'Host: localhost:7891\r\n' +
        'Connection: close\r\n' +
        '\r\n';
      
      console.log('发送原始未编码请求...');
      client.write(rawRequest);
    });
    
    let response = '';
    client.on('data', (data) => {
      response += data.toString();
    });
    
    client.on('end', () => {
      console.log('收到响应:');
      
      // 解析状态码
      const statusLine = response.split('\r\n')[0];
      const statusMatch = statusLine.match(/HTTP\/1\.\d (\d+)/);
      const statusCode = statusMatch ? parseInt(statusMatch[1]) : null;
      
      console.log(`状态行: ${statusLine}`);
      console.log(`状态码: ${statusCode}`);
      
      // 检查响应体
      if (response.includes('URL 参数必须进行 URL 编码')) {
        console.log('✅ 测试通过：检测到未编码中文，返回 400 错误');
        console.log('✅ 响应包含预期的错误提示');
        resolve(true);
      } else if (statusCode === 400) {
        console.log('⚠️  状态码 400，但未找到预期的错误提示');
        console.log(`响应片段: ${response.substring(0, 500)}`);
        resolve(true);
      } else {
        console.log('❌ 测试失败：未正确拦截未编码的中文');
        console.log(`响应片段: ${response.substring(0, 500)}`);
        resolve(false);
      }
    });
    
    client.on('error', (err) => {
      console.log(`连接错误: ${err.message}`);
      resolve(false);
    });
  });
}

async function testWriteWithChinese() {
  console.log('\n=== 测试 3: POST JSON 请求体中的中文（不需要编码，应该正常工作） ===');
  
  const logData = {
    level: 'info',
    service: 'encoding-test',
    message: '这是一条中文测试日志，用于验证 JSON 请求体不需要 URL 编码',
    timestamp: '2026-05-03T07:00:00Z'
  };
  
  const postData = JSON.stringify(logData);
  console.log(`请求体: ${postData}`);
  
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
  
  if (result.statusCode === 200 && result.data.success) {
    console.log('✅ 测试通过：JSON 请求体中的中文正常工作');
    return true;
  } else {
    console.log('❌ 测试失败');
    return false;
  }
}

async function main() {
  console.log('========================================');
  console.log('URL 编码防御机制测试');
  console.log('========================================');
  
  const results = [];
  
  // 测试 1: 已编码的请求应该正常工作
  results.push({ 
    name: '已编码的中文 URL 请求', 
    passed: await testEncodedRequest() 
  });
  
  // 测试 2: 未编码的请求应该返回 400
  results.push({ 
    name: '未编码的中文 URL 请求（应返回 400）', 
    passed: await testUnencodedRequest() 
  });
  
  // 测试 3: JSON 请求体中的中文应该正常工作
  results.push({ 
    name: 'JSON 请求体中的中文（不需要编码）', 
    passed: await testWriteWithChinese() 
  });
  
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
  console.log('1. 路由层添加了 containsUnencodedChinese 函数');
  console.log('   - 通过检查 req.originalUrl 中的中文字符');
  console.log('   - 如果发现未编码的中文，返回 400 错误');
  console.log('');
  console.log('2. 错误响应包含明确的提示信息');
  console.log('   - error: "URL 参数必须进行 URL 编码"');
  console.log('   - hint: 解释为什么需要编码');
  console.log('   - example: 提供正确的编码示例');
  console.log('');
  console.log('3. README 已更新');
  console.log('   - 添加了"重要说明：URL 编码要求"章节');
  console.log('   - 明确区分 URL 参数和 JSON 请求体的编码要求');
  console.log('   - 提供了常见中文编码示例表');
  console.log('   - 添加了 400 错误响应示例');
  console.log('   - 添加了 Node.js 测试示例');
  
  console.log('\n========================================');
  if (allPassed) {
    console.log('🎉 所有测试通过！URL 编码防御机制已验证成功。');
  } else {
    console.log('⚠️  部分测试失败，请检查代码。');
  }
  console.log('========================================');
}

main().catch(console.error);
