# AccessiFix Backend Engine (Milestone 1)

Backend service for secure URL validation, manual redirect SSRF prevention, stream-bounded GET response reading, Cheerio HTML metadata extraction, and REST API.

## Requirements

- Node.js 22 LTS
- npm

## Getting Started

```bash
# Install dependencies
npm install

# Run in development mode (with tsx hot reload)
npm run dev

# Run test suite with Vitest
npm test

# Build production bundle
npm run build

# Start production server
npm start
```

## Environment Variables

Defined in `.env`:

```env
NODE_ENV=development
PORT=5000
FRONTEND_ORIGIN=http://localhost:3000
PREFLIGHT_TIMEOUT_MS=10000
MAX_RESPONSE_BYTES=10485760
MAX_HTML_LENGTH=5000000
MAX_URL_LENGTH=2048
MAX_REDIRECTS=5
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=10
```
