import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff/auth";
import { can, PAY_MODES } from "@/lib/staff/shared";
import { balances, getShop } from "@/lib/staff/data";
import { rupees, showDay } from "@/lib/staff/format";
import { getSiteConfig } from "@/lib/settings";
import { PrintButton } from "@/components/staff/PrintButton";

export default async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff(can.billing);
  const { id } = await params;
  const o = await db.staffOrder.findUnique({ where: { id }, include: { client: true, lines: { orderBy: { createdAt: "asc" } }, payments: { orderBy: { createdAt: "asc" } } } });
  if (!o) notFound();
  const site = await getSiteConfig();
  const [shop, bal] = [await getShop(), (await balances([o.id])).get(o.id) ?? { total: 0, paid: 0, due: 0 }];
  const lines = o.lines.filter((l) => l.status !== "cancelled");
  const last = lines.map((l) => l.deliveryDate).filter(Boolean).sort((a, b) => a!.getTime() - b!.getTime()).pop() ?? null;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex justify-end print:hidden"><PrintButton /></div>
      <div className="rounded-lg border border-line bg-white p-8 text-sm print:border-0 print:p-0">
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={site.logo || "/logo.png"} alt={shop.name} width={200} height={79} className="mx-auto mb-2 h-16 w-auto" />
          <h1 className="text-xl font-bold">{shop.legalName || shop.name}</h1>
          {shop.address && <p>{shop.address}</p>}
          {shop.phone && <p>Mobile: {shop.phone}</p>}
          {shop.gst && <p>GST: {shop.gst}</p>}
        </div>
        <div className="mt-6 flex justify-between">
          <div><p className="font-bold">Bill to</p><p>{o.client.name}</p><p>+91 {o.client.phone}</p>{o.client.address && <p className="max-w-[16rem] text-muted">{o.client.address}</p>}</div>
          <div className="text-right"><p><b>Invoice no</b> {o.number}</p><p>Bill date: {showDay(o.createdAt)}</p>{last && <p>Due date: {showDay(last)}</p>}</div>
        </div>
        <table className="mt-6 w-full">
          <thead><tr className="border-y border-line text-left"><th className="py-2">Product</th><th className="text-right">Price</th><th className="text-right">Qty</th><th className="text-right">Amount</th></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id} className="border-b border-line"><td className="py-2">{l.name}{l.description ? ` – ${l.description}` : ""}</td><td className="text-right">{rupees(l.price)}</td><td className="text-right">{l.qty}</td><td className="text-right">{rupees(l.price * l.qty)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 ml-auto w-64 space-y-1">
          {o.discount > 0 && <div className="flex justify-between"><span>Subtotal</span><span>{rupees(bal.total + o.discount)}</span></div>}
          {o.discount > 0 && <div className="flex justify-between text-green-700"><span>Discount</span><span>- {rupees(o.discount)}</span></div>}
          <div className="flex justify-between font-bold"><span>Total</span><span>{rupees(bal.total)}</span></div>
          {o.payments.map((p) => <div key={p.id} className="flex justify-between text-muted"><span>{p.note === "Advance" ? "Advance paid" : "Paid"} ({PAY_MODES[p.mode as keyof typeof PAY_MODES] ?? p.mode})</span><span>- {rupees(p.amount)}</span></div>)}
          <div className="flex justify-between border-t border-line pt-1 font-bold"><span>Amount payable</span><span>{rupees(bal.due)}</span></div>
        </div>
        {shop.terms && <div className="mt-8 text-xs text-muted"><p className="font-bold">Terms &amp; conditions</p><p className="whitespace-pre-line">{shop.terms}</p></div>}
      </div>
    </div>
  );
}
