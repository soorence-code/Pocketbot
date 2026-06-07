# Pocket Option OTC Serverless Telegram Bot

High-speed production-ready Telegram Trading Bot running on the Cloudflare Workers serverless edge. Specifically tuned for the Pocket Option OTC (Over-The-Counter) market asset index using structural price action calculations.

## Deployment Guidelines

1. Install node dependencies:
   ```bash
   npm install
   ```

2. Create a Telegram Bot using `@BotFather` and retrieve your API token.

3. Set up the secure variable secret inside Cloudflare's runtime system (NEVER inside raw repository config files):
   ```bash
   wrangler secret put TELEGRAM_BOT_TOKEN
   ```

4. Create your Cloudflare KV namespace for tracking active sessions statefully:
   ```bash
   wrangler kv:namespace create SESSIONS_KV
   ```
   Update the returned ID inside `wrangler.toml` file configuration.

5. Deploy to production edge:
   ```bash
   wrangler deploy
   ```

6. Map Webhook trigger to Telegram APIs:
   ```bash
   curl -F "url=https://<your-worker-subdomain>.workers.dev" https://api.telegram.org/bot<YOUR_TELEGRAM_BOT_TOKEN>/setWebhook
   ```