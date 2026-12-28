import { isPublished, type Product } from "@venison/core";

export function catalogLinks(products:Product[],site:string,limit=12):Array<Array<{text:string;url:string}>> {
  const rows=products.filter(isPublished).slice(0,limit).map(product=>[{
    text:product.name.slice(0,64),
    url:site.replace(/\/$/,"")+"/product/"+encodeURIComponent(product.slug)
  }]);
  return [...rows,[{text:"Весь каталог",url:site.replace(/\/$/,"")+"/catalog"}]];
}
