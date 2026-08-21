export type ProductId = number;
export type VariantId = number;
export type CartItemId = number;

export interface SpringPage<T> {
  content: T[];
  number: number;
  size: number;
  totalPages: number;
  totalElements: number;
}

export interface VariantCardDto {
  id: VariantId;
  parentId?: ProductId;
  productId?: ProductId;
  displayName: string;
  price: number | null;
  stock: number | null;
  weight: number | null;
  imageUrl: string | null;
  isActive?: boolean;
}

export interface ProductVariantDto {
  id: VariantId;
  displayName?: string;
  price: number | null;
  stock: number | null;
  weight: number | null;
  sku?: string | null;
  isActive?: boolean;
}

export interface ProductDetailsDto {
  id: ProductId;
  name: string;
  description?: string | null;
  isActive?: boolean;
  price?: number | null;
  variants?: ProductVariantDto[];
  productVariants?: ProductVariantDto[];
  imageUrl?: string | null;
}

export interface CartItemDto {
  id: CartItemId;
  productId: ProductId;
  variantId: VariantId;
  quantity: number;
  priceAtAdded?: number;
  price?: number;
  stock?: number;
}

export interface CartDto {
  cartItems: CartItemDto[];
}

export interface CreateOrderDto {
  cartItemIds: CartItemId[];
  billingAddress: Record<string, string>;
  shippingAddress: Record<string, string>;
  customerSnapshot: Record<string, string>;
  customerNotes: string;
  paymentMethod: string;
  deliveryMethod: string;
}

export interface OrderDto {
  id: number;
  totalAmount?: number;
}

export function positiveId(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function catalogProductId(card: VariantCardDto): ProductId | null {
  return positiveId(card.parentId ?? card.productId) ??
    positiveId(card.imageUrl?.match(/\/api\/products\/(\d+)\/images\//)?.[1]);
}
