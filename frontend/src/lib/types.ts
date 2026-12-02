export type Category = {
  id: string;
  name: string;
  slug: string;
  image: string;
  active: boolean;
  subcategories: { id: string; name: string; slug: string }[];
};
export type Collection = {
  id: string;
  name: string;
  slug: string;
  image: string;
  description: string;
  featured: boolean;
  active: boolean;
};
export type Variant = {
  id: string;
  sku: string;
  size: string;
  color: string;
  price: number | null;
  inventory: { quantity: number; reserved: number } | null;
};
export type Review = {
  id: string;
  rating: number;
  title: string;
  body: string;
  verifiedPurchase: boolean;
  createdAt: string;
  user: { name: string };
};
export type Product = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  categoryId: string;
  materialId: string;
  category: Category;
  material: { id: string; name: string };
  gemstone?: { name: string } | null;
  plating: string;
  color: string;
  occasion: string;
  dimensions: string;
  weight: string;
  care: string;
  featured: boolean;
  published: boolean;
  images: {
    id: string;
    url: string;
    alt: string;
    type: string;
    publicId?: string;
  }[];
  variants: Variant[];
  collections: Collection[];
  reviews: Review[];
};
export type Catalog = {
  products: Product[];
  total: number;
  page: number;
  pages: number;
};
export type User = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  verified: boolean;
  marketingOptIn: boolean;
  roles: { role: { name: string } }[];
};
export type Totals = {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  giftPackaging: number;
  total: number;
};
export type CartItem = {
  id: string;
  quantity: number;
  variant: Variant & { product: Product };
};
export type Cart = { id: string; items: CartItem[]; totals: Totals };
export type Address = {
  id?: string;
  label: string;
  fullName: string;
  phone: string;
  alternatePhone?: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pinCode: string;
  country: string;
  isDefault: boolean;
};
export type Order = {
  id: string;
  number: string;
  email: string;
  status: string;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  giftPackaging: number;
  total: number;
  createdAt: string;
  address: Address;
  items: {
    id: string;
    name: string;
    image: string;
    size: string;
    quantity: number;
    unitPrice: number;
  }[];
  history: { id: string; status: string; note?: string; createdAt: string }[];
  payment: { method: string; provider: string; status: string };
  shipment?: { carrier: string; trackingNumber: string; trackingUrl?: string };
  returns: { id: string; reason: string; status: string }[];
};
export type Content = {
  settings: Record<string, any>;
  banners: {
    id: string;
    title: string;
    subtitle: string;
    image: string;
    link: string;
  }[];
  developmentPayments: boolean;
};
