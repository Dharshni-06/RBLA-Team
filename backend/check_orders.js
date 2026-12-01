const connectDB = require('./utils/database/mongoConfig');
const Order = require('./models/Order');
const User = require('./models/user/User');
const Product = require('./models/Product');
const Admin = require('./models/admin');

async function check() {
  await connectDB();
  const orders = await Order.find();
  let missingUser = 0;
  let missingProducts = 0;
  let missingStore = 0;
  let hasStore = 0;
  
  for (const o of orders) {
    if (!o.user && !o.userid) missingUser++;
    if (!o.products || o.products.length === 0) missingProducts++;
    let storeFound = false;
    if (o.store) storeFound = true;
    if (o.products && o.products.some(p => p.store)) storeFound = true;
    if (storeFound) hasStore++;
    else missingStore++;
  }

  console.log(`Total Orders: ${orders.length}`);
  console.log(`Orders missing user/userid: ${missingUser}`);
  console.log(`Orders missing products: ${missingProducts}`);
  console.log(`Orders with store field: ${hasStore}`);
  console.log(`Orders missing store field: ${missingStore}`);
  process.exit(0);
}

check();
