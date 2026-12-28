import { describe, expect, it } from "vitest";
import { PRODUCTS } from "@venison/core";
import { catalogLinks } from "../src/catalog.js";
describe("live bot catalog",()=>{
  it("keeps draft items out and links only to owner-approved product pages",()=>{
    const products=structuredClone(PRODUCTS.slice(0,2));
    const first=products[0];
    Object.assign(first,{sourceNote:"Synthetic approved specification",imageSource:"Synthetic test photo",imageUrl:"/uploads/12345678-1234-1234-1234-123456789abc.webp",approvedAt:new Date().toISOString(),approvedBy:"test"});
    const links=catalogLinks(products,"https://store.example.ru/");
    expect(links).toHaveLength(2);
    expect(links[0][0].url).toBe("https://store.example.ru/product/"+first.slug);
    expect(links[1][0].url).toBe("https://store.example.ru/catalog");
    expect(links.flat().some(link=>link.text===products[1].name)).toBe(false);
  });
});
