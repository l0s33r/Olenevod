import { LegalDoc } from "@/components/LegalDoc";

export const dynamic = "force-dynamic";


export default async function InfoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <LegalDoc slug={slug} />;
}
