# Upbit API Monitor

High-performance monitoring system for Upbit API with SOCKS5 proxy rotation, designed for ultra-low latency data collection.

## Features

- ⚡ **High-Performance**: Optimized for minimal latency on Ubuntu 24.04 / AWS Seoul
- 🔄 **Smart Proxy Rotation**: Automatically tests 500 proxies and uses top 300 fastest
- ⏰ **Precise Scheduling**: Queries every 4 minutes (xx:00, xx:04, xx:08, etc.) synchronized to KST (UTC+09:00)
- 🎭 **Human-Like Behavior**: Randomized User-Agents, headers, and realistic browser simulation to avoid bot detection
- 📊 **Detailed Logging**: JSONL format with response times, proxy info, and complete API data
- 🚀 **Non-Blocking Architecture**: Logging doesn't interfere with query timing

## Setup

### 1. Configure Proxies

Create a `.env` file with your SOCKS5 proxies:

```env
PROXY_1=socks5://username:password@host1:port
PROXY_2=socks5://username:password@host2:port
PROXY_3=socks5://username:password@host3:port
...
PROXY_500=socks5://username:password@host500:port
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Test Proxies (Optional)

Test all proxies and see rankings without starting the monitor:

```bash
npm run test-proxies
```

### 4. Start Monitoring

```bash
npm start
```

## Output

### Console Output

The application displays:
- Proxy loading status
- Test results with latency rankings
- Real-time query execution with timestamps
- Response times and API status

### Data File: `upbit_data.jsonl`

Each line contains a JSON object with:

```json
{
  "proxy_index": 7,
  "proxy_name": "Proxy #7",
  "tested_at": "2025-10-25 04:10:53.638 KST",
  "server_time": "2025-10-24T19:10:53.638689369Z",
  "response_time_ms": 235,
  "status_code": 200,
  "success": true,
  "total_count": 5025,
  "top_notice_id": 5682,
  "top_notice_title": "Event title...",
  "notice_count": 20,
  "etag": "W/\"0d646ed7c01e463ca25511475a53ed0d5\"",
  "api_success": true
}
```

## How It Works

1. **Startup**: Loads all proxies from `.env` file
2. **Testing**: Tests each proxy in batches of 50 for latency
3. **Ranking**: Sorts by response time and selects top 300 fastest
4. **Scheduling**: Waits for next 4-minute interval (xx:00, xx:04, etc.)
5. **Querying**: Rotates through ranked proxies, logging each response
6. **Timing**: Uses KST timezone with microsecond precision

## Anti-Bot Features

- Randomized User-Agents (Chrome, Firefox, Edge, Safari)
- Realistic browser headers (sec-ch-ua, Accept-Language, etc.)
- Random Referer headers from Upbit domain
- Proper Accept-Encoding and Connection headers
- DNT and security headers matching real browsers

## Performance Optimization

- Parallel proxy testing with batch processing
- Non-blocking async I/O for all operations
- Efficient memory usage with streaming writes
- Optimized for AWS Seoul region with time sync

## Timezone

All operations are synchronized to **KST (Korea Standard Time, UTC+09:00)** to match Upbit's server location.
