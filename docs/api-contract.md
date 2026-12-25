# Food Delivery API Contract & Shared Types

> Single source of truth for endpoints, types, statuses, and validation rules.
> Team amendments: dev base URL `http://localhost:4000/api/v1`; IDs are strings
> (MongoDB ObjectIds serialized as `id`; never expose `_id` or `__v`); all list
> endpoints are paginated (`{ data, meta }`) EXCEPT `GET /addresses` and
> `GET /restaurants/:id/categories`, which return plain arrays.

## 1. Conventions

| Topic | Rule |
| --- | --- |
| Base URL | `/api/v1` |
| Format | JSON for all requests and responses |
| Auth | `Authorization: Bearer <JWT>` header on protected endpoints |
| IDs | Strings (e.g. `"r_101"` in the mock API, UUID/ObjectId in the real one) |
| Dates | ISO 8601 strings (`"2026-10-27T14:30:00Z"`) |
| Money | Numbers with up to 2 decimals (e.g. `12.5`); single currency for the whole project |
| Field naming | `camelCase` |
| Lists | Paginated: `?page=1&limit=10`, plus optional filters |
| Server-calculated values | The client **never** sends prices or totals when creating an order; the server computes them |

### 1.1 Paginated response shape

```json
{
  "data": [ /* items */ ],
  "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 }
}
```

Single-resource responses return the object directly (no wrapper), except auth responses below.

### 1.2 Error response shape

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Email is already in use",
    "details": { "email": "Already registered" }
  }
}
```

| HTTP status | `code` | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Invalid or missing fields, business rule violated |
| 401 | `UNAUTHORIZED` | Missing, invalid, or expired token |
| 403 | `FORBIDDEN` | Valid token but not allowed (wrong role, or not the owner of the resource) |
| 404 | `NOT_FOUND` | Resource does not exist |
| 409 | `CONFLICT` | Duplicate resource (e.g. email already registered) |
| 500 | `SERVER_ERROR` | Unexpected error |

---

## 2. Shared TypeScript Types

```ts
export type Role = 'customer' | 'owner' | 'admin';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cash'; // extend later, e.g. | 'card'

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
  coverImage?: string; // wide photo URL (http/https), omitted when not set
  address: string;
  phone?: string;
  isOpen: boolean;
}

export interface Address {
  id: string;
  userId: string;
  label?: string; // e.g. "Home", "Work"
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
  productName: string;  // snapshot at order time
  quantity: number;
  priceAtOrder: number; // snapshot at order time
}

