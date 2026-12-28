import cron from "node-cron";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { Store, Notifier, isCommercialLive, isPublished, saleableVariant, persistentStorePath, validateRuntimeEnvironment, type Settings } from "@venison/core";

import { createWorkerJobs } from "./jobs.js";
validateRuntimeEnvironment();
const databasePath = persistentStorePath();
const store = new Store(undefined, undefined, {persistFile: databasePath});
const notifier = new Notifier(process.env);
const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID ?? "";
const heartbeatFile = process.env.WORKER_HEARTBEAT_FILE || (databasePath ? dirname(databasePath)+"/worker-heartbeat" : undefined);
const jobs=createWorkerJobs(store,(chat,text)=>notifier.sendTelegram(chat,text),adminChatId,isPublished,v=>saleableVariant(v)?v.onHand-v.reserved:0);
function heartbeat() {
  if (!heartbeatFile) return;
  mkdirSync(dirname(heartbeatFile),{recursive:true});
  writeFileSync(heartbeatFile,new Date().toISOString(),{mode:0o600});
}
function expire() {
  try {jobs.runExpire();heartbeat();} catch {console.error("[worker] reservation cleanup failed");}
}
async function notify() {
  try {
    const settings=store.getConfiguration<{settings?:Settings}>()?.settings;
    if(settings && isCommercialLive(settings) && adminChatId && process.env.TELEGRAM_BOT_TOKEN) await jobs.runNotifications(settings.lowStockThreshold);
  } catch {console.error("[worker] notification check failed");}
}
expire();
const tasks = [cron.schedule("* * * * *",expire),cron.schedule("*/5 * * * *",()=>void notify())];
console.log("[worker] shared store: reservation cleanup and staff notification checks active");
const shutdown=()=>{for(const task of tasks)task.stop();process.exit(0);};
process.on("SIGINT",shutdown);process.on("SIGTERM",shutdown);
