import https from 'https';
import http from 'http';
import fs from 'fs/promises';
import zlib from 'zlib';
import { promisify } from 'util';
import { SocksProxyAgent } from 'socks-proxy-agent';
import cron from 'node-cron';
import dotenv from 'dotenv';

const gunzip = promisify(zlib.gunzip);
const inflate = promisify(zlib.inflate);
const brotliDecompress = promisify(zlib.brotliDecompress);

dotenv.config();

const API_URL = 'https://api-manager.upbit.com/api/v1/announcements?os=web&page=1&per_page=20&category=all';
const JSONL_FILE = 'upbit_data.jsonl';
const PROXY_TEST_TIMEOUT = 10000;
const REQUEST_TIMEOUT = 15000;
const TOP_PROXY_COUNT = 300;

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1.1 Safari/605.1.15',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0'
];

const ACCEPT_LANGUAGES = [
  'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
  'ko-KR,ko;q=0.9,en;q=0.8',
  'ko,en-US;q=0.9,en;q=0.8',
  'ko-KR,ko;q=0.8,en-US;q=0.5,en;q=0.3'
];

let proxies = [];
let rankedProxies = [];
let currentProxyIndex = 0;

function getKSTTime() {
  const now = new Date();
  const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
  const kst = new Date(utc + (9 * 3600000));
  return kst;
}

function formatKSTTime(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}.${ms} KST`;
}

function getRandomUserAgent() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

function getRandomAcceptLanguage() {
  return ACCEPT_LANGUAGES[Math.floor(Math.random() * ACCEPT_LANGUAGES.length)];
}

function getHumanLikeHeaders() {
  const userAgent = getRandomUserAgent();
  const isChrome = userAgent.includes('Chrome') && !userAgent.includes('Edg');
  const isFirefox = userAgent.includes('Firefox');
  const isEdge = userAgent.includes('Edg');
  
  const headers = {
    'User-Agent': userAgent,
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': getRandomAcceptLanguage(),
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
    'DNT': '1',
    'Upgrade-Insecure-Requests': '1'
  };

  if (isChrome || isEdge) {
    headers['sec-ch-ua'] = '"Chromium";v="131", "Not_A Brand";v="24"';
    headers['sec-ch-ua-mobile'] = '?0';
    headers['sec-ch-ua-platform'] = '"Windows"';
    headers['Sec-Fetch-Dest'] = 'empty';
    headers['Sec-Fetch-Mode'] = 'cors';
    headers['Sec-Fetch-Site'] = 'same-site';
  }

  const referers = [
    'https://upbit.com/',
    'https://upbit.com/home',
    'https://upbit.com/exchange?code=CRIX.UPBIT.KRW-BTC'
  ];
  headers['Referer'] = referers[Math.floor(Math.random() * referers.length)];

  return headers;
}

async function decompressResponse(buffer, encoding) {
  try {
    if (encoding === 'gzip') {
      return await gunzip(buffer);
    } else if (encoding === 'deflate') {
      return await inflate(buffer);
    } else if (encoding === 'br') {
      return await brotliDecompress(buffer);
    }
    return buffer;
  } catch (error) {
    return buffer;
  }
}

function loadProxies() {
  const proxyList = [];
  let i = 1;
  
  while (true) {
    const proxyEnvKey = `PROXY_${i}`;
    const proxyValue = process.env[proxyEnvKey];
    
    if (!proxyValue) {
      break;
    }
    
    proxyList.push({
      index: i,
      url: proxyValue,
      name: `Proxy #${i}`
    });
    
    i++;
  }
  
  console.log(`✅ Loaded ${proxyList.length} proxies from .env file`);
  return proxyList;
}

