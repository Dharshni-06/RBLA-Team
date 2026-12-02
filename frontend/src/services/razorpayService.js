// Architect: SP
import axios from 'axios';

const BASE_URL = '/api/payment';

// Helper to get authorization token
const getAuthHeader = () => {
    const token = localStorage.getItem('token');
    return {
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        }
    };
};

/**
 * Call backend to calculate authoritative GST breakdown and order summary.
 * @param {Object} summaryData { items, shippingAddress, shippingFee, platformFee, discount }
 */
export const calculateOrderSummary = async (summaryData) => {
    try {
        const response = await axios.post(`${BASE_URL}/calculate-summary`, summaryData, getAuthHeader());
        return response.data;
    } catch (error) {
        throw error.response?.data || { 
            success: false, 
            message: 'Failed to calculate order summary' 
        };
    }
};

/**
 * Call backend to generate a Razorpay order with server-verified amount.
 * @param {Object|Number} orderPayload Items payload or amount object
 * @param {String} currency Currency code (default 'INR')
 */
export const createRazorpayOrder = async (orderPayloadOrAmount, currency = 'INR', items = null, couponCode = null) => {
    try {
        let payload;
        if (typeof orderPayloadOrAmount === 'object' && orderPayloadOrAmount !== null) {
            payload = { currency, ...orderPayloadOrAmount };
        } else {
            payload = { amount: orderPayloadOrAmount, currency };
            if (items && Array.isArray(items)) {
                payload.items = items;
            }
            if (couponCode) {
                payload.couponCode = couponCode;
            }
        }
        const response = await axios.post(`${BASE_URL}/create-order`, payload, getAuthHeader());
        return response.data;
    } catch (error) {
        throw error.response?.data || { 
            success: false, 
            message: 'Failed to create Razorpay order' 
        };
    }
};

/**
 * Call backend to verify payment signature.
 * @param {Object} paymentData Payment verification fields
 */
export const verifyRazorpayPayment = async (paymentData) => {
    try {
        const response = await axios.post(`${BASE_URL}/verify-payment`, paymentData, getAuthHeader());
        return response.data;
    } catch (error) {
        throw error.response?.data || { 
            success: false, 
            message: 'Payment verification failed' 
        };
    }
};

/**
 * Call backend to finalize the order checkout.
 * @param {Object} checkoutData Full order, address, and payment details
 */
export const finalizeCheckout = async (checkoutData) => {
    try {
        const response = await axios.post(`${BASE_URL}/checkout`, checkoutData, getAuthHeader());
        return response.data;
    } catch (error) {
        throw error.response?.data || { 
            success: false, 
            message: 'Checkout finalization failed' 
        };
    }
};