export interface Order {
  id: string;
  userId: string;
  restaurantId: string;
  restaurantName: string;
  addressId: string;
  customerName: string;   // snapshot at order time
  customerPhone?: string; // snapshot at order time, only when the customer has a phone
  deliveryAddress: {      // snapshot at order time
    label?: string;
    city: string;
    street: string;
    details?: string;
  };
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
```

---

## 3. Endpoints

**Access legend:** Public · Auth (any logged-in user) · Customer · Owner (own restaurant only) · Admin

### 3.1 Auth & Profile

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create an account |
| POST | `/auth/login` | Public | Log in |
| GET | `/auth/me` | Auth | Get the current user |
| PATCH | `/auth/me` | Auth | Update name and phone |

**`POST /auth/register`**

```json
// Request
{ "name": "Sara Ali", "email": "sara@mail.com", "password": "secret123", "phone": "0500000000", "role": "customer" }
// role: "customer" | "owner" (admin accounts cannot self-register)

// Response 201
{ "user": { /* User */ }, "token": "<jwt>" }
```

**`POST /auth/login`**

```json
// Request
{ "email": "sara@mail.com", "password": "secret123" }

// Response 200
{ "user": { /* User */ }, "token": "<jwt>" }
```

### 3.2 Restaurants

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/restaurants` | Public | List restaurants. Query: `page`, `limit`, `search`, `cuisine` |
| GET | `/restaurants/:id` | Public | Restaurant details |
| POST | `/restaurants` | Owner | Create own restaurant (one per owner in the MVP) |
| PATCH | `/restaurants/:id` | Owner | Update own restaurant (including `isOpen`) |
| GET | `/owner/restaurant` | Owner | Own restaurant (404 when the owner has not created one) |
| GET | `/restaurants/:id/categories` | Public | Categories of a restaurant |
| GET | `/restaurants/:id/products` | Public | Menu of a restaurant. Query: `page`, `limit`, `search`, `categoryId` |

```json
// POST /restaurants  (Owner)
{ "name": "Burger House", "description": "Fresh burgers", "cuisine": "Burgers", "address": "12 Main St", "phone": "0111111111", "logo": "https://...", "coverImage": "https://..." }
// Response 201 → Restaurant
```

`logo` and `coverImage` are optional http/https image URLs (max 500 chars).
`coverImage` is returned by every endpoint that returns a restaurant and is
omitted when not set; sending `""` on PATCH clears it.

### 3.3 Menu Management (Owner)

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/categories` | Owner | Create a category in own restaurant |
| PATCH | `/categories/:id` | Owner | Rename |
| DELETE | `/categories/:id` | Owner | Delete (rejected with 409 if it still has products) |
| GET | `/products/:id` | Public | Product details |
| POST | `/products` | Owner | Create a product in own restaurant |
| PATCH | `/products/:id` | Owner | Update (including `isAvailable`) |
| DELETE | `/products/:id` | Owner | Delete |

```json
// POST /categories
{ "name": "Burgers" }
// restaurantId is taken from the logged-in owner's restaurant, not sent by the client

// POST /products
{ "categoryId": "c_1", "name": "Cheeseburger", "description": "Beef, cheddar, pickles", "price": 8.5, "image": "https://...", "isAvailable": true }
// Response 201 → Product
```

### 3.4 Addresses

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/addresses` | Customer | List own addresses |
| POST | `/addresses` | Customer | Add an address |
| PATCH | `/addresses/:id` | Customer | Update an address |
| DELETE | `/addresses/:id` | Customer | Delete an address |

```json
// POST /addresses
{ "label": "Home", "city": "Amman", "street": "King Abdullah St", "details": "Building 5, floor 2" }
```

### 3.5 Orders: Customer

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/orders` | Customer | Place an order |
| GET | `/orders` | Customer | Own orders, newest first. Query: `page`, `limit`, `status` |
| GET | `/orders/:id` | Customer | Own order details |
| PATCH | `/orders/:id/cancel` | Customer | Cancel own order (only while `pending`) |

**`POST /orders`**

```json
// Request
{
  "restaurantId": "r_101",
  "addressId": "a_7",
  "paymentMethod": "cash",
  "notes": "No onions please",
  "items": [
    { "productId": "p_1", "quantity": 2 },
    { "productId": "p_4", "quantity": 1 }
  ]
}

// Response 201 → Order  (status "pending", total and priceAtOrder calculated by the server)
```

**Server-side validation for `POST /orders`:**
1. The restaurant exists and `isOpen` is `true`
2. Every product belongs to that same restaurant (a single order cannot mix restaurants)
3. Every product is `isAvailable`
4. Every `quantity` is an integer ≥ 1
5. The address belongs to the logged-in customer
6. `items` is not empty

### 3.6 Orders: Restaurant Owner

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/owner/orders` | Owner | Orders of own restaurant. Query: `page`, `limit`, `status` |
| GET | `/owner/orders/:id` | Owner | Order details (own restaurant only) |
| PATCH | `/owner/orders/:id/status` | Owner | Change status |

```json
// PATCH /owner/orders/:id/status
{ "status": "confirmed" }
```

### 3.7 Allowed Status Transitions

| From | To | Who |
| --- | --- | --- |
| `pending` | `confirmed` | Owner |
| `confirmed` | `preparing` | Owner |
| `preparing` | `out_for_delivery` | Owner |
| `out_for_delivery` | `delivered` | Owner |
| `pending` | `cancelled` | Customer or Owner |
| `confirmed`, `preparing`, `out_for_delivery` | `cancelled` | Owner only |
| `delivered`, `cancelled` | (none) | Final states |

Any other transition returns `400 VALIDATION_ERROR`.

---

## 4. Frontend Usage Notes

- **Cart is client-side only** (Context/Zustand + localStorage). It stores `restaurantId` plus items `{ productId, quantity }` and only talks to the API at checkout.
- **Single-restaurant rule:** if the user adds a product from a different restaurant than the one in the cart, show a dialog to clear the cart and switch.
- **Route protection:** `customer` routes (cart checkout, my orders, addresses) and `owner` routes (owner panel) are guarded by the `role` returned from `/auth/me`.
- **Token storage:** keep the JWT in memory plus localStorage for the course project, and attach it with an Axios request interceptor. Handle `401` globally (clear auth and redirect to login).

## 5. Mock API Plan (for the frontend until the backend is ready)

- Use **json-server** or **MSW** following the same paths and shapes as above.
- Seed data should include: at least 3 restaurants (different cuisines), 2 to 3 categories each, 5 to 8 products each (some `isAvailable: false`), 1 customer, 2 owners, and a few orders in different statuses.
- Where the mock cannot reproduce a rule (e.g. status transition validation), keep the same error shape so the UI error handling can be built early.

## 6. Open Decisions for the Team

| Question | Suggested default |
| --- | --- |
| One restaurant per owner, or multiple? | One per owner (MVP) |
| Delivery fee / minimum order? | Not in the MVP (add as nice-to-have) |
| Platform admin panel? | Not in the MVP |
| Backend technology? | Not decided yet (affects only the backend phase, not this contract) |
| Image handling? | Image URLs only in the MVP (no uploads) |

## 7. What Comes After This

1. Team reviews and approves this contract
2. **M** sets up the project skeleton (Vite + TS, folders, router, Axios client, shared types) and pushes it
3. **N** sets up the Mock API and shared UI kit
4. Everyone starts on their own area (see the task distribution spreadsheet)
