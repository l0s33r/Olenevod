import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
const out=path.resolve("docs/screenshots");
mkdirSync(out,{recursive:true});
const base=process.env.E2E_BASE_URL || "http://localhost:3100";
const browser=await chromium.launch(process.env.PW_CHROMIUM_PATH ? {executablePath:process.env.PW_CHROMIUM_PATH}:{});
try{
  for(const [name,url,width,height] of [
    ["home-desktop","/",1440,1000],["catalog-desktop","/catalog",1440,1000],
    ["product-desktop","/product/steak-medalion",1440,1000],["home-mobile","/",390,844]
  ]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    await page.addInitScript(()=>localStorage.setItem("olenevod_cookie_consent","accepted"));
    await page.goto(base+url,{waitUntil:"networkidle"});
    await page.screenshot({path:path.join(out,name+".jpg"),type:"jpeg",quality:85,fullPage:false,animations:"disabled"});
    await page.close();
    console.log("Saved",name);
  }
} finally {await browser.close();}
