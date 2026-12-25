/**
 * Demo image URLs for `npm run seed` — development/demo data only.
 *
 * Every key must EXACTLY match a seeded name:
 *   - restaurantImages: the restaurant `name` in RESTAURANT_SEED (seed.ts)
 *   - productImages:    the product `name` in RESTAURANT_SEED (seed.ts)
 *
 * How to use:
 *   1. Find an image you are allowed to use (e.g. your own photo or an
 *      appropriately licensed stock photo such as Unsplash/Pexels).
 *   2. Paste the full http(s) URL into the matching empty string.
 *   3. Re-run `npm run seed` — non-empty URLs are stored as
 *      logo / coverImage / image; empty strings are omitted entirely.
 *
 * Keys that do not match a seeded name are ignored with a console warning.
 *
 * Current URLs are Unsplash CDN links (images.unsplash.com) cropped to
 * 800px with ?auto=format&fit=crop&w=800&q=80. Reusing one photo for
 * similar products is intended.
 */

const IMG = {
  burger:
    'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
  pizza:
    'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
  sushi:
    'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=800&q=80',
  fries:
    'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
  salad:
    'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80',
  dessert:
    'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80',
  drinks:
    'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80',
  pasta:
    'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80',
  interior:
    'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=800&q=80',
} as const;

export const restaurantImages: Record<string, { logo: string; coverImage: string }> = {
  'Burger House': { logo: IMG.burger, coverImage: IMG.burger },
  'Napoli Pizza': { logo: IMG.pizza, coverImage: IMG.pizza },
  'Sushi Corner': { logo: IMG.sushi, coverImage: IMG.interior },
};

export const productImages: Record<string, string> = {
  'Classic Smash Burger': IMG.burger,
  'Double Trouble Burger': IMG.burger,
  'Veggie Burger': IMG.salad,
  'Crispy Fries': IMG.fries,
  'Onion Rings': IMG.fries,
  'Vanilla Milkshake': IMG.drinks,
  'Chocolate Shake': IMG.drinks,
  'Margherita Pizza': IMG.pizza,
  'Pepperoni Pizza': IMG.pizza,
  'BBQ Chicken Pizza': IMG.pizza,
  'Garlic Bread': IMG.pasta,
  'Bruschetta': IMG.salad,
  'Tiramisu': IMG.dessert,
  'Panna Cotta': IMG.dessert,
  'California Roll': IMG.sushi,
  'Spicy Tuna Roll': IMG.sushi,
  'Vegetable Roll': IMG.sushi,
  'Salmon Nigiri': IMG.sushi,
  'Tuna Sashimi': IMG.sushi,
  'Tonkotsu Ramen': IMG.pasta,
  'Miso Soup': IMG.drinks,
};
