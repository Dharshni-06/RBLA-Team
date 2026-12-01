// Architect: SP
const mongoose = require('mongoose');
const Cart = require('../../models/user/Cart');
const CartItem = require('../../models/user/CartItem');
const Product = require('../../models/Product');
const { round2 } = require('../../utils/gstCalculator');

// Helper function to get or create cart
const getOrCreateCart = async (userId) => {
    let cart = await Cart.findOne({ userId });
    if (!cart) {
        cart = await Cart.create({ userId, totalPrice: 0, totalItems: 0 });
    }
    return cart;
};

// Helper function to recalculate cart totals authoritatively from DB items
const recalculateCartTotals = async (cartId) => {
    const items = await CartItem.find({ cartId });
    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = round2(items.reduce((sum, item) => sum + (item.price * item.quantity), 0));
    await Cart.findByIdAndUpdate(cartId, { totalItems, totalPrice });
    return { totalItems, totalPrice, items };
};

// Get cart with verified items
const getCart = async (req, res) => {
    try {
        const userId = req.user._id;
        const cart = await Cart.findOne({ userId });
        
        if (!cart) {
            return res.status(200).json({
                success: true,
                data: { items: [], totalPrice: 0, totalItems: 0 }
            });
        }

        const cartItems = await CartItem.find({ cartId: cart._id }).populate({
            path: 'productId',
            select: 'name new_price old_price stock isActive image_url images store category gstRate hsnCode isTaxInclusive'
        });

        // Re-verify items against current DB product status & price
        let hasChanges = false;
        const validItems = [];

        for (const item of cartItems) {
            if (!item.productId) {
                // Product deleted from DB
                await CartItem.deleteOne({ _id: item._id });
                hasChanges = true;
                continue;
            }

            const prod = item.productId;
            // Update price if product price changed in DB
            if (item.price !== prod.new_price) {
                item.price = prod.new_price;
                await item.save();
                hasChanges = true;
            }

            // Ensure productDetails has latest information
            if (!item.productDetails || !item.productDetails.name) {
                item.productDetails = {
                    name: prod.name,
                    image: prod.image_url || (prod.images && prod.images[0]) || '',
                    store: prod.store
                };
                await item.save();
            }

            validItems.push({
                ...item.toObject(),
                availableStock: prod.stock,
                isActive: prod.isActive
            });
        }

        const { totalItems, totalPrice } = await recalculateCartTotals(cart._id);

        return res.status(200).json({
            success: true,
            data: {
                items: validItems,
                totalPrice,
                totalItems
            }
        });
    } catch (error) {
        console.error('Error in getCart:', error);
        return res.status(500).json({
            success: false,
            message: 'Error fetching cart',
            error: error.message
        });
    }
};

// Add item to cart with strict server-side price and stock validation
const addToCart = async (req, res) => {
    try {
        const userId = req.user._id;
        const { productId, quantity = 1, productDetails } = req.body;

        if (!productId) {
            return res.status(400).json({
                success: false,
                message: 'Valid Product ID is required'
            });
        }

        // Validate quantity is a positive integer
        const qty = parseInt(quantity, 10);
        if (isNaN(qty) || qty <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Quantity must be a positive integer greater than 0'
            });
        }

        // Verify product in database
        let product;
        if (mongoose.isValidObjectId(productId)) {
            product = await Product.findById(productId);
        } else {
            product = await Product.findOne({ _id: productId });
        }

        if (!product) {
            return res.status(404).json({
                success: false,
                message: 'Product not found or unavailable'
            });
        }

        if (!product.isActive) {
            return res.status(400).json({
                success: false,
                message: 'This product is currently inactive and cannot be purchased'
            });
        }

        if (product.stock <= 0) {
            return res.status(400).json({
                success: false,
                message: `Sorry, '${product.name}' is currently out of stock`
            });
        }

        const cart = await getOrCreateCart(userId);

        // Check if item already exists in cart
        let cartItem = await CartItem.findOne({ cartId: cart._id, productId: product._id });

        if (cartItem) {
            const newTotalQty = cartItem.quantity + qty;
            if (newTotalQty > product.stock) {
                return res.status(400).json({
                    success: false,
                    message: `Cannot add ${qty} more. You already have ${cartItem.quantity} in your cart, and only ${product.stock} units are in stock.`
                });
            }
            cartItem.quantity = newTotalQty;
            cartItem.price = product.new_price; // Always enforce authoritative DB price
            await cartItem.save();
        } else {
            if (qty > product.stock) {
                return res.status(400).json({
                    success: false,
                    message: `Requested quantity (${qty}) exceeds available stock (${product.stock}).`
                });
            }

            cartItem = await CartItem.create({
                cartId: cart._id,
                productId: product._id,
                quantity: qty,
                price: product.new_price, // Authoritative price from database
                productDetails: {
                    name: product.name,
                    image: product.image_url || (product.images && product.images[0]) || '',
                    store: product.store,
                    size: productDetails?.size || `${product.size?.breadth || ''}x${product.size?.height || ''}`,
                    color: productDetails?.color || ''
                }
            });
        }

        // Recalculate trusted totals
        const { totalItems, totalPrice } = await recalculateCartTotals(cart._id);

        return res.status(200).json({
            success: true,
            data: cartItem,
            cartSummary: { totalItems, totalPrice }
        });
    } catch (error) {
        console.error('Error adding item to cart:', error);
        return res.status(500).json({
            success: false,
            message: 'Error adding item to cart',
            error: error.message
        });
    }
};

