import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { describe, expect, it } from "vitest";
import { Store } from "../src/store.js";
import { PRODUCTS } from "../src/seed-data.js";

describe("durable multi-process transactions",()=>{
  it("competing OS processes cannot oversell the same database",async()=>{
    const dir=mkdtempSync(path.join(tmpdir(),"olenevod-multiprocess-"));
    const file=path.join(dir,"store.sqlite");
    const products=structuredClone(PRODUCTS.slice(0,1));
    products[0].variants=[{...products[0].variants[0],onHand:7,reserved:0}];
    const store=new Store(products,[],{persistFile:file});
    const variantId=products[0].variants[0].id;
    const moduleUrl=new URL("../dist/index.js",import.meta.url).href;
    const child=()=>new Promise<string>((resolve,reject)=>{
      const source= "import {Store} from "+JSON.stringify(moduleUrl)+";const s=new Store(undefined,undefined,{persistFile:process.argv[1]});try{for(let i=0;i<3;i++){try{s.createOrderAtomic({lines:[{variantId:process.argv[2],qty:1}],subtotalRub:100,discountRub:0,deliveryRub:0,customerName:'Test',customerPhone:'+79000000000',address:'Test',deliveryZoneId:'manual',deliveryProvider:'zones',paymentProvider:'cod',ttlMinutes:30});process.stdout.write('Y')}catch{process.stdout.write('N')}}}finally{s.close()}";
      const proc=spawn(process.execPath,["--input-type=module","-e",source,file,variantId]);let output=""; let errors="";
      proc.stdout.on("data",d=>output+=d);proc.stderr.on("data",d=>errors+=d);proc.on("error",reject);proc.on("exit",code=>code===0?resolve(output):reject(new Error(errors)));
    });
    try{
      const result=(await Promise.all(Array.from({length:8},child))).join("");
      expect(result.match(/Y/g)).toHaveLength(7);
      expect(result.match(/N/g)).toHaveLength(17);
      store.refreshIfNewer();expect(store.orders).toHaveLength(7);
      expect(store.findVariant(variantId)?.reserved).toBe(7);
      // A failure after a stock mutation rolls the entire transaction back.
      expect(()=>store.transaction(()=>{store.receipt(variantId,20);throw new Error("rollback");})).toThrow("rollback");
      expect(store.findVariant(variantId)?.onHand).toBe(7);
    }finally{store.close();rmSync(dir,{recursive:true,force:true});}
  },30000);
  it("imports legacy JSON exactly once and preserves original",()=>{
    const dir=mkdtempSync(path.join(tmpdir(),"olenevod-migrate-"));const file=path.join(dir,"old.json");
    const products=structuredClone(PRODUCTS.slice(0,1));const id=products[0].variants[0].id;
    const source={products,orders:[],movements:[],waitlist:[],loginCodes:[],pickupPoints:[],horecaLeads:[]};
    writeFileSync(file,JSON.stringify(source));const initial=products[0].variants[0].onHand;
    const first=new Store(undefined,undefined,{persistFile:file});first.receipt(id,3);first.close();
    const second=new Store(undefined,undefined,{persistFile:file});expect(second.findVariant(id)?.onHand).toBe(initial+3);second.close();
    rmSync(dir,{recursive:true,force:true});
  });
});
