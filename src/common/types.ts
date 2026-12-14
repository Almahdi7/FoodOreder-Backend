export type Role = 'customer' | 'owner' | 'admin';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cash';

export const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

/** Shape of req.user attached by JwtAuthGuard / @CurrentUser */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}
