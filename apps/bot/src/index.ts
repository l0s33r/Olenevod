import { Bot } from "grammy";
import { createServer } from "node:http";
import { webhookCallback } from "grammy";
import { catalogLinks } from "./catalog.js";
import { Store, isCommercialLive, persistentStorePath, validateRuntimeEnvironment, type Settings } from "@venison/core";

validateRuntimeEnvironment();
const token = process.env.TELEGRAM_BOT_TOKEN ?? "";
const site = (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const store = new Store(undefined, undefined, { persistFile: persistentStorePath() });
function active(): boolean {
  const settings = store.getConfiguration<{settings?: Settings}>()?.settings;
  return !!settings && isCommercialLive(settings);
}

/** Production messaging is intentionally a narrow adapter. Checkout, pricing,
 * consent and inventory all have one authoritative web entry point. */
async function main() {
  if (!token || !active()) {
    console.log("[bot] disabled: requires an approved live store and a token");
    return;
  }
  const bot = new Bot(token);
  const lastSeen = new Map<number, number>();
  bot.use(async (ctx, next) => {
    if (!active() || ctx.chat?.type !== "private") return;
    const id = ctx.from?.id;
    if (!id) return;
    const now = Date.now();
    if (now - (lastSeen.get(id) ?? 0) < 750) return;
    if (lastSeen.size > 10000) for (const [key, value] of lastSeen) if (now - value > 60000) lastSeen.delete(key);
    if (lastSeen.size >= 10000 && !lastSeen.has(id)) return;
    lastSeen.set(id, now);
    await next();
  });
  bot.command("start", async (ctx) => {
    if (!ctx.from) return;
    const payload = ctx.match.trim();
    if (payload.startsWith("login_")) {
      const entry = store.confirmLoginCodeByToken(payload.slice(6), String(ctx.from.id));
      await ctx.reply(entry ? "Вход подтверждён. Вернитесь на сайт." : "Ссылка недействительна или истекла. Создайте новую на сайте.");
      return;
    }
    await ctx.reply("Здравствуйте! Каталог, заказ и запрос доставки доступны на сайте магазина.", {reply_markup:{inline_keyboard:[[{text:"Каталог",url:site+"/catalog"}],[{text:"Личный кабинет",url:site+"/account"}],[{text:"Доставка",url:site+"/delivery"}]]}});
  });
  bot.command("id", async (ctx) => { if (ctx.from) await ctx.reply("Ваш Telegram ID: " + ctx.from.id); });
  bot.command("catalog",async(ctx)=>{store.refreshIfNewer();await ctx.reply("Подтверждённые позиции каталога. Актуальные остатки и оформление — на сайте.",{reply_markup:{inline_keyboard:catalogLinks(store.products,site)}});});
  bot.command("orders", async (ctx) => { await ctx.reply("Заказы в личном кабинете: " + site + "/account"); });
  bot.on("message:text", async (ctx) => { await ctx.reply("Для заказа откройте сайт: " + site); });
  bot.catch(() => console.error("[bot] update failed"));
  if (process.env.BOT_MODE === "webhook") {
    const handler = webhookCallback(bot,"http",{secretToken: process.env.BOT_WEBHOOK_SECRET});
    const server = createServer((req,res) => {
      if (req.url === "/health" && req.method === "GET") {res.writeHead(active()?200:503).end("ok");return;}
      if (req.url !== "/telegram" || req.method !== "POST" || !active()) {res.writeHead(404).end();return;}
      void handler(req,res);
    });
    server.listen(Number(process.env.BOT_WEBHOOK_PORT ?? 8443));
    const shutdown = () => {server.close();process.exit(0);};
    process.on("SIGTERM",shutdown);process.on("SIGINT",shutdown);
  } else {
    const shutdown = () => {void bot.stop();};
    process.on("SIGTERM",shutdown);process.on("SIGINT",shutdown);
    await bot.start();
  }
}
main().catch(() => {console.error("[bot] startup failed");process.exitCode=1;});
