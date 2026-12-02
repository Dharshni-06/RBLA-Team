const mongoose = require('mongoose');
const connectDB = require('../utils/database/mongoConfig');
const Category = require('../models/category');
const Product = require('../models/Product');
const Order = require('../models/Order');

const CATEGORY_GST_RATES = {
  'bedsheets': { rate: 5, hsn: '6302' },
  'cupcoasters': { rate: 12, hsn: '4421' },
  'cupcoaster': { rate: 12, hsn: '4421' },
  'towels': { rate: 5, hsn: '6302' },
  'bags': { rate: 12, hsn: '4202' },
  'napkins': { rate: 5, hsn: '4818' },
  'paperfiles': { rate: 12, hsn: '4820' },
  'bamboo': { rate: 5, hsn: '4421' }
};

const getStoreForCategoryName = (categoryName) => {
  if (!categoryName) return 'entrepreneur 1';
  const name = categoryName.toLowerCase().trim();
  if (name.includes('towel') || name.includes('bag')) {
    return 'entrepreneur 2';
  }
  if (name.includes('napkin') || name.includes('paperfile')) {
    return 'entrepreneur 3';
  }
  if (name.includes('bedsheet') || name.includes('cupcoaster') || name.includes('cupcoasster')) {
    return 'entrepreneur 1';
  }
  return 'entrepreneur 1';
};

const round = (val) => Math.round((val + Number.EPSILON) * 100) / 100;

async function runMigration() {
  await connectDB();
  console.log('--- Starting GST and Store Data Migration ---');

  // 1. Update Categories
  const categories = await Category.find();
  console.log(`Found ${categories.length} categories.`);
  for (const cat of categories) {
    const key = cat.name.toLowerCase().trim();
    const config = CATEGORY_GST_RATES[key] || { rate: 5, hsn: '5208' };
    cat.gstRate = config.rate;
    cat.hsnCode = config.hsn;
    await cat.save();
    console.log(`Updated Category "${cat.name}": GST ${cat.gstRate}%, HSN ${cat.hsnCode}`);
  }

  // 2. Update Products
  const products = await Product.find().populate('category');
  console.log(`Found ${products.length} products.`);
  for (const p of products) {
    if (!p.gstRate) {
      p.gstRate = p.category?.gstRate || 5;
    }
    if (!p.hsnCode) {
      p.hsnCode = p.category?.hsnCode || '5208';
    }
    if (p.isTaxInclusive === undefined) {
      p.isTaxInclusive = false;
    }
    if (!p.store) {
      p.store = getStoreForCategoryName(p.category?.name);
    }
    await p.save();
  }
  console.log(`Updated products with GST and store metadata.`);

  // 3. Update Orders
  const orders = await Order.find();
  console.log(`Found ${orders.length} orders to inspect.`);

  const sellerState = 'Tamil Nadu';
  let migratedCount = 0;

  for (const order of orders) {
    // Populate products to get store and GST
    const orderStores = new Set();
    const buyerState = order.shippingAddress?.state || order.billingAddress?.state || 'Tamil Nadu';
    const isInterState = buyerState.trim().toLowerCase() !== sellerState.toLowerCase();

    // Fix products array
    if (order.products && order.products.length > 0) {
      for (const item of order.products) {
        let pDoc = null;
        if (item.product) {
          try {
            pDoc = await Product.findById(item.product);
          } catch (e) {}
        }

        const storeName = item.store || pDoc?.store || 'entrepreneur 1';
        item.store = storeName;
        orderStores.add(storeName);

        const gstRate = item.gstRate || pDoc?.gstRate || 5;
        item.gstRate = gstRate;
        item.hsnCode = item.hsnCode || pDoc?.hsnCode || '5208';

        const qty = item.quantity || 1;
        const price = item.price || pDoc?.new_price || 0;
        const taxable = round(price * qty);
        item.taxableAmount = taxable;

        const gstAmt = round(taxable * (gstRate / 100));
        item.totalGst = gstAmt;

        if (isInterState) {
          item.igst = gstAmt;
          item.cgst = 0;
          item.sgst = 0;
        } else {
          item.igst = 0;
          item.cgst = round(gstAmt / 2);
          item.sgst = round(gstAmt - item.cgst);
        }
        item.totalWithTax = round(taxable + gstAmt);
      }
    }

    // Fix items array
    if (order.items && order.items.length > 0) {
      for (const item of order.items) {
        let pDoc = null;
        if (item.productid && mongoose.isValidObjectId(item.productid)) {
          try {
            pDoc = await Product.findById(item.productid);
          } catch (e) {}
        }

        const storeName = item.store || pDoc?.store || 'entrepreneur 1';
        item.store = storeName;
        orderStores.add(storeName);

        const gstRate = item.gstRate || pDoc?.gstRate || 5;
        item.gstRate = gstRate;
        item.hsnCode = item.hsnCode || pDoc?.hsnCode || '5208';

        const qty = item.quantity || 1;
        const price = item.price || pDoc?.new_price || 0;
        const taxable = round(price * qty);
        item.taxableAmount = taxable;

        const gstAmt = round(taxable * (gstRate / 100));
        item.totalGst = gstAmt;

        if (isInterState) {
          item.igst = gstAmt;
          item.cgst = 0;
          item.sgst = 0;
        } else {
          item.igst = 0;
          item.cgst = round(gstAmt / 2);
          item.sgst = round(gstAmt - item.cgst);
        }
        item.totalWithTax = round(taxable + gstAmt);
      }
    }

    // Stores array
    const storeList = Array.from(orderStores);
    order.stores = storeList.length > 0 ? storeList : ['entrepreneur 1'];
    order.store = order.store || order.stores[0];

    // Compute order level totals
    const itemsList = (order.products && order.products.length > 0) ? order.products : order.items;
    let orderSubtotal = 0;
    let orderTaxable = 0;
    let orderCgst = 0;
    let orderSgst = 0;
    let orderIgst = 0;
    let orderTotalGst = 0;

    if (itemsList && itemsList.length > 0) {
      itemsList.forEach(it => {
        orderSubtotal += round((it.price || 0) * (it.quantity || 1));
        orderTaxable += it.taxableAmount || 0;
        orderCgst += it.cgst || 0;
        orderSgst += it.sgst || 0;
        orderIgst += it.igst || 0;
        orderTotalGst += it.totalGst || 0;
      });
    } else {
      orderSubtotal = order.totalAmount || order.totalPrice || 0;
      orderTaxable = orderSubtotal;
    }

    order.subtotal = round(orderSubtotal);
    order.taxableAmount = round(orderTaxable);
    order.cgst = round(orderCgst);
    order.sgst = round(orderSgst);
    order.igst = round(orderIgst);
    order.totalGst = round(orderTotalGst);
    order.isInterState = isInterState;
    order.placeOfSupply = buyerState;
    order.sellerState = sellerState;
    order.sellerGstin = process.env.SELLER_GSTIN || '';
    order.shippingFee = order.shippingFee !== undefined ? order.shippingFee : (orderSubtotal > 1199 ? 0 : 75);
    order.platformFee = order.platformFee !== undefined ? order.platformFee : 19;
    order.discount = order.discount || 0;

    if (!order.invoiceNumber) {
      order.invoiceNumber = `INV-${order.orderNumber || order._id.toString().slice(-8).toUpperCase()}`;
    }
    if (!order.invoiceDate) {
      order.invoiceDate = order.orderDate || order.orderedDate || order.createdAt;
    }

    await order.save();
    migratedCount++;
  }

  console.log(`Successfully migrated ${migratedCount} orders with stores and GST snapshots!`);
  process.exit(0);
}

runMigration().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
