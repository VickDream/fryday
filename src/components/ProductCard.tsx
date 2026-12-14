import { money } from "../data/config";
import type { Product } from "../data/menu";
import { useTilt } from "../hooks";
import { IconPlus } from "./icons";

type Props = {
  product: Product;
  index: number;
  onPick: (p: Product) => void;
};

export function ProductCard({ product, index, onPick }: Props) {
  const tilt = useTilt(5);

  return (
    <article
      className="card"
      style={{ "--i": index } as React.CSSProperties}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
    >
      <div className="card__glow" aria-hidden />
      {product.tag && <span className="card__tag">{product.tag}</span>}
      {product.available === false && <span className="card__stock">Agotado</span>}
      <div className="card__art" aria-hidden>
        <span className="card__emoji">{product.emoji}</span>
        <span className="card__ring" />
      </div>
      <div className="card__content">
        <h3 className="card__name">{product.name}</h3>
        <p className="card__desc">{product.desc}</p>
        <div className="card__foot">
          <span className="card__price">
            <small>desde</small>
            {money(product.price)}
          </span>
          <button
            className="card__add"
            onClick={() => onPick(product)}
            disabled={product.available === false}
            aria-label={`Agregar ${product.name} al pedido`}
          >
            <IconPlus width={18} height={18} />
            <span>{product.available === false ? 'Agotado' : 'Agregar'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
