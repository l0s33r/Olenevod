import { test, expect, request as apiRequest } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

test("fresh production → owner-approved live: authorization, publication, quote, stock and idempotency", async ({ page }) => {
  test.setTimeout(120000);
  const dir=mkdtempSync(path.join(tmpdir(),"olenevod-gate-"));
  const port=3198;
  const origin="http://localhost:"+port;
  const email="owner@synthetic.example.ru", password="test-owner-"+randomUUID();
  let child:ChildProcess|undefined;
  const env={...process.env,APP_MODE:"live",ADMIN_EMAIL:email,ADMIN_PASSWORD:password,
    SESSION_SECRET:randomUUID()+randomUUID(),STORE_DATABASE:path.join(dir,"store.sqlite"),UPLOADS_DIR:path.join(dir,"uploads"),
    SITE_URL:"https://synthetic.example.ru",DEV_CONFIRM_ENABLED:"false",PAYMENT_MODE:"cod",TELEGRAM_BOT_TOKEN:"",
    TELEGRAM_ADMIN_CHAT_ID:"",TELEGRAM_BOT_USERNAME:"",NEXT_PUBLIC_TELEGRAM_BOT_USERNAME:"",YOOKASSA_SHOP_ID:"",YOOKASSA_SECRET_KEY:"",LOCAL_PILOT:"false",TRUST_PROXY:"false"};
  async function stop(){
    if(!child)return;
    const proc=child;child=undefined;
    if(proc.exitCode!==null)return;
    proc.kill("SIGTERM");
    await new Promise<void>(resolve=>{proc.once("exit",()=>resolve());setTimeout(()=>{proc.kill("SIGKILL");resolve();},4000).unref();});
  }
  async function start(mode:"preview"|"live"){
    await stop();
    let log="";
    child=spawn(process.execPath,[path.resolve("node_modules/next/dist/bin/next"),"start","-p",String(port),"-H","127.0.0.1"],{cwd:path.resolve("apps/web"),env:{...env,APP_MODE:mode},stdio:["ignore","pipe","pipe"]});
    child.stdout?.on("data",b=>log+=b);child.stderr?.on("data",b=>log+=b);
    for(let i=0;i<80;i++){
      try {const response=await fetch(origin+"/api/health");if(response.ok)return;}catch{/* startup */}
      if(child.exitCode!==null)throw new Error("Server failed: "+log);
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    throw new Error("Server not ready: "+log);
  }
  async function owner(){
    const context=await apiRequest.newContext({baseURL:origin});
    const res=await context.post("/api/auth/login",{data:{email,password}});
    expect(res.status()).toBe(200);
    const cookies=(await context.storageState()).cookies;
    const csrf=cookies.find(c=>c.name==="olenevod_csrf")?.value;
    expect(csrf).toBeTruthy();
    const headers={"x-csrf-token":csrf!,"cookie":cookies.map(c=>c.name+"="+c.value).join("; ")};
    return {context,headers};
  }
  const payload={lines:[{variantId:"v1a",qty:1}],customerName:"Synthetic Test",customerPhone:"+79000000000",address:"Москва, тестовый адрес",cityName:"Москва",deliveryProvider:"zones",paymentProvider:"cod",agreePd:true,agreeOffer:true,idempotencyKey:randomUUID()};
  try{
    await start("live");
    const publicApi=await apiRequest.newContext({baseURL:origin});
    expect((await publicApi.post("/api/orders",{data:payload})).status()).toBe(503);
    expect((await publicApi.post("/api/orders/demo-pay",{data:{token:"testtoken"}})).status()).toBe(403);
    expect((await publicApi.post("/api/account/dev-confirm",{data:{token:"testtoken"}})).status()).toBe(403);
    expect((await publicApi.get("/api/admin/overview")).status()).toBe(401);
    await page.goto(origin+"/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
    let {context,headers}=await owner();
    let overview=await (await context.get("/api/admin/overview",{headers})).json();
    expect(overview.mode).toBe("live");
    expect(overview.commerceEnabled).toBe(false);
    const managerEmail="manager@synthetic.example.ru",managerPassword="test-manager-"+randomUUID();
    expect((await context.post("/api/admin/staff",{headers,data:{email:managerEmail,name:"Synthetic manager",role:"MANAGER",password:managerPassword}})).status()).toBe(201);
    const manager=await apiRequest.newContext({baseURL:origin});
    expect((await manager.post("/api/auth/login",{data:{email:managerEmail,password:managerPassword}})).status()).toBe(200);
    const managerCookies=(await manager.storageState()).cookies;
    const managerHeaders={"x-csrf-token":managerCookies.find(c=>c.name==="olenevod_csrf")!.value,"cookie":managerCookies.map(c=>c.name+"="+c.value).join("; ")};
    expect((await manager.patch("/api/admin/products",{headers:managerHeaders,data:{productId:overview.products[0].id,approve:true}})).status()).toBe(403);
    expect((await context.delete("/api/admin/staff",{headers,data:{email:managerEmail}})).status()).toBe(200);
    expect((await manager.get("/api/admin/overview",{headers:managerHeaders})).status()).toBe(401);
    await manager.dispose();
    const product=overview.products[0];
    const first=product.variants[0];
    const upload=await context.post("/api/admin/upload",{headers,multipart:{file:{name:"fixture.webp",mimeType:"image/webp",buffer:readFileSync("apps/web/public/concept/hero.webp")}}});
    expect(upload.status()).toBe(200);
    const imageUrl=(await upload.json()).url;
    const badUpload=await context.post("/api/admin/upload",{headers,multipart:{file:{name:"bad.svg",mimeType:"image/svg+xml",buffer:Buffer.from("<svg/>")}}});
    expect(badUpload.status()).toBe(400);
    expect((await context.patch("/api/admin/products",{data:{productId:product.id,approve:true},headers})).status()).toBe(400);
    const draft={productId:product.id,sourceNote:"Synthetic fixture for automated test only",imageSource:"Synthetic fixture, no commercial use",imageUrl,approve:true,
      variants:product.variants.map((v:{id:string;label:string;sku:string;weightGrams:number;priceRub:number})=>({id:v.id,label:v.label,sku:v.sku,weightGrams:v.weightGrams,priceRub:v.priceRub,confirmedOnHand:3,batch:"SYNTHETIC-TEST",expiresAt:new Date(Date.now()+86400000*30).toISOString().slice(0,10)}))};
    expect((await context.patch("/api/admin/products",{data:draft})).status()).toBe(401); // no CSRF header
    expect((await context.patch("/api/admin/products",{data:draft,headers})).status()).toBe(200);
    expect((await publicApi.get(imageUrl)).status()).toBe(200);
    const text="Synthetic test text; not a legal document. ".repeat(4);
    const settings={phone:"+79000000000",email:"test@synthetic.example.ru",legalOffer:text,legalPrivacy:text,legalConsent:text,legalDelivery:text,deliveryPolicy:"Synthetic test policy for manual delivery",launchApproved:true};
    const approved=await context.patch("/api/admin/settings",{headers,data:settings});
    expect(approved.status()).toBe(200);
    expect((await (await context.get("/api/admin/overview",{headers})).json()).commerceEnabled).toBe(true);
    await context.dispose();
    await start("live");
    ({context,headers}=await owner());
    overview=await (await context.get("/api/admin/overview",{headers})).json();
    expect(overview.commerceEnabled).toBe(true);
    await page.goto(origin+"/catalog");
    await expect(page.getByText(product.name,{exact:true})).toBeVisible();
    await page.goto(origin+"/product/"+overview.products[1].slug);
    await expect(page.getByRole("heading",{name:"Такой страницы нет"})).toBeVisible();
    expect(await page.getByText(overview.products[1].name,{exact:true}).count()).toBe(0);
    await page.goto(origin+"/product/"+product.slug);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/index/);
    const orderBody={...payload,lines:[{variantId:first.id,qty:1}]};
    expect((await publicApi.post("/api/orders",{data:{...orderBody,agreePd:false}})).status()).toBe(400);
    expect((await publicApi.post("/api/orders",{data:{...orderBody,lines:[{variantId:first.id,qty:2},{variantId:first.id,qty:2}]}})).status()).toBe(409);
    const createdRes=await publicApi.post("/api/orders",{data:orderBody});
    expect(createdRes.status()).toBe(201);
    const created=await createdRes.json();
    expect(created.quotePending).toBe(true);expect(created.paymentUrl).toBeUndefined();
    const repeated=await (await publicApi.post("/api/orders",{data:orderBody})).json();
    expect(repeated.orderId).toBe(created.orderId);
    expect((await publicApi.post("/api/orders",{data:{...orderBody,customerPhone:"+79001111111"}})).status()).toBe(409);
    expect((await publicApi.post("/api/orders/demo-pay",{data:{token:created.token}})).status()).toBe(403);
    expect((await context.post("/api/admin/orders",{headers,data:{orderId:created.orderId,toStatus:"PAID",commit:true}})).status()).toBe(400);
    expect((await context.post("/api/admin/orders",{headers,data:{orderId:created.orderId,quoteDeliveryRub:900}})).status()).toBe(200);
    expect((await context.post("/api/admin/orders",{headers,data:{orderId:created.orderId,toStatus:"PAID",commit:true}})).status()).toBe(200);
    overview=await (await context.get("/api/admin/overview",{headers})).json();
    expect(overview.ordersCount).toBe(1);
    expect(overview.products[0].variants[0]).toMatchObject({onHand:2,reserved:0});
    await page.goto(origin+"/track/"+created.token);
    await expect(page.getByText(/Статус: Оплачен/)).toBeVisible();
    expect(await page.getByText("Москва, тестовый адрес",{exact:true}).count()).toBe(0);
    await page.goto(origin+"/track/not-a-real-secret");
    await expect(page.getByRole("heading",{name:"Такой страницы нет"})).toBeVisible();
    expect((await context.patch("/api/admin/products",{headers,data:{productId:product.id,approve:false}})).status()).toBe(200);
    await page.goto(origin+"/product/"+product.slug);
    await expect(page.getByRole("heading",{name:"Такой страницы нет"})).toBeVisible();
    await page.goto(origin+"/track/"+created.token);
    await expect(page.getByText(/Статус: Оплачен/)).toBeVisible();
    await context.dispose();await publicApi.dispose();
  }finally{await stop();rmSync(dir,{recursive:true,force:true});}
});
