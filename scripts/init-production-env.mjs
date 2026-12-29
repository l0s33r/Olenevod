import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const [origin,email] = process.argv.slice(2);
let url;
try {url = new URL(origin);} catch {console.error("Usage: node scripts/init-production-env.mjs https://your-domain.ru owner@example.ru");process.exit(1);}
if(url.protocol!=="https:" || url.origin!==url.href.slice(0,-1) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? "")) {console.error("Use an HTTPS origin and a real owner email.");process.exit(1);}
const contents = [
  "APP_MODE=live","SITE_URL="+url.origin,"ADMIN_EMAIL="+email,
  "ADMIN_PASSWORD="+randomBytes(24).toString("base64url"),"SESSION_SECRET="+randomBytes(32).toString("hex"),
  "PAYMENT_MODE=cod","DEV_CONFIRM_ENABLED=false","LOCAL_PILOT=false","TRUST_PROXY=true",
  "WEB_PORT=3000","TELEGRAM_BOT_TOKEN=","TELEGRAM_ADMIN_CHAT_ID=","TELEGRAM_BOT_USERNAME=",
  "BOT_MODE=polling","BOT_WEBHOOK_SECRET=","YOOKASSA_SHOP_ID=","YOOKASSA_SECRET_KEY=","DADATA_API_KEY=",""
].join("\n");
try {writeFileSync(".env",contents,{mode:0o600,flag:"wx"});} catch {console.error(".env exists or cannot be written; left unchanged.");process.exit(1);}
console.log("Created private .env (production mode). Keep it secret. Complete owner setup at /admin to open sales.");
