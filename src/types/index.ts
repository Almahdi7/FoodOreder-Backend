// Shared types mirroring the API contract (docs/api-contract.md), section 2.

export type Role = 'customer' | 'owner' | 'admin';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cash';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  createdAt: string;
}

export interface Restaurant {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  cuisine?: string;
  logo?: string;
  address: string;
  phone?: string;
  isOpen: boolean;
}

export interface Address {
  id: string;
  userId: string;
  label?: string;
  city: string;
  street: string;
  details?: string;
}

export interface Category {
  id: string;
  restaurantId: string;
  name: string;
}

export interface Product {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  isAvailable: boolean;
}

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  priceAtOrder: number;
}

export interface Order {
  id: string;
  userId: string;
  restaurantId: string;
  restaurantName: string;
  addressId: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  total: number;
  notes?: string;
  items: OrderItem[];
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ApiError {
  error: { code: string; message: string; details?: Record<string, string> };
}
