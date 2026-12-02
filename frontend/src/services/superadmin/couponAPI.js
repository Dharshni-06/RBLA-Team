// Architect: SP
import axios from 'axios';
import { getSuperadminAuthHeader } from './authService';

const API_URL = 'http://localhost:5000/api';

// Get all coupons for Superadmin with optional filters
export const getAllCoupons = async (filters = {}) => {
  try {
    const queryParams = new URLSearchParams();
    if (filters.status) queryParams.append('status', filters.status);
    if (filters.store && filters.store !== 'all') queryParams.append('store', filters.store);
    if (filters.search) queryParams.append('search', filters.search);

    const response = await axios.get(
      `${API_URL}/superadmin/coupons?${queryParams.toString()}`,
      { headers: getSuperadminAuthHeader() }
    );
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : new Error('Failed to fetch coupons');
  }
};

// Get a single coupon by ID
export const getCoupon = async (id) => {
  try {
    const response = await axios.get(
      `${API_URL}/superadmin/coupons/${id}`,
      { headers: getSuperadminAuthHeader() }
    );
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : new Error('Failed to fetch coupon');
  }
};

// Create a new coupon
export const createCoupon = async (couponData) => {
  try {
    const response = await axios.post(
      `${API_URL}/superadmin/coupons`,
      couponData,
      { headers: getSuperadminAuthHeader() }
    );
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : new Error('Failed to create coupon');
  }
};

// Update a coupon
export const updateCoupon = async (id, couponData) => {
  try {
    const response = await axios.put(
      `${API_URL}/superadmin/coupons/${id}`,
      couponData,
      { headers: getSuperadminAuthHeader() }
    );
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : new Error('Failed to update coupon');
  }
};

// Toggle coupon status
export const toggleCouponStatus = async (id) => {
  try {
    const response = await axios.patch(
      `${API_URL}/superadmin/coupons/${id}/status`,
      {},
      { headers: getSuperadminAuthHeader() }
    );
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : new Error('Failed to toggle coupon status');
  }
};

// Delete a coupon
export const deleteCoupon = async (id) => {
  try {
    const response = await axios.delete(
      `${API_URL}/superadmin/coupons/${id}`,
      { headers: getSuperadminAuthHeader() }
    );
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : new Error('Failed to delete coupon');
  }
};

// Get coupon usage history
export const getCouponUsage = async (id) => {
  try {
    const response = await axios.get(
      `${API_URL}/superadmin/coupons/${id}/usage`,
      { headers: getSuperadminAuthHeader() }
    );
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : new Error('Failed to fetch coupon usage');
  }
};
