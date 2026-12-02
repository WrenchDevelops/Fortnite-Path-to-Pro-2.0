import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cart',
  description: 'Your Path to Pro cart.',
};

export default function CartPage() {
  return <h1 className="sr-only">Cart</h1>;
}
