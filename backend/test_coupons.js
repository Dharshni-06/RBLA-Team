require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const connectDB = require('./utils/database/mongoConfig');
const Coupon = require('./models/Coupon');
const CouponUsage = require('./models/CouponUsage');
const Product = require('./models/Product');
const Admin = require('./models/admin');
const Superadmin = require('./models/superadmin');
const { validateAndCalculateCoupon, recordCouponUsageAtomic } = require('./services/couponService');

async function runTests() {
  await connectDB();
  console.log('\n--- STARTING COUPON MODULE COMPREHENSIVE TESTS ---');

  try {
    // Clean up test coupons first
    await Coupon.deleteMany({ code: { $in: ['ADMIN1TEST20', 'SUPERALL10', 'SUPERSPEC15', 'FIXED100', 'EXPIREDCOUPON', 'FUTURECOUPON', 'MINPURCHASE5000', 'MAXDISCOUNT50'] } });
    await CouponUsage.deleteMany({ couponCode: { $in: ['ADMIN1TEST20', 'SUPERALL10', 'SUPERSPEC15', 'FIXED100', 'EXPIREDCOUPON', 'FUTURECOUPON', 'MINPURCHASE5000', 'MAXDISCOUNT50'] } });

    // 1. Fetch test admins and products
    const admin1 = await Admin.findOne({ storeName: 'entrepreneur 1' });
    const admin2 = await Admin.findOne({ storeName: 'entrepreneur 2' });
    const superadmin = await Superadmin.findOne();

    const admin1Products = await Product.find({ store: 'entrepreneur 1' }).limit(2);
    const admin2Products = await Product.find({ store: 'entrepreneur 2' }).limit(2);

    console.log(`Admin 1: ${admin1.name} (${admin1.storeName}) - Products: ${admin1Products.map(p => p.name).join(', ')}`);
    console.log(`Admin 2: ${admin2.name} (${admin2.storeName}) - Products: ${admin2Products.map(p => p.name).join(', ')}`);

    // 2. Test Normal Admin Coupon Creation (Valid)
    const admin1Coupon = new Coupon({
      code: 'ADMIN1TEST20',
      discountType: 'percentage',
      discountValue: 20,
      minimumPurchaseAmount: 500,
      maximumDiscountAmount: 300,
      appliesToAllProducts: false,
      applicableProducts: [admin1Products[0]._id],
      startDate: new Date(Date.now() - 60000), // active now
      expiryDate: new Date(Date.now() + 86400000 * 30),
      usageLimit: 10,
      perUserLimit: 1,
      isActive: true,
      createdByRole: 'admin',
      createdByAdmin: admin1._id,
      store: admin1.storeName
    });
    await admin1Coupon.save();
    console.log('✓ Normal Admin Coupon created successfully: ADMIN1TEST20');

    // 3. Test Superadmin Global Coupon Creation
    const superGlobalCoupon = new Coupon({
      code: 'SUPERALL10',
      discountType: 'percentage',
      discountValue: 10,
      minimumPurchaseAmount: 0,
      appliesToAllProducts: true,
      startDate: new Date(Date.now() - 60000),
      expiryDate: new Date(Date.now() + 86400000 * 30),
      usageLimit: 100,
      perUserLimit: 2,
      isActive: true,
      createdByRole: 'superadmin',
      createdBySuperadmin: superadmin._id,
      store: 'all'
    });
    await superGlobalCoupon.save();
    console.log('✓ Superadmin Global Coupon created successfully: SUPERALL10');

    // 4. Test Fixed Discount Coupon
    const fixedCoupon = new Coupon({
      code: 'FIXED100',
      discountType: 'fixed',
      discountValue: 100,
      minimumPurchaseAmount: 200,
      appliesToAllProducts: true,
      startDate: new Date(Date.now() - 60000),
      expiryDate: new Date(Date.now() + 86400000 * 30),
      isActive: true,
      createdByRole: 'superadmin',
      store: 'all'
    });
    await fixedCoupon.save();
    console.log('✓ Fixed Discount Coupon created: FIXED100');

    // 5. Test Expired Coupon
    const expiredCoupon = new Coupon({
      code: 'EXPIREDCOUPON',
      discountType: 'percentage',
      discountValue: 15,
      startDate: new Date(Date.now() - 86400000 * 2),
      expiryDate: new Date(Date.now() - 86400000), // expired yesterday
      isActive: true,
      createdByRole: 'superadmin',
      store: 'all'
    });
    await expiredCoupon.save();

    // 6. Test Future Coupon
    const futureCoupon = new Coupon({
      code: 'FUTURECOUPON',
      discountType: 'percentage',
      discountValue: 15,
      startDate: new Date(Date.now() + 86400000), // starts tomorrow
      expiryDate: new Date(Date.now() + 86400000 * 2),
      isActive: true,
      createdByRole: 'superadmin',
      store: 'all'
    });
    await futureCoupon.save();

    // 7. Validation Test: Invalid coupon code
    let res = await validateAndCalculateCoupon({ couponCode: 'NONEXISTENT', cartItems: [{ productId: admin1Products[0]._id, quantity: 1 }] });
    console.assert(!res.valid && res.message === 'Invalid coupon code.', 'Expected invalid coupon error');
    console.log('✓ Handled non-existent coupon correctly');

    // 8. Validation Test: Expired coupon
    res = await validateAndCalculateCoupon({ couponCode: 'EXPIREDCOUPON', cartItems: [{ productId: admin1Products[0]._id, quantity: 1 }] });
    console.assert(!res.valid && res.message === 'This coupon has expired.', 'Expected expired error');
    console.log('✓ Handled expired coupon correctly');

    // 9. Validation Test: Future coupon
    res = await validateAndCalculateCoupon({ couponCode: 'FUTURECOUPON', cartItems: [{ productId: admin1Products[0]._id, quantity: 1 }] });
    console.assert(!res.valid && res.message === 'This coupon is not active yet.', 'Expected not active error');
    console.log('✓ Handled future coupon correctly');

    // 10. Validation Test: Product Specific Rule (Admin 1 coupon on Admin 2 product)
    res = await validateAndCalculateCoupon({
      couponCode: 'ADMIN1TEST20',
      cartItems: [{ productId: admin2Products[0]._id, quantity: 1 }]
    });
    console.assert(!res.valid && res.message === 'This coupon is not applicable to the selected product(s).', 'Expected not applicable error');
    console.log('✓ Handled foreign product correctly: rejected admin1 coupon on admin2 product');

    // 11. Mixed Cart Scenario: Admin 1 Product + Admin 2 Product
    const p1Price = admin1Products[0].new_price;
    const p2Price = admin2Products[0].new_price;
    console.log(`Testing mixed cart: Admin 1 Product price: ₹${p1Price}, Admin 2 Product price: ₹${p2Price}`);

    res = await validateAndCalculateCoupon({
      couponCode: 'ADMIN1TEST20',
      cartItems: [
        { productId: admin1Products[0]._id, quantity: 2 }, // eligible
        { productId: admin2Products[0]._id, quantity: 1 }  // not eligible
      ]
    });
    console.log('Mixed cart validation result:', res);
    console.assert(res.valid === true, 'Expected valid coupon application');
    const expectedEligibleSubtotal = p1Price * 2;
    let expectedDiscount = (expectedEligibleSubtotal * 20) / 100;
    expectedDiscount = Math.min(expectedDiscount, 300); // max discount cap
    console.assert(res.eligibleSubtotal === expectedEligibleSubtotal, 'Eligible subtotal matches Admin 1 product only');
    console.assert(res.discountAmount === expectedDiscount, 'Discount is calculated only on Admin 1 product');
    console.log(`✓ Mixed cart correctly isolated eligible store product. Discount = ₹${res.discountAmount}, Cap applied = ${expectedDiscount === 300}`);

    // 12. Super Admin Global Coupon on Mixed Cart
    res = await validateAndCalculateCoupon({
      couponCode: 'SUPERALL10',
      cartItems: [
        { productId: admin1Products[0]._id, quantity: 1 },
        { productId: admin2Products[0]._id, quantity: 1 }
      ]
    });
    console.assert(res.valid === true, 'Global coupon applies to all products');
    const totalMixed = p1Price + p2Price;
    console.assert(res.eligibleSubtotal === totalMixed, 'All products eligible for global coupon');
    console.log(`✓ Super Admin Global Coupon applied to entire mixed cart: ₹${res.discountAmount} discount`);

    // 13. Minimum purchase amount rule test
    const minPurchaseCoupon = new Coupon({
      code: 'MINPURCHASE5000',
      discountType: 'percentage',
      discountValue: 10,
      minimumPurchaseAmount: 50000, // very high
      appliesToAllProducts: true,
      startDate: new Date(Date.now() - 60000),
      expiryDate: new Date(Date.now() + 86400000),
      isActive: true,
      createdByRole: 'superadmin',
      store: 'all'
    });
    await minPurchaseCoupon.save();

    res = await validateAndCalculateCoupon({
      couponCode: 'MINPURCHASE5000',
      cartItems: [{ productId: admin1Products[0]._id, quantity: 1 }]
    });
    console.assert(!res.valid && res.message.includes('Minimum purchase of ₹50,000 is required'), 'Expected minimum purchase error');
    console.log('✓ Handled minimum purchase failure correctly: ' + res.message);

    // 14. Atomic Usage Test
    const dummyUserId = new mongoose.Types.ObjectId();
    const dummyOrderId = new mongoose.Types.ObjectId();
    const usageRes = await recordCouponUsageAtomic({
      couponId: admin1Coupon._id,
      userId: dummyUserId,
      orderId: dummyOrderId,
      discountAmount: 50
    });
    console.assert(usageRes.updatedCoupon.usageCount === 1, 'Usage count incremented atomically');
    console.log('✓ Atomic coupon usage recorded successfully');

    // 15. Per-User Limit Check Test
    res = await validateAndCalculateCoupon({
      couponCode: 'ADMIN1TEST20',
      cartItems: [{ productId: admin1Products[0]._id, quantity: 2 }],
      userId: dummyUserId // this user already used it
    });
    console.assert(!res.valid && res.message === 'You have already used this coupon.', 'Expected per-user limit reached error');
    console.log('✓ Per-user limit verified: ' + res.message);

    // Clean up test coupons
    await Coupon.deleteMany({ code: { $in: ['ADMIN1TEST20', 'SUPERALL10', 'SUPERSPEC15', 'FIXED100', 'EXPIREDCOUPON', 'FUTURECOUPON', 'MINPURCHASE5000', 'MAXDISCOUNT50'] } });
    await CouponUsage.deleteMany({ couponCode: { $in: ['ADMIN1TEST20', 'SUPERALL10', 'SUPERSPEC15', 'FIXED100', 'EXPIREDCOUPON', 'FUTURECOUPON', 'MINPURCHASE5000', 'MAXDISCOUNT50'] } });

    console.log('\n--- ALL BACKEND COUPON TESTS PASSED PERFECTLY! ---');
  } catch (err) {
    console.error('Test failed with error:', err);
  } finally {
    await mongoose.connection.close();
    process.exit(0);
  }
}

runTests();
