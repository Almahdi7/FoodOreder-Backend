import { existsSync } from 'node:fs';
import mongoose from 'mongoose';

const BASE_URL = 'http://localhost:4000/api/v1';
const RUN_ID = Date.now();
const PASSWORD = 'password123';

let passed = 0;
let failed = 0;
const failureNames: string[] = [];

const created: Record<'users' | 'restaurants' | 'categories' | 'products' | 'addresses' | 'orders', string[]> = {
  users: [],
  restaurants: [],
  categories: [],
  products: [],
  addresses: [],
  orders: [],
};

type ApiOptions = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

type ApiResponse = {
  status: number;
  body: any;
};

function pass(name: string) {
  passed += 1;
  console.log(`PASS ${name}`);
}

function fail(name: string) {
  failed += 1;
  failureNames.push(name);
  console.log(`FAIL ${name}`);
}

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) {
    pass(name);
  } else {
    const suffix = detail === undefined ? '' : ` — ${JSON.stringify(detail)}`;
    fail(`${name}${suffix}`);
  }
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null;
}

function findForbiddenFields(value: unknown, path = 'body'): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => findForbiddenFields(item, `${path}[${index}]`));
  }
  if (!isRecord(value)) return [];

  const found: string[] = [];
  for (const [key, child] of Object.entries(value)) {
    const childPath = `${path}.${key}`;
    if (key === '_id' || key === '__v' || key === 'passwordHash' || key === 'updatedAt') {
      found.push(childPath);
    }
    found.push(...findForbiddenFields(child, childPath));
  }
  return found;
}

async function api(label: string, path: string, options: ApiOptions = {}): Promise<ApiResponse> {
  const response = await fetch(`${BASE_URL}${path}`, options);
  const text = await response.text();
  let body: any = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  const forbidden = findForbiddenFields(body);
  if (forbidden.length > 0) {
    fail(`${label}: response contains forbidden fields (${forbidden.join(', ')})`);
  }

  return { status: response.status, body };
}

function jsonHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function track(collection: keyof typeof created, id: string | undefined) {
  if (id) created[collection].push(id);
}

async function registerUser(name: string, role: string) {
  const email = `smoke-${RUN_ID}-${name}@example.com`;
  const response = await api(`register ${name}`, '/auth/register', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      name: `Smoke ${name}`,
      email,
      password: PASSWORD,
      role,
    }),
  });
  track('users', response.body?.user?.id);
  return { email, response, token: response.body?.token, user: response.body?.user };
}

async function postOrder(token: string, body: unknown, label: string) {
  const response = await api(label, '/orders', {
    method: 'POST',
    headers: jsonHeaders(token),
    body: JSON.stringify(body),
  });
  track('orders', response.body?.id);
  return response;
}

