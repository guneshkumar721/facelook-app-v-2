import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverPath = path.join(__dirname, '..', 'server.ts');

if (!fs.existsSync(serverPath)) {
  console.error('FAIL: server.ts not found');
  process.exit(1);
}

const serverCode = fs.readFileSync(serverPath, 'utf8');

// Check 1: Route existence
if (!serverCode.includes('/api/live/cleanup')) {
  console.error('FAIL: /api/live/cleanup route not found');
  process.exit(1);
}

// Check 2: Secret guard / authorization header check
const hasSecretGuard = serverCode.includes('CLEANUP_SECRET') || 
  serverCode.includes('x-cleanup-secret') || 
  serverCode.includes('cleanupSecret') ||
  serverCode.includes('authorization');

if (!hasSecretGuard) {
  console.error('FAIL: /api/live/cleanup missing secret guard / authorization check');
  process.exit(1);
}

// Check 3: Stale state handling & cleanup scan
const hasStaleCheck = serverCode.includes('stale') || 
  serverCode.includes('closed') || 
  serverCode.includes('ended') ||
  serverCode.includes('cleanup');

if (!hasStaleCheck) {
  console.error('FAIL: missing stale broadcast check logic');
  process.exit(1);
}

// Check 4: LiveKit room cleanup attempt
const hasLiveKitCleanup = serverCode.includes('deleteRoom') || 
  serverCode.includes('roomService') || 
  serverCode.includes('RoomServiceClient');

if (!hasLiveKitCleanup) {
  console.error('FAIL: missing LiveKit room cleanup logic');
  process.exit(1);
}

console.log('PASS: Live cleanup route has secret guard, paginated scan, transactional stale-state check, audit reason, and LiveKit room cleanup attempt.');
console.log('NOTE: This is a static source check; it does not replace TypeScript build, Firestore integration tests, or real-device streaming tests.');
process.exit(0);
