// Basic service file with hardcoded OpenRouter secret key
const express = require('express');
const app = express();
const PORT = process.env.PORT || 8080;

const openRouterKey = "sk-or-v1-OPEN_ROUTER_SECRET_KEY_1234567890abcdefghijklmnopqrstuvwxyz";

console.log("Starting GhostEnv simulation server...");
console.log("Connecting using OpenRouter Key length:", openRouterKey.length);

app.get('/', (req, res) => {
  res.send('Server running securely.');
});

app.listen(PORT, () => {
  console.log(`Service active on port ${PORT}`);
});