async function patchOrderStatus(label: string, orderId: string, token: string, status: string) {
  const response = await api(label, `/owner/orders/${orderId}/status`, {
    method: 'PATCH',
    headers: jsonHeaders(token),
    body: JSON.stringify({ status }),
  });
  check(label, response.status === 200 && response.body?.status === status, {
    status: response.status,
    orderStatus: response.body?.status,
  });
  return response;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runSmoke() {
  const customer = await registerUser('customer', 'customer');
  const owner1 = await registerUser('owner1', 'owner');
  const owner2 = await registerUser('owner2', 'owner');
  const customer2 = await registerUser('customer2', 'customer');

  check('register customer returns 201 and token', customer.response.status === 201 && !!customer.token && !!customer.user?.id);
  check('register owner returns 201 and token', owner1.response.status === 201 && !!owner1.token && !!owner1.user?.id);
  check('register second owner returns 201 and token', owner2.response.status === 201 && !!owner2.token && !!owner2.user?.id);
  check('register second customer returns 201 and token', customer2.response.status === 201 && !!customer2.token && !!customer2.user?.id);

  const duplicate = await api('duplicate email register', '/auth/register', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      name: 'Smoke customer',
      email: customer.email,
      password: PASSWORD,
      role: 'customer',
    }),
  });
  check(
    'duplicate email returns 409 contract message',
    duplicate.status === 409 &&
      duplicate.body?.error?.message === 'Email is already in use' &&
      duplicate.body?.error?.details?.email === 'Already registered',
    duplicate.body,
  );

  const registerRaceBody = JSON.stringify({
    name: 'Smoke register race',
    email: `smoke-${RUN_ID}-register-race@example.com`,
    password: PASSWORD,
    role: 'customer',
  });
  const registerRace = await Promise.all([
    api('parallel register race A', '/auth/register', {
      method: 'POST',
      headers: jsonHeaders(),
      body: registerRaceBody,
    }),
    api('parallel register race B', '/auth/register', {
      method: 'POST',
      headers: jsonHeaders(),
      body: registerRaceBody,
    }),
  ]);
  for (const response of registerRace) {
    track('users', response.body?.user?.id);
  }
  const registerRaceStatuses = registerRace.map((response) => response.status).sort((a, b) => a - b);
  const registerRaceCreated = registerRace.find((response) => response.status === 201);
  const registerRaceConflict = registerRace.find((response) => response.status === 409);
  check(
    'parallel register same email yields one 201 one 409',
    registerRaceStatuses.join(',') === '201,409' &&
      !!registerRaceCreated?.body?.token &&
      !!registerRaceCreated?.body?.user?.id &&
      registerRaceConflict?.body?.error?.message === 'Email is already in use' &&
      registerRaceConflict?.body?.error?.details?.email === 'Already registered',
    { statuses: registerRaceStatuses, conflict: registerRaceConflict?.body },
  );

  const adminRole = await api('admin self-register rejected', '/auth/register', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      name: 'Smoke admin',
      email: `smoke-${RUN_ID}-admin@example.com`,
      password: PASSWORD,
      role: 'admin',
    }),
  });
  check('register role admin returns 400', adminRole.status === 400, adminRole.body);

  const invalidRegister = await api('invalid register body', '/auth/register', {
    method: 'POST',
    headers: jsonHeaders(),
    body: '{}',
  });
  const invalidDetails = invalidRegister.body?.error?.details;
  check(
    'invalid register body returns per-field details',
    invalidRegister.status === 400 &&
      isRecord(invalidDetails) &&
      Object.keys(invalidDetails).length >= 3 &&
      !!invalidDetails.email,
    invalidRegister.body,
  );

  const login = await api('login customer', '/auth/login', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ email: customer.email, password: PASSWORD }),
  });
  check('login returns 200 and token', login.status === 200 && !!login.body?.token && login.body?.user?.id === customer.user?.id, login.body);

  const wrongPassword = await api('login wrong password', '/auth/login', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ email: customer.email, password: 'wrong-password' }),
  });
  const unknownEmail = await api('login unknown email', '/auth/login', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ email: `smoke-${RUN_ID}-missing@example.com`, password: PASSWORD }),
  });
  check('wrong password returns 401', wrongPassword.status === 401, wrongPassword.body);
  check('unknown email returns 401', unknownEmail.status === 401, unknownEmail.body);
  check(
    'wrong password and unknown email use identical message',
    wrongPassword.body?.error?.message === 'Invalid email or password' &&
      unknownEmail.body?.error?.message === wrongPassword.body?.error?.message,
    { wrong: wrongPassword.body?.error?.message, unknown: unknownEmail.body?.error?.message },
  );

  const meNoToken = await api('auth me without token', '/auth/me');
  const meGarbage = await api('auth me garbage token', '/auth/me', { headers: jsonHeaders('garbage') });
  const me = await api('auth me valid token', '/auth/me', { headers: jsonHeaders(customer.token) });
  check('auth me without token returns 401', meNoToken.status === 401, meNoToken.body);
  check('auth me garbage token returns 401', meGarbage.status === 401, meGarbage.body);
  check('auth me valid token returns 200', me.status === 200 && me.body?.id === customer.user?.id, me.body);

  const patchName = await api('patch auth name', '/auth/me', {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ name: 'Smoke Customer Updated' }),
  });
  check('PATCH /auth/me updates name', patchName.status === 200 && patchName.body?.name === 'Smoke Customer Updated', patchName.body);

  await api('set phone before clear', '/auth/me', {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ phone: '+10000000000' }),
  });
  await api('clear phone with empty string', '/auth/me', {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ phone: '' }),
  });
  const meAfterPhone = await api('auth me after phone clear', '/auth/me', { headers: jsonHeaders(customer.token) });
  check('PATCH phone empty string clears phone', meAfterPhone.body?.phone === undefined, meAfterPhone.body?.phone);

  const patchRole = await api('patch auth role rejected', '/auth/me', {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ role: 'admin' }),
  });
  const patchEmpty = await api('patch auth empty body', '/auth/me', {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
    body: '{}',
  });
  check('PATCH /auth/me rejects role field', patchRole.status === 400, patchRole.body);
  check('PATCH /auth/me empty body returns 400', patchEmpty.status === 400, patchEmpty.body);

  const coverImageUrl = 'https://example.com/smoke-cover.jpg';
  const restaurant1Response = await api('owner creates restaurant', '/restaurants', {
    method: 'POST',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({
      name: `Smoke Test Restaurant ${RUN_ID}`,
      description: 'Smoke test restaurant',
      cuisine: 'Smoke',
      address: '1 Smoke Street',
      phone: '0000000000',
      coverImage: coverImageUrl,
    }),
  });
  track('restaurants', restaurant1Response.body?.id);
  const restaurant1 = restaurant1Response.body ?? {};
  check('owner creates restaurant', restaurant1Response.status === 201 && !!restaurant1?.id, restaurant1Response.body);

  const secondRestaurant = await api('same owner second restaurant', '/restaurants', {
    method: 'POST',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ name: `Smoke Test Restaurant ${RUN_ID} Second`, address: '2 Smoke Street' }),
  });
  check('same owner cannot create second restaurant', secondRestaurant.status === 409, secondRestaurant.body);

  const customerRestaurant = await api('customer cannot create restaurant', '/restaurants', {
    method: 'POST',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ name: `Smoke Test Restaurant ${RUN_ID} Customer`, address: '3 Smoke Street' }),
  });
  check('customer cannot create restaurant', customerRestaurant.status === 403, customerRestaurant.body);

  const restaurantSearch = await api(
    'public restaurant search',
    `/restaurants?search=${encodeURIComponent(restaurant1.name)}`,
  );
  check(
    'restaurant list is paginated and search works',
    restaurantSearch.status === 200 &&
      Array.isArray(restaurantSearch.body?.data) &&
      isRecord(restaurantSearch.body?.meta) &&
      restaurantSearch.body.data.some((item: any) => item.id === restaurant1.id),
    restaurantSearch.body,
  );

  const restaurantDetail = await api('restaurant detail', `/restaurants/${restaurant1.id}`);
  check('restaurant detail returns restaurant', restaurantDetail.status === 200 && restaurantDetail.body?.id === restaurant1.id, restaurantDetail.body);
  check('restaurant detail returns coverImage', restaurantDetail.body?.coverImage === coverImageUrl, restaurantDetail.body);

  const ownerRestaurant = await api('owner gets own restaurant', '/owner/restaurant', { headers: jsonHeaders(owner1.token) });
  const ownerRestaurantNoToken = await api('owner restaurant without token', '/owner/restaurant');
  const ownerRestaurantCustomer = await api('customer gets owner restaurant', '/owner/restaurant', { headers: jsonHeaders(customer.token) });
  const ownerRestaurantMissing = await api('owner without restaurant', '/owner/restaurant', { headers: jsonHeaders(owner2.token) });
  check('owner restaurant endpoint returns own restaurant', ownerRestaurant.status === 200 && ownerRestaurant.body?.id === restaurant1.id, ownerRestaurant.body);
  check('owner restaurant returns coverImage', ownerRestaurant.body?.coverImage === coverImageUrl, ownerRestaurant.body);
  check('owner restaurant without token returns 401', ownerRestaurantNoToken.status === 401, ownerRestaurantNoToken.body);
  check('customer cannot get owner restaurant', ownerRestaurantCustomer.status === 403, ownerRestaurantCustomer.body);
  check(
    'owner without restaurant gets 404',
    ownerRestaurantMissing.status === 404 && ownerRestaurantMissing.body?.error?.message === 'You have not created a restaurant yet',
    ownerRestaurantMissing.body,
  );

  const invalidCoverImage = await api('invalid coverImage url', `/restaurants/${restaurant1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ coverImage: 'not-a-url' }),
  });
  check(
    'invalid coverImage returns 400 with details',
    invalidCoverImage.status === 400 && invalidCoverImage.body?.error?.details?.coverImage !== undefined,
    invalidCoverImage.body,
  );

  const clearCoverImage = await api('clear coverImage', `/restaurants/${restaurant1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ coverImage: '' }),
  });
  check(
    'PATCH coverImage empty string clears it',
    clearCoverImage.status === 200 && clearCoverImage.body?.coverImage === undefined,
    clearCoverImage.body,
  );
  const detailAfterCoverClear = await api('restaurant detail after cover clear', `/restaurants/${restaurant1.id}`);
  check(
    'coverImage omitted from detail after clear',
    detailAfterCoverClear.status === 200 && detailAfterCoverClear.body?.coverImage === undefined,
    detailAfterCoverClear.body,
  );

  const closeRestaurant = await api('owner closes restaurant', `/restaurants/${restaurant1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ isOpen: false }),
  });
  check('owner toggles restaurant isOpen false', closeRestaurant.status === 200 && closeRestaurant.body?.isOpen === false, closeRestaurant.body);

  const secondOwnerUpdate = await api('second owner cannot update restaurant', `/restaurants/${restaurant1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(owner2.token),
    body: JSON.stringify({ name: 'Should not work' }),
  });
  check('second owner cannot update restaurant', secondOwnerUpdate.status === 403 || secondOwnerUpdate.status === 404, secondOwnerUpdate.body);

  const restaurant2Response = await api('second owner creates restaurant', '/restaurants', {
    method: 'POST',
    headers: jsonHeaders(owner2.token),
    body: JSON.stringify({
      name: `Smoke Test Restaurant ${RUN_ID} B`,
      description: 'Second smoke restaurant',
      cuisine: 'Smoke',
      address: '4 Smoke Street',
    }),
  });
  track('restaurants', restaurant2Response.body?.id);
  const restaurant2 = restaurant2Response.body ?? {};
  check('second owner creates restaurant', restaurant2Response.status === 201 && !!restaurant2?.id, restaurant2Response.body);

  const ownerRace = await registerUser('owner-race', 'owner');
  const restaurantRace = await Promise.all([
    api('parallel restaurant create A', '/restaurants', {
      method: 'POST',
      headers: jsonHeaders(ownerRace.token),
      body: JSON.stringify({ name: `Smoke Race Restaurant ${RUN_ID} A`, address: 'Race Street A' }),
    }),
    api('parallel restaurant create B', '/restaurants', {
      method: 'POST',
      headers: jsonHeaders(ownerRace.token),
      body: JSON.stringify({ name: `Smoke Race Restaurant ${RUN_ID} B`, address: 'Race Street B' }),
    }),
  ]);
  for (const response of restaurantRace) {
    track('restaurants', response.body?.id);
  }
  const restaurantRaceStatuses = restaurantRace.map((response) => response.status).sort((a, b) => a - b);
  const restaurantRaceCreated = restaurantRace.find((response) => response.status === 201);
  const restaurantRaceConflict = restaurantRace.find((response) => response.status === 409);
  check(
    'parallel restaurant create same owner yields one 201 one 409',
    restaurantRaceStatuses.join(',') === '201,409' &&
      !!restaurantRaceCreated?.body?.id &&
      restaurantRaceConflict?.body?.error?.message === 'You already have a restaurant',
    { statuses: restaurantRaceStatuses, conflict: restaurantRaceConflict?.body },
  );

  const category2Response = await api('second owner creates category', '/categories', {
    method: 'POST',
    headers: jsonHeaders(owner2.token),
    body: JSON.stringify({ name: 'Other Category' }),
  });
  track('categories', category2Response.body?.id);
  const category2 = category2Response.body ?? {};
  check('second owner creates category', category2Response.status === 201 && !!category2?.id, category2Response.body);

  const productOtherResponse = await api('second owner creates product', '/products', {
    method: 'POST',
    headers: jsonHeaders(owner2.token),
    body: JSON.stringify({ categoryId: category2.id, name: 'Other Product', price: 7 }),
  });
  track('products', productOtherResponse.body?.id);
  const productOther = productOtherResponse.body ?? {};
  check('second owner creates product', productOtherResponse.status === 201 && !!productOther?.id, productOtherResponse.body);

  const categoryResponse = await api('owner creates category', '/categories', {
    method: 'POST',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ name: 'Smoke Mains' }),
  });
  track('categories', categoryResponse.body?.id);
  const category = categoryResponse.body ?? {};
  check('owner creates category', categoryResponse.status === 201 && !!category?.id, categoryResponse.body);

  const product1Response = await api('owner creates product 1', '/products', {
    method: 'POST',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ categoryId: category.id, name: 'Smoke Burger', description: 'Smoke burger', price: 10.5 }),
  });
  track('products', product1Response.body?.id);
  const product1 = product1Response.body ?? {};
  check('owner creates product 1', product1Response.status === 201 && !!product1?.id, product1Response.body);

  const product2Response = await api('owner creates product 2', '/products', {
    method: 'POST',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ categoryId: category.id, name: 'Smoke Fries', price: 5.25 }),
  });
  track('products', product2Response.body?.id);
  const product2 = product2Response.body ?? {};
  check('owner creates product 2', product2Response.status === 201 && !!product2?.id, product2Response.body);

  const unavailableProductResponse = await api('owner creates unavailable product', '/products', {
    method: 'POST',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ categoryId: category.id, name: 'Smoke Sold Out', price: 3, isAvailable: false }),
  });
  track('products', unavailableProductResponse.body?.id);
  const unavailableProduct = unavailableProductResponse.body ?? {};
  check('owner creates unavailable product', unavailableProductResponse.status === 201 && unavailableProduct?.isAvailable === false, unavailableProductResponse.body);

  const customerCategory = await api('customer cannot create category', '/categories', {
    method: 'POST',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ name: 'Customer Category' }),
  });
  const customerProduct = await api('customer cannot create product', '/products', {
    method: 'POST',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ categoryId: category.id, name: 'Customer Product', price: 1 }),
  });
  check('customer cannot create category', customerCategory.status === 403, customerCategory.body);
  check('customer cannot create product', customerProduct.status === 403, customerProduct.body);

  const crossRestaurantCategory = await api('product rejects other restaurant category', '/products', {
    method: 'POST',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ categoryId: category2.id, name: 'Bad Product', price: 1 }),
  });
  check('product with other restaurant category is rejected', crossRestaurantCategory.status === 400, crossRestaurantCategory.body);

  const invalidPrice = await api('invalid product price rejected', '/products', {
    method: 'POST',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ categoryId: category.id, name: 'Bad Price', price: -1 }),
  });
  check('negative product price returns 400', invalidPrice.status === 400, invalidPrice.body);

  const zeroPrice = await api('zero product price rejected', '/products', {
    method: 'POST',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ categoryId: category.id, name: 'Zero Price', price: 0 }),
  });
  check('product price 0 returns 400', zeroPrice.status === 400, zeroPrice.body);

  const publicCategories = await api('public restaurant categories', `/restaurants/${restaurant1.id}/categories`);
  check(
    'public categories returns plain array',
    publicCategories.status === 200 && Array.isArray(publicCategories.body) && publicCategories.body.some((item: any) => item.id === category.id),
    publicCategories.body,
  );

  const publicProducts = await api('public restaurant products', `/restaurants/${restaurant1.id}/products`);
  check(
    'public products returns paginated data',
    publicProducts.status === 200 && Array.isArray(publicProducts.body?.data) && isRecord(publicProducts.body?.meta) && publicProducts.body.data.some((item: any) => item.id === product1.id),
    publicProducts.body,
  );

  const deleteCategoryWithProducts = await api('delete category with products', `/categories/${category.id}`, {
    method: 'DELETE',
    headers: jsonHeaders(owner1.token),
  });
  check('deleting category with products returns 409', deleteCategoryWithProducts.status === 409, deleteCategoryWithProducts.body);

  const availabilityOff = await api('product availability false', `/products/${product1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ isAvailable: false }),
  });
  const availabilityOn = await api('product availability true', `/products/${product1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ isAvailable: true }),
  });
  check('owner can update product isAvailable false', availabilityOff.status === 200 && availabilityOff.body?.isAvailable === false, availabilityOff.body);
  check('owner can update product isAvailable true', availabilityOn.status === 200 && availabilityOn.body?.isAvailable === true, availabilityOn.body);

  const ownerAddresses = await api('owner uses addresses endpoint', '/addresses', { headers: jsonHeaders(owner1.token) });
  check('owner gets 403 on addresses', ownerAddresses.status === 403, ownerAddresses.body);

  const address1Response = await api('customer creates address', '/addresses', {
    method: 'POST',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ label: 'Home', city: 'Amman', street: 'King Abdullah St', details: 'Smoke address' }),
  });
  track('addresses', address1Response.body?.id);
  const address1 = address1Response.body ?? {};
  check('customer creates address', address1Response.status === 201 && !!address1?.id, address1Response.body);

  const addressList = await api('customer lists addresses', '/addresses', { headers: jsonHeaders(customer.token) });
  check(
    'customer address list is plain array',
    addressList.status === 200 && Array.isArray(addressList.body) && addressList.body.some((item: any) => item.id === address1.id),
    addressList.body,
  );

  const addressUpdate = await api('customer updates address', `/addresses/${address1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ city: 'Zarqa' }),
  });
  check('customer updates own address', addressUpdate.status === 200 && addressUpdate.body?.city === 'Zarqa', addressUpdate.body);

  const setCustomerPhone = await api('set customer phone for order snapshot', '/auth/me', {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ phone: '+962790000001' }),
  });
  check('customer phone set for order snapshot', setCustomerPhone.status === 200 && setCustomerPhone.body?.phone === '+962790000001', setCustomerPhone.body);

  const address2Response = await api('second customer creates address', '/addresses', {
    method: 'POST',
    headers: jsonHeaders(customer2.token),
    body: JSON.stringify({ label: 'Work', city: 'Irbid', street: 'Second Street' }),
  });
  track('addresses', address2Response.body?.id);
  const address2 = address2Response.body ?? {};
  check('second customer creates address', address2Response.status === 201 && !!address2?.id, address2Response.body);

  const addressCrossUpdate = await api('second customer updates first address', `/addresses/${address1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(customer2.token),
    body: JSON.stringify({ city: 'Hack' }),
  });
  const addressCrossDelete = await api('second customer deletes first address', `/addresses/${address1.id}`, {
    method: 'DELETE',
    headers: jsonHeaders(customer2.token),
  });
  const address2List = await api('second customer lists addresses', '/addresses', { headers: jsonHeaders(customer2.token) });
  check('second customer cannot update first address', addressCrossUpdate.status === 403 || addressCrossUpdate.status === 404, addressCrossUpdate.body);
  check('second customer cannot delete first address', addressCrossDelete.status === 403 || addressCrossDelete.status === 404, addressCrossDelete.body);
  check(
    'second customer list excludes first address',
    address2List.status === 200 && Array.isArray(address2List.body) && address2List.body.every((item: any) => item.id !== address1.id),
    address2List.body,
  );

  const closedOrder = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [{ productId: product1.id, quantity: 1 }],
  }, 'closed restaurant order rejected');
  check('closed restaurant order returns 400', closedOrder.status === 400, closedOrder.body);

  const reopenRestaurant = await api('owner reopens restaurant', `/restaurants/${restaurant1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ isOpen: true }),
  });
  check('owner reopens restaurant', reopenRestaurant.status === 200 && reopenRestaurant.body?.isOpen === true, reopenRestaurant.body);

  const order1Response = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    notes: 'Smoke order',
    items: [
      { productId: product1.id, quantity: 2 },
      { productId: product2.id, quantity: 1 },
    ],
  }, 'successful order created');
  const order1 = order1Response.body ?? {};
  check(
    'order is pending with server-calculated total and snapshots',
    order1Response.status === 201 &&
      order1?.status === 'pending' &&
      order1?.total === 26.25 &&
      order1?.restaurantName === restaurant1.name &&
      Array.isArray(order1?.items) &&
      order1.items.length === 2 &&
      order1.items.every((item: any) => typeof item.productName === 'string' && item.priceAtOrder > 0),
    order1Response.body,
  );

  check(
    'order snapshot includes customer and delivery address',
    order1?.customerName === 'Smoke Customer Updated' &&
      order1?.customerPhone === '+962790000001' &&
      isRecord(order1?.deliveryAddress) &&
      order1.deliveryAddress.label === 'Home' &&
      order1.deliveryAddress.city === 'Zarqa' &&
      order1.deliveryAddress.street === 'King Abdullah St' &&
      order1.deliveryAddress.details === 'Smoke address',
    order1Response.body,
  );

  const noPhoneOrderResponse = await postOrder(customer2.token, {
    restaurantId: restaurant1.id,
    addressId: address2.id,
    paymentMethod: 'cash',
    items: [{ productId: product1.id, quantity: 1 }],
  }, 'order without customer phone created');
  const noPhoneOrder = noPhoneOrderResponse.body ?? {};
  check(
    'order without customer phone omits customerPhone',
    noPhoneOrderResponse.status === 201 &&
      noPhoneOrder?.customerName === 'Smoke customer2' &&
      noPhoneOrder?.customerPhone === undefined &&
      isRecord(noPhoneOrder?.deliveryAddress) &&
      noPhoneOrder.deliveryAddress.label === 'Work' &&
      noPhoneOrder.deliveryAddress.city === 'Irbid' &&
      noPhoneOrder.deliveryAddress.street === 'Second Street' &&
      !('details' in noPhoneOrder.deliveryAddress),
    noPhoneOrderResponse.body,
  );

  const addressSnapshotPatch = await api('customer edits address after order', `/addresses/${address1.id}`, {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
    body: JSON.stringify({ city: 'Amman' }),
  });
  check('customer edits address after order', addressSnapshotPatch.status === 200 && addressSnapshotPatch.body?.city === 'Amman', addressSnapshotPatch.body);

  const order1AfterAddressEdit = await api('customer reads order after address edit', `/orders/${order1.id}`, { headers: jsonHeaders(customer.token) });
  const ownerOrder1Detail = await api('owner reads order after address edit', `/owner/orders/${order1.id}`, { headers: jsonHeaders(owner1.token) });
  check(
    'customer order snapshot ignores later address edits',
    order1AfterAddressEdit.status === 200 &&
      order1AfterAddressEdit.body?.customerName === 'Smoke Customer Updated' &&
      order1AfterAddressEdit.body?.customerPhone === '+962790000001' &&
      order1AfterAddressEdit.body?.deliveryAddress?.city === 'Zarqa',
    order1AfterAddressEdit.body,
  );
  check(
    'owner order detail includes same snapshot',
    ownerOrder1Detail.status === 200 &&
      ownerOrder1Detail.body?.customerName === 'Smoke Customer Updated' &&
      ownerOrder1Detail.body?.deliveryAddress?.city === 'Zarqa',
    ownerOrder1Detail.body,
  );

  const duplicateProductOrder = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [
      { productId: product1.id, quantity: 1 },
      { productId: product1.id, quantity: 2 },
    ],
  }, 'duplicate product order rejected');
  const duplicateProductDetails = duplicateProductOrder.body?.error?.details;
  check(
    'duplicate productId order returns 400 with product id',
    duplicateProductOrder.status === 400 &&
      isRecord(duplicateProductDetails) &&
      JSON.stringify(duplicateProductDetails).includes(product1.id),
    duplicateProductOrder.body,
  );

  const clientPriceOrder = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [{ productId: product1.id, quantity: 1, price: 0.01 }],
  }, 'client supplied price order attempt');
  check(
    'client-supplied price cannot affect total',
    clientPriceOrder.status === 400 || (clientPriceOrder.status === 201 && clientPriceOrder.body?.total === 10.5),
    { status: clientPriceOrder.status, total: clientPriceOrder.body?.total },
  );

  const twoRestaurantOrder = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [
      { productId: product1.id, quantity: 1 },
      { productId: productOther.id, quantity: 1 },
    ],
  }, 'items from two restaurants rejected');
  check('items from two restaurants return 400', twoRestaurantOrder.status === 400, twoRestaurantOrder.body);

  const unavailableOrder = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [{ productId: unavailableProduct.id, quantity: 1 }],
  }, 'unavailable product order rejected');
  check('unavailable product order returns 400', unavailableOrder.status === 400, unavailableOrder.body);

  const zeroQuantity = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [{ productId: product1.id, quantity: 0 }],
  }, 'zero quantity order rejected');
  check('quantity zero order returns 400', zeroQuantity.status === 400, zeroQuantity.body);

  const emptyItems = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [],
  }, 'empty items order rejected');
  check('empty items order returns 400', emptyItems.status === 400, emptyItems.body);

  const otherAddressOrder = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address2.id,
    paymentMethod: 'cash',
    items: [{ productId: product1.id, quantity: 1 }],
  }, "another customer's address order rejected");
  check("another customer's address order returns 400", otherAddressOrder.status === 400, otherAddressOrder.body);

  await sleep(10);
  const order2Response = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [{ productId: product1.id, quantity: 1 }],
  }, 'second successful order created');
  const order2 = order2Response.body ?? {};
  check('second order is created pending', order2Response.status === 201 && order2?.status === 'pending' && order2?.total === 10.5, order2Response.body);

  const newestOrders = await api('customer orders newest first', '/orders?page=1&limit=1', { headers: jsonHeaders(customer.token) });
  check(
    'customer order list is newest first and paginated',
    newestOrders.status === 200 &&
      newestOrders.body?.meta?.limit === 1 &&
      newestOrders.body?.meta?.total >= 2 &&
      newestOrders.body?.data?.[0]?.id === order2.id,
    newestOrders.body,
  );

  const pendingOrders = await api('customer pending orders filter', '/orders?status=pending&limit=100', { headers: jsonHeaders(customer.token) });
  check(
    'customer order status filter works',
    pendingOrders.status === 200 &&
      Array.isArray(pendingOrders.body?.data) &&
      pendingOrders.body.data.every((item: any) => item.status === 'pending') &&
      pendingOrders.body.data.some((item: any) => item.id === order1.id) &&
      pendingOrders.body.data.some((item: any) => item.id === order2.id),
    pendingOrders.body,
  );

  const otherCustomerRead = await api('another customer reads order', `/orders/${order1.id}`, { headers: jsonHeaders(customer2.token) });
  check('another customer cannot read order', otherCustomerRead.status === 404, otherCustomerRead.body);

  const cancelOrder = await api('customer cancels pending order', `/orders/${order2.id}/cancel`, {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
  });
  const cancelAgain = await api('customer cancels order again', `/orders/${order2.id}/cancel`, {
    method: 'PATCH',
    headers: jsonHeaders(customer.token),
  });
  check('customer cancels pending order', cancelOrder.status === 200 && cancelOrder.body?.status === 'cancelled', cancelOrder.body);
  check('cancelled order cannot be cancelled again', cancelAgain.status === 400, cancelAgain.body);

  await patchOrderStatus('owner confirms order', order1.id, owner1.token, 'confirmed');
  await patchOrderStatus('owner marks order preparing', order1.id, owner1.token, 'preparing');
  await patchOrderStatus('owner marks order out for delivery', order1.id, owner1.token, 'out_for_delivery');
  await patchOrderStatus('owner marks order delivered', order1.id, owner1.token, 'delivered');

  const invalidAfterDelivered = await api('invalid transition after delivered', `/owner/orders/${order1.id}/status`, {
    method: 'PATCH',
    headers: jsonHeaders(owner1.token),
    body: JSON.stringify({ status: 'confirmed' }),
  });
  check('delivered order rejects further transitions', invalidAfterDelivered.status === 400, invalidAfterDelivered.body);

  const order3Response = await postOrder(customer.token, {
    restaurantId: restaurant1.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [{ productId: product2.id, quantity: 2 }],
  }, 'third order created for owner cancel');
  const order3 = order3Response.body ?? {};
  check('third order is created pending', order3Response.status === 201 && order3?.status === 'pending', order3Response.body);

  await patchOrderStatus('owner confirms third order', order3.id, owner1.token, 'confirmed');
  await patchOrderStatus('owner prepares third order', order3.id, owner1.token, 'preparing');
  await patchOrderStatus('owner dispatches third order', order3.id, owner1.token, 'out_for_delivery');
  await patchOrderStatus('owner cancels out_for_delivery order', order3.id, owner1.token, 'cancelled');

  const otherRestaurantOrderResponse = await postOrder(customer.token, {
    restaurantId: restaurant2.id,
    addressId: address1.id,
    paymentMethod: 'cash',
    items: [{ productId: productOther.id, quantity: 1 }],
  }, 'other restaurant order created');
  const otherRestaurantOrder = otherRestaurantOrderResponse.body ?? {};
  check('other restaurant order is created pending', otherRestaurantOrderResponse.status === 201 && otherRestaurantOrder?.status === 'pending' && otherRestaurantOrder?.total === 7, otherRestaurantOrderResponse.body);

  const deliveredOrders = await api('customer delivered orders filter', '/orders?status=delivered&limit=100', { headers: jsonHeaders(customer.token) });
  check(
    'customer delivered status filter returns only delivered',
    deliveredOrders.status === 200 &&
      Array.isArray(deliveredOrders.body?.data) &&
      deliveredOrders.body.data.every((item: any) => item.status === 'delivered') &&
      deliveredOrders.body.data.some((item: any) => item.id === order1.id),
    deliveredOrders.body,
  );

  const ownerOrders = await api('owner lists restaurant orders', '/owner/orders?limit=100', { headers: jsonHeaders(owner1.token) });
  const ownerOrderIds = Array.isArray(ownerOrders.body?.data) ? ownerOrders.body.data.map((item: any) => item.id) : [];
  check(
    'owner order list contains only own restaurant orders',
    ownerOrders.status === 200 &&
      Array.isArray(ownerOrders.body?.data) &&
      ownerOrders.body.data.every((item: any) => item.restaurantId === restaurant1.id) &&
      [order1.id, order2.id, order3.id].every((id) => ownerOrderIds.includes(id)) &&
      !ownerOrderIds.includes(otherRestaurantOrder.id),
    ownerOrders.body,
  );

  const ownerOrder1 = Array.isArray(ownerOrders.body?.data)
    ? ownerOrders.body.data.find((item: any) => item.id === order1.id)
    : undefined;
  check(
    'owner order list includes customer snapshot',
    isRecord(ownerOrder1?.deliveryAddress) &&
      ownerOrder1.customerName === 'Smoke Customer Updated' &&
      ownerOrder1.customerPhone === '+962790000001' &&
      ownerOrder1.deliveryAddress.city === 'Zarqa',
    ownerOrder1,
  );

  const owner2Orders = await api('second owner lists restaurant orders', '/owner/orders?limit=100', { headers: jsonHeaders(owner2.token) });
  const owner2OrderIds = Array.isArray(owner2Orders.body?.data) ? owner2Orders.body.data.map((item: any) => item.id) : [];
  check(
    'second owner order list contains only their restaurant orders',
    owner2Orders.status === 200 &&
      Array.isArray(owner2Orders.body?.data) &&
      owner2Orders.body.data.every((item: any) => item.restaurantId === restaurant2.id) &&
      owner2OrderIds.includes(otherRestaurantOrder.id),
    owner2Orders.body,
  );

  const deleteAddress = await api('customer deletes address', `/addresses/${address1.id}`, {
    method: 'DELETE',
    headers: jsonHeaders(customer.token),
  });
  check('customer deletes own address', deleteAddress.status === 200, deleteAddress.body);
}

async function cleanup() {
  const counts: Record<keyof typeof created, number> = {
    users: 0,
    restaurants: 0,
    categories: 0,
    products: 0,
    addresses: 0,
    orders: 0,
  };

  for (const [collection, ids] of Object.entries(created) as [keyof typeof created, string[]][]) {
    if (ids.length === 0) continue;
    const objectIds = ids.map((id) => new mongoose.Types.ObjectId(id));
    const result = await mongoose.connection.collection(collection).deleteMany({ _id: { $in: objectIds } });
    counts[collection] = result.deletedCount ?? 0;
  }

  console.log('Cleanup removed per collection:', JSON.stringify(counts));
}

function printSummary() {
  console.log(`\nSmoke summary: ${passed} passed, ${failed} failed`);
  if (failureNames.length > 0) {
    console.log('Failed checks:');
    for (const name of failureNames) console.log(`- ${name}`);
  }
  process.exit(failed > 0 ? 1 : 0);
}

async function main() {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set');
    process.exit(1);
  }

  await mongoose.connect(uri);
  try {
    await runSmoke();
  } finally {
    await cleanup();
    await mongoose.disconnect();
  }
  printSummary();
}

main().catch((error) => {
  fail(`smoke run aborted: ${error instanceof Error ? error.message : String(error)}`);
  printSummary();
});