async function testProxy(proxy, testNumber) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const agent = new SocksProxyAgent(proxy.url);
    
    const options = {
      agent,
      timeout: PROXY_TEST_TIMEOUT,
      headers: getHumanLikeHeaders()
    };

    const req = https.get(API_URL, options, (res) => {
      const chunks = [];
      
      res.on('data', (chunk) => {
        chunks.push(chunk);
      });
      
      res.on('end', async () => {
        const latency = Date.now() - startTime;
        
        try {
          const buffer = Buffer.concat(chunks);
          const encoding = res.headers['content-encoding'];
          const decompressed = await decompressResponse(buffer, encoding);
          const jsonData = JSON.parse(decompressed.toString('utf8'));
          const success = jsonData.success === true || jsonData.data;
          
          resolve({
            ...proxy,
            latency,
            success,
            statusCode: res.statusCode,
            testNumber
          });
        } catch (error) {
          resolve({
            ...proxy,
            latency: PROXY_TEST_TIMEOUT,
            success: false,
            statusCode: res.statusCode,
            testNumber
          });
        }
      });
    });

    req.on('error', () => {
      resolve({
        ...proxy,
        latency: PROXY_TEST_TIMEOUT,
        success: false,
        statusCode: 0,
        testNumber
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({
        ...proxy,
        latency: PROXY_TEST_TIMEOUT,
        success: false,
        statusCode: 0,
        testNumber
      });
    });

    req.setTimeout(PROXY_TEST_TIMEOUT);
  });
}

async function testProxiesInBatches(proxiesToTest, batchSize = 50) {
  console.log(`🔄 Testing ${proxiesToTest.length} proxies in batches of ${batchSize}...`);
  
  const results = [];
  
  for (let i = 0; i < proxiesToTest.length; i += batchSize) {
    const batch = proxiesToTest.slice(i, i + batchSize);
    const batchNumber = Math.floor(i / batchSize) + 1;
    const totalBatches = Math.ceil(proxiesToTest.length / batchSize);
    
    console.log(`📦 Testing batch ${batchNumber}/${totalBatches} (${batch.length} proxies)...`);
    
    const batchResults = await Promise.all(
      batch.map((proxy, idx) => testProxy(proxy, i + idx + 1))
    );
    
    results.push(...batchResults);
    
    const successCount = batchResults.filter(r => r.success).length;
    console.log(`   ✓ Batch ${batchNumber} complete: ${successCount}/${batch.length} successful`);
  }
  
  return results;
}

async function rankProxies() {
  console.log('\n🚀 Starting proxy performance testing...\n');
  
  const testResults = await testProxiesInBatches(proxies);
  
  const successfulProxies = testResults.filter(p => p.success);
  console.log(`\n✅ ${successfulProxies.length} proxies responded successfully`);
  
  successfulProxies.sort((a, b) => a.latency - b.latency);
  
  rankedProxies = successfulProxies.slice(0, TOP_PROXY_COUNT);
  
  console.log(`\n🏆 Top ${rankedProxies.length} proxies selected:`);
  console.log(`   Fastest: ${rankedProxies[0].name} - ${rankedProxies[0].latency}ms`);
  if (rankedProxies.length >= 10) {
    console.log(`   10th: ${rankedProxies[9].name} - ${rankedProxies[9].latency}ms`);
  }
  if (rankedProxies.length >= 50) {
    console.log(`   50th: ${rankedProxies[49].name} - ${rankedProxies[49].latency}ms`);
  }
  if (rankedProxies.length >= 100) {
    console.log(`   100th: ${rankedProxies[99].name} - ${rankedProxies[99].latency}ms`);
  }
  if (rankedProxies.length > 1) {
    console.log(`   Slowest: ${rankedProxies[rankedProxies.length - 1].name} - ${rankedProxies[rankedProxies.length - 1].latency}ms`);
  }
  
  return rankedProxies;
}

async function fetchWithProxy(proxy) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const agent = new SocksProxyAgent(proxy.url);
    
    const options = {
      agent,
      timeout: REQUEST_TIMEOUT,
      headers: getHumanLikeHeaders()
    };

    const req = https.get(API_URL, options, (res) => {
      const chunks = [];
      
      res.on('data', (chunk) => {
        chunks.push(chunk);
      });
      
      res.on('end', async () => {
        const responseTime = Date.now() - startTime;
        
        try {
          const buffer = Buffer.concat(chunks);
          const encoding = res.headers['content-encoding'];
          const decompressed = await decompressResponse(buffer, encoding);
          const jsonData = JSON.parse(decompressed.toString('utf8'));
          resolve({
            proxy,
            responseTime,
            statusCode: res.statusCode,
            data: jsonData,
            etag: res.headers.etag || null,
            success: true
          });
        } catch (error) {
          reject({
            proxy,
            responseTime,
            error: 'JSON parse error',
            success: false
          });
        }
      });
    });

    req.on('error', (error) => {
      reject({
        proxy,
        responseTime: Date.now() - startTime,
        error: error.message,
        success: false
      });
    });

    req.on('timeout', () => {
      req.destroy();
      reject({
        proxy,
        responseTime: REQUEST_TIMEOUT,
        error: 'Timeout',
        success: false
      });
    });

    req.setTimeout(REQUEST_TIMEOUT);
  });
}

