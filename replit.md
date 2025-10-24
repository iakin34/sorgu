# Upbit API Monitor Project

## Overview
High-performance monitoring system for Upbit cryptocurrency exchange API. Designed to query the announcements endpoint every 4 minutes with rotating SOCKS5 proxies, measuring latency and logging complete response data.

## Purpose
- Monitor Upbit API announcements with minimal latency
- Test and rank 500 SOCKS5 proxies by performance
- Use top 300 fastest proxies for data collection
- Log response times and API data in JSONL format
- Designed for deployment on AWS Seoul (Ubuntu 24.04) with KST time sync

## Project Architecture

### Core Components
1. **Proxy Management** (`index.js`)
   - Loads 500 proxies from `.env` file
   - Tests all proxies in parallel batches
   - Ranks by latency and selects top 300
   - Rotates proxies for each API query

2. **Scheduler**
   - Cron-based scheduling every 4 minutes
   - Precise timing: xx:00, xx:04, xx:08, etc.
   - KST timezone (UTC+09:00)
   - Microsecond-precision synchronization

3. **Human Simulation**
   - 10 different User-Agent strings (Chrome, Firefox, Edge, Safari)
   - Randomized headers for each request
   - Realistic browser fingerprints
   - Korean language preferences

4. **Logging System**
   - JSONL format for efficient append operations
   - Response time tracking in milliseconds
   - Complete API response data
   - Proxy performance metrics

### Key Files
- `index.js` - Main application with all functionality
- `package.json` - Node.js dependencies and scripts
- `.env` - Proxy configuration (user-provided, not in repo)
- `.env.example` - Template for proxy configuration
- `upbit_data.jsonl` - Output data file (generated at runtime)

## Technology Stack
- **Runtime**: Node.js 20
- **Key Dependencies**:
  - `socks-proxy-agent` - SOCKS5 proxy support
  - `node-cron` - Precise scheduling
  - `dotenv` - Environment variable management

## API Endpoint
- **URL**: `https://api-manager.upbit.com/api/v1/announcements?os=web&page=1&per_page=20&category=all`
- **Method**: GET
- **Response**: JSON with announcement list
- **Rate Limiting**: Avoided through proxy rotation

## Recent Changes
- 2025-10-24: Initial project creation
  - Implemented proxy loading, testing, and ranking system
  - Added precise KST-based scheduling
  - Created human-like browser simulation
  - Implemented JSONL logging with response metrics

## User Preferences
- Language: Turkish (project documentation in English)
- Focus on: Speed, latency optimization, anti-bot detection
- Deployment target: Ubuntu 24.04 on AWS Seoul
- Time sync: KST (UTC+09:00)

## Configuration

### Environment Variables (.env)
```
PROXY_1=socks5://user:pass@host:port
PROXY_2=socks5://user:pass@host:port
...
PROXY_500=socks5://user:pass@host:port
```

### Scripts
- `npm start` - Start monitoring (test proxies + schedule queries)
- `npm run test-proxies` - Test proxies only without starting monitor

## Data Output Format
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
  "top_notice_title": "...",
  "notice_count": 20,
  "etag": "W/\"...\"",
  "api_success": true
}
```
