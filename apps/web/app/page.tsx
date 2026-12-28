import Link from "next/link";
import { ArrowRight, MapPin, PackageCheck, Snowflake, Truck } from "lucide-react";
import { publicProducts, getMode, commerceEnabled, CATEGORIES, FAQ_ITEMS, getSettings } from "@/lib/store";
import { ProductCard } from "@/components/ProductCard";
import { CategoryIcon } from "@/components/CategoryIcon";
import { SocialBlock } from "@/components/SocialBlock";
import { safeJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const products = publicProducts();
  const popular = products.filter((p) => p.popular).slice(0, 4);
  const demo = getMode() !== "live";
  const live = commerceEnabled();
  const settings = getSettings();
  return (
    <>
      {live && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd({
        "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: FAQ_ITEMS.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } }))
      }) }} />}
      <section className="northern-hero">
        <div className="mx-auto grid max-w-container items-stretch gap-0 px-4 py-8 md:grid-cols-[.86fr_1.14fr] md:py-14">
          <div className="flex flex-col justify-center border border-line bg-[#f6f0e6] p-7 sm:p-10 md:border-r-0 md:p-12 lg:p-14">
            <p className="eyebrow flex items-center gap-2"><MapPin size={15} strokeWidth={1.7} aria-hidden /> Воркута · Республика Коми</p>
            <h1 className="display-heading mt-6 max-w-[9ch]">Оленина из тундры</h1>
            <p className="mt-6 max-w-[38ch] text-base leading-relaxed text-ink2 md:text-lg">
              Мясо северного оленя, отрубы и деликатесы. Каталог для домашней кухни и ресторанов; условия доставки согласовываются до оплаты.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/catalog" className="btn btn-accent">Смотреть каталог <ArrowRight size={18} strokeWidth={1.5} aria-hidden /></Link>
              <Link href="/delivery" className="btn btn-ghost">Доставка</Link>
            </div>
            <p className="mt-10 border-t border-line pt-4 text-xs uppercase tracking-widest text-ink2">ПСК «Оленевод» · Воркутинская оленина</p>
          </div>
          <figure className="relative min-h-[280px] overflow-hidden bg-[#29342b] md:min-h-[490px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/concept/hero.webp" alt="Иллюстрация: отруб оленины на каменной доске с можжевельником" className="absolute inset-0 h-full w-full object-cover object-[65%_center]" fetchPriority="high" />
            <figcaption className="absolute bottom-3 right-3 bg-black/70 px-3 py-2 text-[11px] text-white">Концептуальная иллюстрация · не фото партии</figcaption>
          </figure>
        </div>
      </section>

      <section className="mx-auto max-w-container px-4 pb-14 pt-8 md:pb-20">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div><p className="eyebrow">01 / Выбор</p><h2 className="section-heading mt-2">Категории</h2></div>
          <Link href="/catalog" className="text-link">Весь каталог <ArrowRight size={16} aria-hidden /></Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map((category) => (
            <Link key={category.slug} href={`/catalog?category=${category.slug}`} className="category-tile group">
              <CategoryIcon category={category.slug} className="mb-5 h-14 w-14 text-accent transition-transform duration-300 group-hover:-translate-y-1" />
              <h3 className="font-semibold">{category.name}</h3>
              <p className="mt-2 text-xs leading-relaxed text-ink2">{category.description}</p>
              <span className="mt-auto pt-4 text-xs text-ink2">{products.filter((p) => p.categorySlug === category.slug).length} позиций</span>
            </Link>
          ))}
        </div>
      </section>

      {popular.length > 0 && <section className="bg-[#ece9df] border-y border-line">
        <div className="mx-auto max-w-container px-4 py-14 md:py-20">
          <div className="flex items-end justify-between gap-4">
            <div><p className="eyebrow">02 / Ассортимент</p><h2 className="section-heading mt-2">Выбор для кухни</h2></div>
            <Link href="/catalog" className="text-link">Смотреть все <ArrowRight size={16} aria-hidden /></Link>
          </div>
          {demo && <p className="mt-3 max-w-[68ch] text-sm text-ink2">Демонстрационные карточки: фотографии иллюстративны, цены, состав и КБЖУ требуют подтверждения владельцем.</p>}
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{popular.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </div>
      </section>}

      <section className="mx-auto grid max-w-container gap-8 px-4 py-16 md:grid-cols-[.85fr_1.15fr] md:py-24" id="story">
        <div>
          <p className="eyebrow">03 / Место происхождения</p>
          <h2 className="display-heading text-[#26372c] mt-4 !text-[clamp(2.2rem,4.5vw,4.5rem)]">Север. Воркута.</h2>
        </div>
        <div className="border-t border-line pt-6 md:border-l md:border-t-0 md:pl-12 md:pt-1">
          <p className="text-lg leading-relaxed text-ink">ПСК «Оленевод» — сельскохозяйственный кооператив в Воркуте. Региональный бренд «Воркутинская оленина» зарегистрирован в августе 2019 года, о чём сообщала Торгово-промышленная палата Республики Коми.</p>
          <p className="mt-4 text-sm leading-relaxed text-ink2">О происхождении каждой партии, составе, условиях хранения и пищевой ценности судим по подтверждённой маркировке конкретного товара, а не по общим обещаниям.</p>
          <a href="https://tppkomi.ru/news/predpriyatie-pskkh-olenevod-vypuskaet-unikalnyy-zapatentovannyy-produkt-vorkutinskaya-olenina/" target="_blank" rel="noreferrer" className="text-link mt-5">Источник: ТПП Республики Коми, 22.06.2022 <ArrowRight size={15} aria-hidden /></a>
        </div>
      </section>

      <section className="northern-dark">
        <div className="mx-auto max-w-container px-4 py-16 md:py-24">
          <div className="grid gap-8 md:grid-cols-2">
            <div><p className="eyebrow !text-[#b9c9b9]">04 / Доставка</p><h2 className="section-heading mt-3 !text-white">Из Воркуты — по согласованному маршруту</h2></div>
            <p className="max-w-[52ch] leading-relaxed text-[#e3e6dd] md:self-end">Запрос на доставку можно оставить для любого населённого пункта России. Температурный режим, перевозчик, срок и стоимость подтверждаются менеджером до оплаты.</p>
          </div>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              { icon: <PackageCheck size={27} strokeWidth={1.45} aria-hidden />, n: "01", name: "Выберите ассортимент", detail: "Укажите вес, фасовку и адрес назначения." },
              { icon: <Snowflake size={27} strokeWidth={1.45} aria-hidden />, n: "02", name: "Согласуем перевозку", detail: "Учитываем требования конкретной продукции к хранению и возможность маршрута." },
              { icon: <Truck size={27} strokeWidth={1.45} aria-hidden />, n: "03", name: "Подтвердите заказ", detail: "Только после согласования условий и стоимости заказ переходит к исполнению." }
            ].map((step) => <li key={step.n} className="border-t border-white/25 pt-5"><div className="flex items-center justify-between text-[#c3d2c2]">{step.icon}<span className="text-xs tracking-widest">{step.n}</span></div><h3 className="mt-6 text-lg font-semibold">{step.name}</h3><p className="mt-2 text-sm leading-relaxed text-[#d2dad0]">{step.detail}</p></li>)}
          </ol>
          <Link href="/delivery" className="btn mt-9 border border-white/50 text-white hover:border-white">Подробнее о доставке <ArrowRight size={16} aria-hidden /></Link>
        </div>
      </section>

      <section id="faq" className="mx-auto grid max-w-container gap-8 px-4 py-16 md:grid-cols-[.7fr_1.3fr] md:py-24">
        <div><p className="eyebrow">05 / Вопросы</p><h2 className="section-heading mt-2">Частые вопросы</h2></div>
        <div>{FAQ_ITEMS.map((item) => <details key={item.id} className="border-t border-line py-5 last:border-b"><summary className="cursor-pointer font-semibold">{item.question}</summary><p className="mt-3 leading-relaxed text-ink2">{item.answer}</p></details>)}</div>
      </section>
      {settings.launchApproved && <section className="border-t border-line bg-bgalt"><div className="mx-auto max-w-container px-4 py-12"><SocialBlock /></div></section>}
    </>
  );
}