async function queryAPI() {
  if (rankedProxies.length === 0) {
    console.error('❌ No proxies available for querying!');
    return;
  }

  const proxy = rankedProxies[currentProxyIndex % rankedProxies.length];
  currentProxyIndex++;

  const kstTime = getKSTTime();
  const testedAt = formatKSTTime(kstTime);
  const serverTime = new Date().toISOString();

  console.log(`\n⏰ [${testedAt}] Querying API with ${proxy.name}...`);

  try {
    const result = await fetchWithProxy(proxy);
    
    const logEntry = {
      proxy_index: proxy.index,
      proxy_name: proxy.name,
      tested_at: testedAt,
      server_time: serverTime,
      response_time_ms: result.responseTime,
      status_code: result.statusCode,
      success: result.success,
      total_count: result.data.data?.total_count || 0,
      top_notice_id: result.data.data?.list?.[0]?.id || null,
      top_notice_title: result.data.data?.list?.[0]?.title || null,
      notice_count: result.data.data?.list?.length || 0,
      etag: result.etag,
      api_success: result.data.success || false
    };

    await fs.appendFile(JSONL_FILE, JSON.stringify(logEntry) + '\n');
    
    console.log(`✅ Response received in ${result.responseTime}ms`);
    console.log(`   Status: ${result.statusCode} | Notices: ${logEntry.notice_count} | Top: "${logEntry.top_notice_title?.substring(0, 50)}..."`);
    
  } catch (error) {
    const logEntry = {
      proxy_index: proxy.index,
      proxy_name: proxy.name,
      tested_at: testedAt,
      server_time: serverTime,
      response_time_ms: error.responseTime || 0,
      status_code: 0,
      success: false,
      error: error.error || 'Unknown error',
      api_success: false
    };

    await fs.appendFile(JSONL_FILE, JSON.stringify(logEntry) + '\n');
    
    console.log(`❌ Request failed: ${error.error} (${error.responseTime}ms)`);
  }
}

async function waitForNextScheduledTime() {
  const now = getKSTTime();
  
  const nextScheduled = new Date(now);
  nextScheduled.setSeconds(0);
  nextScheduled.setMilliseconds(0);
  
  const currentMinute = now.getMinutes();
  const nextTriggerMinute = Math.ceil(currentMinute / 4) * 4;
  
  if (nextTriggerMinute >= 60) {
    nextScheduled.setHours(nextScheduled.getHours() + 1);
    nextScheduled.setMinutes(0);
  } else {
    nextScheduled.setMinutes(nextTriggerMinute);
  }
  
  if (nextScheduled <= now) {
    nextScheduled.setMinutes(nextScheduled.getMinutes() + 4);
  }
  
  const msToWait = nextScheduled.getTime() - now.getTime();
  
  if (msToWait > 0) {
    console.log(`⏳ Waiting until ${formatKSTTime(nextScheduled)} for first scheduled query...`);
    await new Promise(resolve => setTimeout(resolve, msToWait));
  }
}

async function main() {
  const testOnly = process.argv.includes('--test-only');
  
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║     Upbit API Monitor - High Performance Edition          ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  proxies = loadProxies();

  if (proxies.length === 0) {
    console.error('❌ No proxies found in .env file!');
    console.error('   Please add proxies in format: PROXY_1=socks5://user:pass@host:port');
    process.exit(1);
  }

  await rankProxies();

  if (rankedProxies.length === 0) {
    console.error('\n❌ No working proxies found! Cannot continue.');
    process.exit(1);
  }

  if (testOnly) {
    console.log('\n✅ Proxy testing complete. Use "npm start" to begin monitoring.');
    process.exit(0);
  }

  console.log(`\n📅 Scheduling queries every 4 minutes (xx:00, xx:04, xx:08, etc.) in KST`);
  console.log(`📝 Logging to: ${JSONL_FILE}\n`);

  await waitForNextScheduledTime();

  await queryAPI();

  cron.schedule('0,4,8,12,16,20,24,28,32,36,40,44,48,52,56 * * * *', async () => {
    await queryAPI();
  }, {
    timezone: "Asia/Seoul"
  });

  console.log('\n✅ Scheduler started. Press Ctrl+C to stop.\n');
}

main().catch(console.error);
