// Architect: SP
const { Order, Product } = require('../../models');
const orderService = require('../../services/orderService');
const productService = require('../../services/productService');
const { sendOrderConfirmationEmail } = require('../../utils/email');

// Create new order
const createOrder = async (req, res) => {
    try {
        const { products, shippingAddress, paymentStatus } = req.body;

        // Calculate total amount and verify products
        let totalAmount = 0;
        const orderProducts = [];

        // First validate stock for all products
        try {
            await productService.validateStockForOrder(products);
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        // Calculate total and prepare order products
        for (const item of products) {
            const product = await Product.findById(item.product);
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: `Product ${item.product} not found`
                });
            }

            const itemPrice = product.new_price;
            totalAmount += itemPrice * item.quantity;

            orderProducts.push({
                product: item.product,
                quantity: item.quantity,
                price: itemPrice
            });
        }

        // Generate a unique order number
        const orderNumber = 'ORD' + Date.now().toString().slice(-8);

        // Coupon validation and discount calculation
        const { validateAndCalculateCoupon, recordCouponUsageAtomic } = require('../../services/couponService');
        let discountAmount = 0;
        let appliedCouponObj = null;

        if (req.body.couponCode && typeof req.body.couponCode === 'string' && req.body.couponCode.trim()) {
            const couponResult = await validateAndCalculateCoupon({
                couponCode: req.body.couponCode,
                cartItems: products.map(p => ({ productId: p.product, quantity: p.quantity })),
                userId: req.user._id
            });

            if (!couponResult.valid) {
                return res.status(400).json({
                    success: false,
                    message: couponResult.message
                });
            }

            discountAmount = couponResult.discountAmount;
            appliedCouponObj = couponResult.coupon;
        }

        const subtotal = totalAmount;
        const finalPayable = Math.max(0, totalAmount - discountAmount);

        const order = new Order({
            orderNumber,
            user: req.user._id,
            userid: req.user._id,
            customerEmail: customerEmail,
            products: orderProducts,
            subtotal: subtotal,
            discountAmount: discountAmount,
            coupon: appliedCouponObj ? appliedCouponObj._id : undefined,
            couponCode: appliedCouponObj ? appliedCouponObj.code : undefined,
            totalAmount: finalPayable,
            totalPrice: finalPayable,
            shippingAddress,
            orderStatus: 'Processing',
            paymentStatus: paymentStatus || 'Unpaid',
            orderDate: new Date()
        });

        // Save the order first
        await order.save();

        if (appliedCouponObj) {
            try {
                await recordCouponUsageAtomic({
                    couponId: appliedCouponObj._id,
                    userId: req.user._id,
                    orderId: order._id,
                    discountAmount
                });
            } catch (usageErr) {
                console.error('Coupon atomic usage update error in createOrder:', usageErr);
            }
        }

        // If Cash on Delivery, create a payment record in the ledger
        if (paymentStatus === 'COD') {
            const BraintreePayment = require('../../models/user/BraintreePayment');
            const payment = new BraintreePayment({
                user: req.user._id,
                order: order._id,
                orderNumber: order.orderNumber,
                transactionId: 'COD-' + order.orderNumber,
                amount: totalAmount,
                status: 'authorized',
                paymentMethod: 'COD'
            });
            await payment.save();
        }

        // Update stock for each product
        for (const item of products) {
            await Product.findByIdAndUpdate(
                item.product,
                { $inc: { stock: -item.quantity } }
            );
        }

        // Send order confirmation email asynchronously
        const targetEmail = await getOrderCustomerEmail(order) || customerEmail;
        if (targetEmail) {
            try {
                const populatedOrder = await Order.findById(order._id).populate('products.product');
                sendOrderConfirmationEmail(targetEmail, populatedOrder).catch(err => {
                    console.error('Failed to send order confirmation email:', err);
                });
            } catch (emailErr) {
                console.error('Failed to populate and send order email:', emailErr);
            }
        }

        res.status(201).json({
            success: true,
            data: order
        });

    } catch (error) {
        console.error('Order creation error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Error creating order'
        });
    }
};

// Get user's orders
const getUserOrders = async (req, res) => {
    try {
        const orders = await Order.find({ user: req.user._id })
            .populate('products.product')
            .sort({ createdAt: -1 });

        // Fetch all return requests for this user's orders
        const ReturnRequest = require('../../models/ReturnRequest');
        const orderIds = orders.map(o => o._id);
        const returnRequests = await ReturnRequest.find({ order: { $in: orderIds } });

        const ordersWithReturns = orders.map(o => {
            const orderObj = o.toObject();
            orderObj.returnRequests = returnRequests.filter(r => r.order.toString() === o._id.toString());
            return orderObj;
        });

        res.json({
            success: true,
            data: ordersWithReturns
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Get single order details
const getOrderDetails = async (req, res) => {
    try {
        const order = await Order.findOne({
            _id: req.params.orderId,
            user: req.user._id
        })
        .populate('user', 'name email')
        .populate('products.product', 'name price new_price store image_url images');

        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found'
            });
        }

        // Fetch return requests for this order
        const ReturnRequest = require('../../models/ReturnRequest');
        const returnRequests = await ReturnRequest.find({ order: order._id });

        const orderObj = order.toObject();
        orderObj.returnRequests = returnRequests;

        res.json({
            success: true,
            data: orderObj
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Track order status
const trackOrder = async (req, res) => {
    try {
        const order = await Order.findOne({
            _id: req.params.orderId,
            user: req.user._id
        }).select('orderStatus orderDate deliveryDate shippingAddress orderNumber paymentStatus cancelReason');

        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found'
            });
        }

        // Fetch any return requests for this order
        const ReturnRequest = require('../../models/ReturnRequest');
        const returnRequests = await ReturnRequest.find({ order: order._id }).populate({
            path: 'product',
            select: 'name image_url images'
        });

        const orderData = order.toObject();
        orderData.returnRequests = returnRequests;

        res.json({
            success: true,
            data: orderData
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Cancel order
const cancelOrder = async (req, res) => {
    try {
        const order = await orderService.cancelOrder(req.params.orderId, req.body.reason);
        res.status(200).json({
            success: true,
            data: order
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// Check if user has purchased a product
const checkProductPurchase = async (req, res) => {
    try {
        const userId = req.user._id;
        const { productId } = req.params;

        const order = await Order.findOne({
            user: userId,
            'products.product': productId,
            orderStatus: 'Delivered', 
            paymentStatus: { $in: ['Paid', 'COD'] }  
        });

        res.json({
            success: true,
            hasPurchased: !!order
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    createOrder,
    getUserOrders,
    getOrderDetails,
    trackOrder,
    cancelOrder,
    checkProductPurchase
};
