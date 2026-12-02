// Architect: SP
const { Order, Product, User } = require('../../models');
const orderService = require('../../services/orderService');
const productService = require('../../services/productService');
const { sendOrderConfirmationEmail } = require('../../utils/email');

// Create new order
const createOrder = async (req, res) => {
    try {
        const { products, shippingAddress, paymentStatus } = req.body;
        const { calculateGst } = require('../../utils/gstCalculator');

        // First validate stock for all products
        try {
            await productService.validateStockForOrder(products);
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        // Fetch product documents and verify prices
        const verifiedItems = [];
        const orderProducts = [];
        const storesSet = new Set();

        for (const item of products) {
            const product = await Product.findById(item.product);
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: `Product ${item.product} not found`
                });
            }

            const itemPrice = Number(product.new_price || product.price || 0);
            if (product.store) storesSet.add(product.store.trim().toLowerCase());

            orderProducts.push({
                product: item.product,
                name: product.name,
                quantity: Number(item.quantity),
                price: itemPrice,
                store: product.store || 'entrepreneur 1'
            });

            verifiedItems.push({
                product: product._id,
                name: product.name,
                unitPrice: itemPrice,
                quantity: Number(item.quantity),
                gstRate: product.gstRate,
                hsnCode: product.hsnCode,
                isTaxInclusive: product.isTaxInclusive,
                store: product.store
            });
        }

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

        const effectiveDiscount = appliedCouponObj
            ? discountAmount
            : (req.body.discount !== undefined ? req.body.discount : 0);

        const shippingState = shippingAddress?.state || 'Tamil Nadu';
        const gstSummary = calculateGst({
            items: verifiedItems,
            shippingState,
            shippingFee: req.body.shippingFee !== undefined ? req.body.shippingFee : undefined,
            platformFee: req.body.platformFee !== undefined ? req.body.platformFee : undefined,
            discount: effectiveDiscount
        });

        // Generate a unique order number
        const orderNumber = 'ORD' + Date.now().toString().slice(-8);

        const { getOrderCustomerEmail } = require('../../utils/orderHelper');
        const customerEmail = req.user?.email || (await User.findById(req.user._id))?.email;
        const primaryStore = storesSet.size > 0 ? Array.from(storesSet)[0] : 'entrepreneur 1';

        const order = new Order({
            orderNumber,
            user: req.user._id,
            userid: req.user._id,
            customerEmail: customerEmail,
            products: orderProducts,
            store: primaryStore,
            stores: Array.from(storesSet),
            subtotal: gstSummary.subtotal,
            taxableAmount: gstSummary.taxableAmount,
            gstRate: gstSummary.items[0]?.gstRate || 5,
            totalGst: gstSummary.totalGst,
            cgst: gstSummary.cgst,
            sgst: gstSummary.sgst,
            igst: gstSummary.igst,
            cgstRateLabel: gstSummary.cgstRateLabel,
            sgstRateLabel: gstSummary.sgstRateLabel,
            igstRateLabel: gstSummary.igstRateLabel,
            isInterState: gstSummary.isInterState,
            placeOfSupply: gstSummary.placeOfSupply,
            sellerState: gstSummary.sellerState,
            sellerGstin: gstSummary.sellerGstin,
            shippingFee: gstSummary.shippingFee,
            platformFee: gstSummary.platformFee,
            discount: gstSummary.discount,
            discountAmount: discountAmount,
            coupon: appliedCouponObj ? appliedCouponObj._id : undefined,
            couponCode: appliedCouponObj ? appliedCouponObj.code : undefined,
            taxBreakdown: gstSummary.taxBreakdown,
            totalAmount: Math.max(0, gstSummary.grandTotal),
            totalPrice: Math.max(0, gstSummary.grandTotal),
            shippingAddress,
            orderStatus: 'Processing',
            paymentStatus: paymentStatus || 'Unpaid',
            orderDate: new Date()
        });

        // Save the order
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
                amount: gstSummary.grandTotal,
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
        const userId = req.user._id;
        const orders = await Order.find({
            $or: [{ user: userId }, { userid: userId }]
        })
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

// Get single order details - IDOR Protected
const getOrderDetails = async (req, res) => {
    try {
        const userId = req.user._id;
        const order = await Order.findOne({
            _id: req.params.orderId,
            $or: [{ user: userId }, { userid: userId }]
        })
        .populate('user', 'name email')
        .populate('products.product', 'name price new_price store image_url images hsnCode gstRate');

        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found or access denied'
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

// Track order status - IDOR Protected
const trackOrder = async (req, res) => {
    try {
        const userId = req.user._id;
        const order = await Order.findOne({
            _id: req.params.orderId,
            $or: [{ user: userId }, { userid: userId }]
        }).select('orderStatus orderDate deliveryDate shippingAddress orderNumber paymentStatus cancelReason totalAmount totalPrice taxableAmount totalGst cgst sgst igst isInterState');

        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found or access denied'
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

// Cancel order - IDOR Protected
const cancelOrder = async (req, res) => {
    try {
        const userId = req.user._id;
        const order = await Order.findById(req.params.orderId);
        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found'
            });
        }

        // IDOR Check: Ensure requesting user owns this order
        const orderUserId = (order.user || order.userid)?.toString();
        if (orderUserId && orderUserId !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Forbidden: You cannot cancel an order belonging to another customer'
            });
        }

        const updatedOrder = await orderService.cancelOrder(req.params.orderId, req.body.reason);
        res.status(200).json({
            success: true,
            data: updatedOrder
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
