// Architect: SP
import axios from 'axios';

const API_URL = 'http://localhost:5000/api/coupons';

/**
 * Validate a coupon code against cart items and return authoritative discount & totals.
 * @param {string} couponCode - The coupon code string
 * @param {Array} cartItems - Array of cart items [{ productId, quantity, price }]
 * @returns {Promise<Object>} The validation response data
 */
export const validateCoupon = async (couponCode, cartItems) => {
  try {
    const token = localStorage.getItem('token');
    const headers = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const payload = {
      couponCode: couponCode ? couponCode.trim().toUpperCase() : '',
      cartItems: cartItems.map(item => ({
        productId: item.productId || item.productid || item.product || item._id,
        quantity: item.quantity,
        price: item.price
      }))
    };

    const response = await axios.post(`${API_URL}/validate`, payload, { headers });
    return response.data;
  } catch (error) {
    if (error.response?.data) {
      throw error.response.data;
    }
    throw new Error('Network error. Failed to validate coupon.');
  }
};