// Update cart item quantity
const updateCartItem = async (req, res) => {
    try {
        const userId = req.user._id;
        const { itemId, quantity } = req.body;

        if (!itemId) {
            return res.status(400).json({
                success: false,
                message: 'Valid item ID required'
            });
        }

        const qty = parseInt(quantity, 10);
        if (isNaN(qty) || qty < 0) {
            return res.status(400).json({
                success: false,
                message: 'Quantity must be a non-negative integer'
            });
        }

        const cart = await Cart.findOne({ userId });
        if (!cart) {
            return res.status(404).json({
                success: false,
                message: 'Cart not found'
            });
        }

        const cartItem = await CartItem.findOne({ _id: itemId, cartId: cart._id });
        if (!cartItem) {
            return res.status(404).json({
                success: false,
                message: 'Item not found in cart'
            });
        }

        // If quantity is 0, remove item
        if (qty === 0) {
            await CartItem.deleteOne({ _id: itemId });
            const { totalItems, totalPrice } = await recalculateCartTotals(cart._id);
            return res.status(200).json({
                success: true,
                message: 'Item removed from cart',
                data: null,
                cartSummary: { totalItems, totalPrice }
            });
        }

        // Validate stock against current product
        const product = await Product.findById(cartItem.productId);
        if (product) {
            if (qty > product.stock) {
                return res.status(400).json({
                    success: false,
                    message: `Requested quantity (${qty}) exceeds available stock (${product.stock}).`
                });
            }
            cartItem.price = product.new_price; // Refresh price from DB
        }

        cartItem.quantity = qty;
        await cartItem.save();

        const { totalItems, totalPrice } = await recalculateCartTotals(cart._id);

        return res.status(200).json({
            success: true,
            data: cartItem,
            cartSummary: { totalItems, totalPrice }
        });
    } catch (error) {
        console.error('Error updating cart item:', error);
        return res.status(500).json({
            success: false,
            message: 'Error updating cart item',
            error: error.message
        });
    }
};

// Remove item from cart
const removeFromCart = async (req, res) => {
    try {
        const userId = req.user._id;
        const { itemId } = req.params;

        const cart = await Cart.findOne({ userId });
        if (!cart) {
            return res.status(404).json({
                success: false,
                message: 'Cart not found'
            });
        }

        const cartItem = await CartItem.findOne({ _id: itemId, cartId: cart._id });
        if (!cartItem) {
            return res.status(404).json({
                success: false,
                message: 'Item not found in cart'
            });
        }

        await CartItem.deleteOne({ _id: itemId });
        const { totalItems, totalPrice } = await recalculateCartTotals(cart._id);

        return res.status(200).json({
            success: true,
            message: 'Item removed from cart',
            cartSummary: { totalItems, totalPrice }
        });
    } catch (error) {
        console.error('Error removing item from cart:', error);
        return res.status(500).json({
            success: false,
            message: 'Error removing item from cart',
            error: error.message
        });
    }
};

// Clear entire cart
const clearCart = async (req, res) => {
    try {
        const userId = req.user._id;
        const cart = await Cart.findOne({ userId });

        if (cart) {
            await CartItem.deleteMany({ cartId: cart._id });
            cart.totalPrice = 0;
            cart.totalItems = 0;
            await cart.save();
        }

        return res.status(200).json({
            success: true,
            message: 'Cart cleared successfully'
        });
    } catch (error) {
        console.error('Error clearing cart:', error);
        return res.status(500).json({
            success: false,
            message: 'Error clearing cart',
            error: error.message
        });
    }
};

module.exports = {
    getCart,
    addToCart,
    updateCartItem,
    removeFromCart,
    clearCart
};
