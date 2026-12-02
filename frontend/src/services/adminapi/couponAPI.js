// Architect: SP
import axios from 'axios';

const BASE_URL = 'http://localhost:5000/api/admin';

const api = axios.create({
    baseURL: BASE_URL,
    withCredentials: true
});

// Get all coupons for this admin
export const getAllCoupons = async (filters = {}) => {
    try {
        const response = await api.get('/coupons', { params: filters });
        return response.data;
    } catch (error) {
        throw error.response?.data || error;
    }
};

// Get single coupon
export const getCoupon = async (couponId) => {
    try {
        const response = await api.get(`/coupons/${couponId}`);
        return response.data;
    } catch (error) {
        throw error.response?.data || error;
    }
};

// Create new coupon
export const createCoupon = async (couponData) => {
    try {
        const response = await api.post('/coupons', couponData);
        return response.data;
    } catch (error) {
        throw error.response?.data || error;
    }
};

// Update coupon
export const updateCoupon = async (couponId, couponData) => {
    try {
        const response = await api.put(`/coupons/${couponId}`, couponData);
        return response.data;
    } catch (error) {
        throw error.response?.data || error;
    }
};

// Toggle coupon active status
export const toggleCouponStatus = async (couponId) => {
    try {
        const response = await api.patch(`/coupons/${couponId}/status`);
        return response.data;
    } catch (error) {
        throw error.response?.data || error;
    }
};

// Delete coupon
export const deleteCoupon = async (couponId) => {
    try {
        const response = await api.delete(`/coupons/${couponId}`);
        return response.data;
    } catch (error) {
        throw error.response?.data || error;
    }
};

// Get coupon usage history
export const getCouponUsage = async (couponId) => {
    try {
        const response = await api.get(`/coupons/${couponId}/usage`);
        return response.data;
    } catch (error) {
        throw error.response?.data || error;
    }
};
