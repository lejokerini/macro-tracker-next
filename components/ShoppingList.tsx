import { euros, num } from "@/lib/format";
import type { buildShoppingList } from "@/lib/planner";

type Item = ReturnType<typeof buildShoppingList>[number];

// Liste de courses rangée par rayon. Sur téléphone, chaque ligne devient une fiche (voir .shop dans globals.css).
export default function ShoppingList({ items, tr, onGoProgram }: { items: Item[]; tr: (k: string) => string; onGoProgram: () => void }) {
  if (!items.length) return <div className="empty"><p>{tr("shop.empty")}</p><button type="button" className="btn" onClick={onGoProgram}>{tr("shop.goProgram")}</button></div>;
  const shelves = [...new Set(items.map(i => i.category))];
  return <>
    <p className="shop-total"><span>{items.filter(i => i.toBuy > 0).length} {tr("shop.count")}</span><strong>{euros(items.reduce((a, i) => a + i.price, 0))}</strong></p>
    <table className="table shop">
      <thead><tr><th>{tr("shop.thFood")}</th><th>{tr("shop.thBuy")}</th><th>{tr("shop.thPacks")}</th><th>{tr("shop.thNeed")}</th><th>{tr("shop.thAvail")}</th><th>{tr("shop.thPrice")}</th></tr></thead>
      {shelves.map(shelf => <tbody key={shelf}>
        <tr className="shop-shelf"><th colSpan={6} scope="rowgroup">{shelf}</th></tr>
        {items.filter(i => i.category === shelf).map(x => <tr key={x.foodId} className={x.toBuy > 0 ? undefined : "shop-ok"}>
          <td className="shop-name">{x.name}</td>
          <td className="shop-buy"><strong>{num(x.toBuy)} {x.unit}</strong></td>
          <td className="shop-packs">{x.packages > 0 ? `${x.packages} × ${x.packageLabel}` : "—"}</td>
          <td className="shop-need">{num(x.needed)} {x.unit}</td>
          <td className="shop-have">{num(x.available)} {x.unit}</td>
          <td className="shop-price">{euros(x.price)}</td>
        </tr>)}
      </tbody>)}
    </table>
  </>;
}
