import { existsSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { productImages, restaurantImages } from './seed-images.ts';

const DEMO_PASSWORD = 'Demo12345';
const DEMO_EMAILS = {
  customer: 'demo-customer@example.com',
  owner1: 'demo-owner1@example.com',
  owner2: 'demo-owner2@example.com',
  owner3: 'demo-owner3@example.com',
} as const;

const COLLECTION_NAMES = [
  'users',
  'restaurants',
  'categories',
  'products',
  'addresses',
  'orders',
] as const;

type CollectionName = (typeof COLLECTION_NAMES)[number];
type CountMap = Record<CollectionName, number>;

const RESTAURANT_SEED = [
  {
    ownerEmail: DEMO_EMAILS.owner1,
    name: 'Burger House',

    cuisine: 'Burgers',
    description: 'Smash burgers, crispy fries, and thick milkshakes.',
    address: '12 Hashemite St, Jabal Amman',
    phone: '0790000001',
    isOpen: true,
    categories: ['Burgers', 'Sides & Fries', 'Shakes & Drinks'],
    products: [
      { category: 'Burgers', name: 'Classic Smash Burger', description: 'Beef patty, cheddar, pickles, house sauce', price: 8.5, isAvailable: true
 },
      { category: 'Burgers', name: 'Double Trouble Burger', description: 'Two beef patties, double cheddar, bacon', price: 11.75, isAvailable: true
 },
      { category: 'Burgers', name: 'Veggie Burger', description: 'Grilled halloumi, avocado, greens', price: 9.25, isAvailable: true
 },
      { category: 'Sides & Fries', name: 'Crispy Fries', description: 'Sea salt fries', price: 3.5, isAvailable: true
 },
      { category: 'Sides & Fries', name: 'Onion Rings', description: 'Beer-battered onion rings', price: 4.25, isAvailable: false
 },
      { category: 'Shakes & Drinks', name: 'Vanilla Milkshake', description: 'Thick vanilla shake', price: 4.5, isAvailable: true
 },
      { category: 'Shakes & Drinks', name: 'Chocolate Shake', description: 'Rich chocolate shake', price: 4.5, isAvailable: false
 },
    ],
  },
  {
    ownerEmail: DEMO_EMAILS.owner2,
    name: 'Napoli Pizza',

    cuisine: 'Pizza',
    description: 'Wood-fired Neapolitan pizza, starters, and desserts.',
    address: '45 Prince Mohammed St, Abdoun',
    phone: '0790000002',
    isOpen: true,
    categories: ['Pizzas', 'Starters', 'Desserts'],
    products: [
      { category: 'Pizzas', name: 'Margherita Pizza', description: 'Tomato, mozzarella, basil', price: 10.5, isAvailable: true
 },
      { category: 'Pizzas', name: 'Pepperoni Pizza', description: 'Double pepperoni, mozzarella', price: 12.25, isAvailable: true
 },
      { category: 'Pizzas', name: 'BBQ Chicken Pizza', description: 'Grilled chicken, red onion, BBQ sauce', price: 13.5, isAvailable: true
 },
      { category: 'Starters', name: 'Garlic Bread', description: 'Toasted bread with garlic butter', price: 3.75, isAvailable: true
 },
      { category: 'Starters', name: 'Bruschetta', description: 'Tomato, basil, olive oil on toasted bread', price: 4.5, isAvailable: false
 },
      { category: 'Desserts', name: 'Tiramisu', description: 'Coffee-soaked ladyfingers and mascarpone', price: 5.25, isAvailable: false
 },
      { category: 'Desserts', name: 'Panna Cotta', description: 'Vanilla panna cotta with berry sauce', price: 4.75, isAvailable: true
 },
    ],
  },
  {
    ownerEmail: DEMO_EMAILS.owner3,
    name: 'Sushi Corner',

    cuisine: 'Japanese',
    description: 'Fresh sushi, sashimi, and ramen bowls.',
    address: '8 Rainbow St, Sweifieh',
    phone: '0790000003',
    isOpen: false,
    categories: ['Sushi Rolls', 'Sashimi & Nigiri', 'Ramen & Bowls'],
    products: [
      { category: 'Sushi Rolls', name: 'California Roll', description: 'Crab, avocado, cucumber', price: 7.5, isAvailable: true
 },
      { category: 'Sushi Rolls', name: 'Spicy Tuna Roll', description: 'Tuna, spicy mayo, cucumber', price: 8.25, isAvailable: true
 },
      { category: 'Sushi Rolls', name: 'Vegetable Roll', description: 'Avocado, cucumber, pickled radish', price: 6.75, isAvailable: false
 },
      { category: 'Sashimi & Nigiri', name: 'Salmon Nigiri', description: 'Two pieces of salmon nigiri', price: 6.5, isAvailable: true
 },
      { category: 'Sashimi & Nigiri', name: 'Tuna Sashimi', description: 'Fresh tuna sashimi plate', price: 9, isAvailable: true
 },
      { category: 'Ramen & Bowls', name: 'Tonkotsu Ramen', description: 'Pork broth, chashu, soft egg', price: 11, isAvailable: true
 },
      { category: 'Ramen & Bowls', name: 'Miso Soup', description: 'Tofu, wakame, green onion', price: 3.25, isAvailable: false
 },
    ],
  },
];

const ORDER_SEED = [
  {
    restaurantIndex: 0,
    status: 'pending',
    daysAgo: 0,
    address: 'home',
    notes: 'Extra sauce please',
    items: [
      { product: 'Classic Smash Burger', quantity: 2 },
      { product: 'Crispy Fries', quantity: 1 },
    ],
  },
  {
    restaurantIndex: 0,
    status: 'confirmed',
    daysAgo: 1,
    address: 'work',
    items: [
      { product: 'Double Trouble Burger', quantity: 1 },
      { product: 'Vanilla Milkshake', quantity: 1 },
    ],
  },
  {
    restaurantIndex: 1,
    status: 'preparing',
    daysAgo: 2,
    address: 'home',
    items: [
      { product: 'Margherita Pizza', quantity: 1 },
      { product: 'Garlic Bread', quantity: 1 },
    ],
  },
  {
    restaurantIndex: 1,
    status: 'out_for_delivery',
    daysAgo: 4,
    address: 'work',
    items: [
      { product: 'Pepperoni Pizza', quantity: 1 },
      { product: 'Panna Cotta', quantity: 1 },
    ],
  },
  {
    restaurantIndex: 0,
    status: 'delivered',
    daysAgo: 6,
    address: 'home',
    items: [
      { product: 'Classic Smash Burger', quantity: 1 },
      { product: 'Vanilla Milkshake', quantity: 1 },
    ],
  },
  {
    restaurantIndex: 1,
    status: 'cancelled',
    daysAgo: 8,
    address: 'work',
    notes: 'Customer cancelled',
    items: [
      { product: 'BBQ Chicken Pizza', quantity: 1 },
      { product: 'Garlic Bread', quantity: 1 },
    ],
  },
  {
    restaurantIndex: 0,
    status: 'delivered',
    daysAgo: 9,
    address: 'home',
    items: [
      { product: 'Double Trouble Burger', quantity: 1 },
      { product: 'Crispy Fries', quantity: 2 },
    ],
  },
  {
    restaurantIndex: 1,
    status: 'cancelled',
    daysAgo: 10,
    address: 'work',
    items: [{ product: 'Margherita Pizza', quantity: 2 }],
  },
];

function collection(name: CollectionName) {
  return mongoose.connection.collection(name);
}

function emptyCounts(): CountMap {
  return {
    users: 0,
    restaurants: 0,
    categories: 0,
    products: 0,
    addresses: 0,
    orders: 0,
  };
}

function withTimestamps(createdAt: Date) {
  return { createdAt, updatedAt: createdAt };
}

async function removeDemoData(): Promise<CountMap> {
  const users = collection('users');
  const restaurants = collection('restaurants');
  const categories = collection('categories');
  const products = collection('products');
  const addresses = collection('addresses');
  const orders = collection('orders');

  const demoUsers = await users
    .find({ email: { $in: Object.values(DEMO_EMAILS) } })
    .project({ _id: 1 })
    .toArray();
  const demoUserIds = demoUsers.map((user) => user._id);

  const demoRestaurants = await restaurants
    .find({ ownerId: { $in: demoUserIds } })
    .project({ _id: 1 })
    .toArray();
  const demoRestaurantIds = demoRestaurants.map((restaurant) => restaurant._id);

  const counts = emptyCounts();
  counts.orders = (
    await orders.deleteMany({
      $or: [
        { userId: { $in: demoUserIds } },
        { restaurantId: { $in: demoRestaurantIds } },
      ],
    })
  ).deletedCount ?? 0;
  counts.addresses = (
    await addresses.deleteMany({ userId: { $in: demoUserIds } })
  ).deletedCount ?? 0;
  counts.products = (
    await products.deleteMany({ restaurantId: { $in: demoRestaurantIds } })
  ).deletedCount ?? 0;
  counts.categories = (
    await categories.deleteMany({ restaurantId: { $in: demoRestaurantIds } })
  ).deletedCount ?? 0;
  counts.restaurants = (
    await restaurants.deleteMany({ _id: { $in: demoRestaurantIds } })
  ).deletedCount ?? 0;
  counts.users = (await users.deleteMany({ _id: { $in: demoUserIds } })).deletedCount ?? 0;

  return counts;
}

function warnOnUnknownImageKeys() {
  const restaurantNames = new Set(RESTAURANT_SEED.map((restaurant) => restaurant.name));
  for (const key of Object.keys(restaurantImages)) {
    if (!restaurantNames.has(key)) {
      console.warn(`seed-images: restaurantImages key "${key}" does not match a seeded restaurant`);
    }
  }
  const productNames = new Set(
    RESTAURANT_SEED.flatMap((restaurant) => restaurant.products.map((product) => product.name)),
  );
  for (const key of Object.keys(productImages)) {
    if (!productNames.has(key)) {
      console.warn(`seed-images: productImages key "${key}" does not match a seeded product`);
    }
  }
}

async function insertDemoData(): Promise<CountMap> {
  warnOnUnknownImageKeys();
  const users = collection('users');
  const restaurants = collection('restaurants');
  const categories = collection('categories');
  const products = collection('products');
  const addresses = collection('addresses');
  const orders = collection('orders');

  const now = new Date();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const customerId = new mongoose.Types.ObjectId();
  const ownerIds = RESTAURANT_SEED.map(() => new mongoose.Types.ObjectId());
  const restaurantIds = RESTAURANT_SEED.map(() => new mongoose.Types.ObjectId());

  const userDocs = [
    {
      _id: customerId,
      name: 'Demo Customer',
      email: DEMO_EMAILS.customer,
      passwordHash,
      phone: '0500000001',
      role: 'customer',
      ...withTimestamps(now),
    },
    ...RESTAURANT_SEED.map((restaurant, index) => ({
      _id: ownerIds[index],
      name: `Demo Owner ${index + 1}`,
      email: restaurant.ownerEmail,
      passwordHash,
      role: 'owner',
      ...withTimestamps(now),
    })),
  ];
  await users.insertMany(userDocs);

  const restaurantDocs = RESTAURANT_SEED.map((restaurant, index) => {
    const images = restaurantImages[restaurant.name];
    return {
      _id: restaurantIds[index],
      ownerId: ownerIds[index],
      name: restaurant.name,
      description: restaurant.description,
      cuisine: restaurant.cuisine,
      ...(images?.logo ? { logo: images.logo } : {}),
      ...(images?.coverImage ? { coverImage: images.coverImage } : {}),
      address: restaurant.address,
      phone: restaurant.phone,
      isOpen: restaurant.isOpen,
      ...withTimestamps(now),
    };
  });
  await restaurants.insertMany(restaurantDocs);

  const categoryIdByKey = new Map<string, mongoose.Types.ObjectId>();
  const categoryDocs = RESTAURANT_SEED.flatMap((restaurant, restaurantIndex) =>
    restaurant.categories.map((name) => {
      const id = new mongoose.Types.ObjectId();
      categoryIdByKey.set(`${restaurantIndex}:${name}`, id);
      return {
        _id: id,
        restaurantId: restaurantIds[restaurantIndex],
        name,
        ...withTimestamps(now),
      };
    }),
  );
  await categories.insertMany(categoryDocs);

  const productDocs = RESTAURANT_SEED.flatMap((restaurant, restaurantIndex) =>
    restaurant.products.map((product) => ({
      _id: new mongoose.Types.ObjectId(),
      restaurantId: restaurantIds[restaurantIndex],
      categoryId: categoryIdByKey.get(`${restaurantIndex}:${product.category}`),
      name: product.name,
      description: product.description,
      price: product.price,
      ...(productImages[product.name] ? { image: productImages[product.name] } : {}),
      isAvailable: product.isAvailable,
      ...withTimestamps(now),
    })),
  );
  await products.insertMany(productDocs);

  const homeAddressId = new mongoose.Types.ObjectId();
  const workAddressId = new mongoose.Types.ObjectId();
  const addressDocs = [
    {
      _id: homeAddressId,
      userId: customerId,
      label: 'Home',
      city: 'Amman',
      street: 'King Abdullah St',
      details: 'Building 5, floor 2',
      ...withTimestamps(now),
    },
    {
      _id: workAddressId,
      userId: customerId,
      label: 'Work',
      city: 'Amman',
      street: 'Princess Basma St',
      details: 'Al-Rasheed Tower, floor 12',
      ...withTimestamps(now),
    },
  ];
  await addresses.insertMany(addressDocs);

  const productLookup = new Map();
  for (const product of productDocs) {
    productLookup.set(`${product.restaurantId.toString()}:${product.name}`, product);
  }

  const orderDocs = ORDER_SEED.map((orderSeed) => {
    const restaurantId = restaurantIds[orderSeed.restaurantIndex];
    const restaurant = RESTAURANT_SEED[orderSeed.restaurantIndex];
    const createdAt = new Date(now.getTime() - orderSeed.daysAgo * 24 * 60 * 60 * 1000);
    const items = orderSeed.items.map((item) => {
      const product = productLookup.get(`${restaurantId.toString()}:${item.product}`);
      if (!product) {
        throw new Error(`Missing demo product ${item.product}`);
      }
      return {
        _id: new mongoose.Types.ObjectId(),
        productId: product._id,
        productName: product.name,
        quantity: item.quantity,
        priceAtOrder: product.price,
      };
    });
    const total = Math.round(
      items.reduce((sum, item) => sum + item.priceAtOrder * item.quantity, 0) * 100,
    ) / 100;
    const addressDoc = orderSeed.address === 'home' ? addressDocs[0] : addressDocs[1];

    return {
      _id: new mongoose.Types.ObjectId(),
      userId: customerId,
      restaurantId,
      restaurantName: restaurant.name,
      addressId: orderSeed.address === 'home' ? homeAddressId : workAddressId,
      customerName: 'Demo Customer',
      customerPhone: '0500000001',
      deliveryAddress: {
        label: addressDoc.label,
        city: addressDoc.city,
        street: addressDoc.street,
        details: addressDoc.details,
      },
      status: orderSeed.status,
      paymentMethod: 'cash',
      total,
      ...(orderSeed.notes ? { notes: orderSeed.notes } : {}),
      items,
      ...withTimestamps(createdAt),
    };
  });
  await orders.insertMany(orderDocs);

  return {
    users: userDocs.length,
    restaurants: restaurantDocs.length,
    categories: categoryDocs.length,
    products: productDocs.length,
    addresses: addressDocs.length,
    orders: orderDocs.length,
  };
}

function printReport(removed: CountMap, inserted: CountMap, resetOnly: boolean) {
  console.log('Removed demo data:', JSON.stringify(removed));
  if (resetOnly) {
    console.log('Inserted demo data: none (seed:reset)');
  } else {
    console.log('Inserted demo data:', JSON.stringify(inserted));
  }
}

function printDemoLogins() {
  console.log('\nDemo logins (development only):');
  console.log(`customer: ${DEMO_EMAILS.customer} / ${DEMO_PASSWORD}`);
  console.log(`owner: ${DEMO_EMAILS.owner1} / ${DEMO_PASSWORD}`);
  console.log(`owner: ${DEMO_EMAILS.owner2} / ${DEMO_PASSWORD}`);
  console.log(`owner: ${DEMO_EMAILS.owner3} / ${DEMO_PASSWORD}`);
}

function safeErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const uri = process.env.MONGODB_URI;
  if (!uri) return error.message;
  return error.message.split(uri).join('[redacted]');
}

async function main() {
  const wasProduction = process.env.NODE_ENV === 'production';
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }
  if (wasProduction || process.env.NODE_ENV === 'production') {
    console.error('Refusing to run seed when NODE_ENV=production');
    process.exit(1);
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set');
    process.exit(1);
  }

  const resetOnly = process.argv.includes('--reset');
  await mongoose.connect(uri);
  try {
    const removed = await removeDemoData();
    const inserted = resetOnly ? emptyCounts() : await insertDemoData();
    printReport(removed, inserted, resetOnly);
    if (!resetOnly) {
      printDemoLogins();
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error('Seed failed:', safeErrorMessage(error));
  process.exit(1);
});
