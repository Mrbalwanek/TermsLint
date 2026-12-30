import { createAppHandler } from '../server.js';

// Keep one handler for warm Vercel invocations. The direct-run guard in
// server.js prevents this import from opening a local TCP listener.
export default createAppHandler();