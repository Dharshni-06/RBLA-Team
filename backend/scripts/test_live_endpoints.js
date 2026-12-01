const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dns').setServers(['8.8.8.8', '1.1.1.1']);
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { Product, User } = require('../models');

async function testEndpoints() {
    await mongoose.connect(process.env.MONGO_URI);
    const prod = await Product.findOne({});
    const user = await User.findOne({ isVerified: true });
    console.log('Testing with Product:', prod.name, 'Price:', prod.new_price, 'GST:', prod.gstRate, 'ID:', prod._id);
    console.log('Testing with User:', user.email);

    const token = jwt.sign({ email: user.email, _id: user._id }, process.env.JWT_SECRET);

    // Test 1: Calculate summary for intra-state (Tamil Nadu)
    const resIntra = await fetch('http://localhost:5000/api/payment/calculate-summary', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({
            items: [{ product: prod._id, quantity: 2 }],
            shippingState: 'Tamil Nadu',
            shippingFee: 75,
            platformFee: 19
        })
    });
    const intraData = await resIntra.json();
    console.log('\n--- Live Intra-State (TN) Response ---', intraData);

    // Test 2: Calculate summary for inter-state (Karnataka)
    const resInter = await fetch('http://localhost:5000/api/payment/calculate-summary', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({
            items: [{ product: prod._id, quantity: 2 }],
            shippingState: 'Karnataka',
            shippingFee: 75,
            platformFee: 19
        })
    });
    const interData = await resInter.json();
    console.log('\n--- Live Inter-State (KA) Response ---', interData);
    console.log('\n--- Live Inter-State (KA) Response ---');
    console.log('Success:', interData.success);
    console.log('Subtotal:', interData.data?.subtotal);
    console.log('Taxable:', interData.data?.taxableAmount);
    console.log('Total GST:', interData.data?.totalGst);
    console.log('CGST:', interData.data?.cgst, '| SGST:', interData.data?.sgst, '| IGST:', interData.data?.igst);
    console.log('Is Inter-State:', interData.data?.isInterState);
    console.log('Grand Total:', interData.data?.grandTotal);

    await mongoose.disconnect();
}

testEndpoints().catch(err => {
    console.error('Error running test:', err);
    process.exit(1);
});
