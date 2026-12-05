import Stripe from 'stripe';

if (process.env.STRIPE_MODE !== 'test') throw new Error('Sandbox verification requires STRIPE_MODE=test.');
if (!process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_')) throw new Error('Set a sandbox secret key.');
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const account = await stripe.accounts.retrieve();
if (account.id !== 'acct_1SZJ5TENRiU5OaK0' || account.livemode) throw new Error('Unexpected or live Stripe account.');
const mapping = JSON.parse(process.env.STRIPE_PRICE_MAP || '{}');
const expected = {
  'beginner:monthly': [1500, 'month'],
  'beginner:yearly': [15000, 'year'],
  'intermediate:monthly': [2500, 'month'],
  'intermediate:yearly': [25000, 'year'],
  'advanced:monthly': [5000, 'month'],
  'advanced:yearly': [50000, 'year'],
  'fighting:one-time': [10000, null],
  'coaching:season': [50000, null],
  'coaching:advanced-season': [250000, null],
  'premium-membership:monthly': [1000, 'month'],
  'premium-membership:yearly': [9600, 'year'],
};
const verifiedPrices = [];
for (const [key, [amount, interval]] of Object.entries(expected)) {
  const priceId = mapping[key];
  if (typeof priceId !== 'string') throw new Error(`Missing sandbox mapping for ${key}.`);
  const price = await stripe.prices.retrieve(priceId, { expand: ['product'] });
  const product = typeof price.product === 'string' ? await stripe.products.retrieve(price.product) : price.product;
  if (!price.active || !product || product.deleted || !product.active || price.currency !== 'usd' || price.unit_amount !== amount || (price.recurring?.interval ?? null) !== interval) throw new Error(`Sandbox catalog mismatch for ${key}.`);
  verifiedPrices.push({ key, priceId, amount, interval });
}
const coupon = await stripe.coupons.retrieve(process.env.STRIPE_PREMIUM_COUPON_ID || '');
if (!coupon.valid || coupon.percent_off !== 10 || coupon.duration !== 'forever' || coupon.metadata?.pathToProKey !== 'premium-masterclass-10-off') throw new Error('Premium coupon is not a valid forever 10% sandbox coupon.');
const portal = (await stripe.billingPortal.configurations.list({ limit: 100 })).data.find(config => config.metadata?.pathToProKey === 'path-to-pro-sandbox');
if (!portal?.active) throw new Error('Sandbox billing portal configuration is missing or inactive.');
console.log(JSON.stringify({ account: account.id, livemode: account.livemode, verifiedPrices: verifiedPrices.length, coupon: { id: coupon.id, percentOff: coupon.percent_off, duration: coupon.duration }, portal: portal.id }, null, 2));
