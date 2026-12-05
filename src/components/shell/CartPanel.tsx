'use client';

import Image from 'next/image';
import { Star, X } from 'lucide-react';
import { type RefObject } from 'react';
import { siteAsset } from '../../lib/site-assets';
import { cartKindLabel, cartMoney, cartTotal, groupCart } from '../../lib/cart/store';
import { Button } from '../ui/Button';
import { openDiscoverySearch } from '../search/open-discovery-search';
import { useCheckout } from './checkout';
import './cart.css';
import { useCart } from './use-cart';

export function CartPanel({
  open, switching, onClose, closeRef,
}: {
  open: boolean;
  switching: boolean;
  onClose: () => void;
  closeRef: RefObject<HTMLButtonElement | null>;
}) {
  const { lines, remove } = useCart();
  const checkout = useCheckout();
  const groups = groupCart(lines);
  const filled = lines.length > 0;
  const checkoutError = checkout.error?.source.kind === 'cart' ? checkout.error.message : null;

  function removeLine(id: string) {
    const last = lines.length === 1;
    remove(id);
    if (last) closeRef.current?.focus();
  }

  return (
    <div className={`app-cart${switching && open ? ' app-cart--switching' : ''}`} id="cart-panel" aria-hidden={open && !checkout.active ? undefined : true} inert={open && !checkout.active ? undefined : true}>
      <section className="app-cart__panel" aria-labelledby="cart-title">
        <header className="app-cart__header">
          <h2 className="app-cart__title" id="cart-title">Cart</h2>
          <button ref={closeRef} className="app-cart__close" type="button" aria-label="Close" onClick={onClose}>
            <X className="icon icon--small" aria-hidden="true" />
          </button>
        </header>
        {filled ? (
          <>
            <div className="app-cart__body app-cart__body--filled">
              {groups.map((group) => {
                const sellerId = `cart-seller-${group.seller.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}`;
                const initial = group.seller.slice(0, 1).toUpperCase();
                const showSeller = group.lines.some((line) => line.kind === 'premium') || group.seller !== 'Deckzee';
                return (
                  <article className="cart-seller" key={group.seller} aria-labelledby={sellerId}>
                    {showSeller && <div className="cart-seller__seller">
                      <span className="cart-seller__mark" aria-hidden="true">
                        {group.sellerAvatar ? <img src={group.sellerAvatar} alt="" width={28} height={28} /> : initial}
                      </span>
                      <h3 className="cart-seller__name" id={sellerId}>{group.seller}</h3>
                      {group.rating && (
                        <>
                          <span className="cart-seller__split" aria-hidden="true" />
                          <p className="cart-seller__rating">
                            <Star aria-hidden="true" />
                            <span className="cart-seller__score" aria-hidden="true">{group.rating.score.toFixed(1)}</span>
                            <span className="cart-seller__count" aria-hidden="true">({group.rating.count})</span>
                            <span className="sr-only">{`Rated ${group.rating.score.toFixed(1)} out of 5 from ${group.rating.count} ${group.rating.count === 1 ? 'review' : 'reviews'}`}</span>
                          </p>
                        </>
                      )}
                    </div>}
                    <ul className="cart-seller__items">
                      {group.lines.map((line) => (
                        <li className="cart-line" key={line.id}>
                          {line.image
                            ? <img className="cart-line__art" src={line.image} alt="" width={108} height={61} />
                            : <span className="cart-line__art" aria-hidden="true" />}
                          <div className="cart-line__copy">
                            <div className="cart-line__meta">
                              <p className="cart-line__kind">{cartKindLabel(line.kind)}</p>
                              <p className="cart-line__price">{cartMoney(line.price)}</p>
                            </div>
                            <p className="cart-line__title">{line.title}</p>
                            <button className="cart-line__remove" type="button" aria-label={`Remove ${line.title}`} onClick={() => removeLine(line.id)}>Remove</button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
            <footer className="app-cart__footer">
              <p className="app-cart__total"><span>Total</span><span>{cartMoney(cartTotal(lines))}</span></p>
              <Button className="app-cart__pay" size="large" type="button" onClick={() => checkout.start({ kind: 'cart' }, lines.map(line => line.id))}>Checkout</Button>
              {checkoutError && <p className="app-cart__checkout-note" role="alert">{checkoutError}</p>}
            </footer>
          </>
        ) : (
          <div className="app-cart__body">
            <div className="drawer-empty app-cart__empty">
              <Image className="drawer-empty__art app-cart__art" src={siteAsset('/assets/containers/drawer-empty.png')} alt="" width={1254} height={1254} />
              <h3 className="drawer-empty__title app-cart__heading">Your cart is empty</h3>
              <p className="drawer-empty__copy app-cart__description">
                Find products from Path to Pro creators when you&apos;re ready.
              </p>
              <Button className="app-cart__action" size="large" type="button" onClick={() => openDiscoverySearch('', 'masterclass')}>
                Explore products
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}



