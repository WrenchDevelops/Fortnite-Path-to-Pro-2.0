import type { Metadata } from 'next';
import Image from 'next/image';
import { X } from 'lucide-react';
import cartArt from '../../assets/containers/cart-empty.png';
import { Button } from '../../components/ui/Button';

export const metadata: Metadata = {
  title: 'Cart',
  description: 'Your Path to Pro cart is empty.',
};

export default function ShopPage() {
  return (
    <main className="shop-page">
      <section className="shop-cart" aria-labelledby="cart-title">
        <header className="shop-cart__header">
          <h1 className="shop-cart__label" id="cart-title">Cart</h1>
          <a className="shop-cart__close" href="/" aria-label="Close">
            <X className="icon icon--small" aria-hidden="true" />
          </a>
        </header>
        <div className="shop-cart__body">
          <div className="shop-cart__empty">
            <Image
              className="shop-cart__art"
              src={cartArt}
              alt=""
              priority
            />
            <h2 className="shop-cart__heading type-section">Your cart is empty</h2>
            <p className="shop-cart__description">
              Find products from Path to Pro creators when you&apos;re ready.
            </p>
            <Button className="shop-cart__action" size="large" href="#products">
              Explore products
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
