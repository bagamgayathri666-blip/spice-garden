import { createApp } from './app.js';
import { openDb } from '../../db/index.js';

const port = Number(process.env.PORT) || 4000;

// Set TRUST_PROXY to the number of proxies in front of the app (usually 1 on a hosting service).
const trustProxy = Number(process.env.TRUST_PROXY) || false;

createApp(openDb(), { trustProxy }).listen(port, (error) => {
  if (error) throw error;
  console.log(`Server running on http://localhost:${port}`);
});
