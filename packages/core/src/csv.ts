const safeSku=/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,39}$/;
export function stockToCsv(rows: { sku: string; onHand: number; reserved: number; available: number }[]): string {
  const head = "sku,onHand,reserved,available";
  const body = rows.map((row) => {
    // Previously imported SKUs may predate the validation policy. Prefix and
    // quote formula-like cells rather than allowing execution in spreadsheets.
    const sku = safeSku.test(row.sku) ? row.sku : "'"+row.sku.replace(/["\r\n,]/g,"_");
    return [sku,row.onHand,row.reserved,row.available].join(",");
  });
  return [head,...body].join("\n");
}

export function parseStockCsv(text:string): {sku:string;onHand:number}[] {
  const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).filter(line=>line.trim().length>0);
  if(!lines.length)throw new Error("Пустой CSV");
  const header=lines[0].split(",").map(h=>h.trim().toLowerCase());
  const si=header.indexOf("sku"),qi=header.indexOf("onhand");
  if(si<0||qi<0)throw new Error("CSV должен содержать заголовки sku,onHand");
  const seen=new Set<string>();
  return lines.slice(1).map((line,index)=>{
    const cells=line.split(","),sku=(cells[si]??"").trim(),qty=(cells[qi]??"").trim(),onHand=Number(qty);
    if(!safeSku.test(sku)||!/^[0-9]+$/.test(qty)||!Number.isSafeInteger(onHand)||onHand>10000000||seen.has(sku.toLowerCase()))throw new Error("Некорректная или повторная строка CSV: "+(index+2));
    seen.add(sku.toLowerCase());return {sku,onHand};
  });
}
