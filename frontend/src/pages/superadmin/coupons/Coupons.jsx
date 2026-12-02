// Architect: SP
import React, { useState } from 'react';
import SuperAdminCouponList from './CouponList';
import SuperAdminCouponForm from './CouponForm';
import { FaList, FaPlus } from 'react-icons/fa';
import './Coupons.css';

const SuperAdminCoupons = () => {
  const [activeView, setActiveView] = useState('list');
  const [couponToEdit, setCouponToEdit] = useState(null);

  const handleEditCoupon = (coupon) => {
    setCouponToEdit(coupon);
    setActiveView('add');
  };

  const handleFormSuccess = () => {
    setCouponToEdit(null);
    setActiveView('list');
  };

  const handleFormCancel = () => {
    setCouponToEdit(null);
    setActiveView('list');
  };

  return (
    <div className="superadmin-coupons-page">
      <div className="superadmin-coupons-header">
        <h1>Coupons & Promotions Management</h1>
        <div className="superadmin-view-toggle">
          <button 
            className={`superadmin-toggle-btn ${activeView === 'list' ? 'active' : ''}`}
            onClick={() => {
              setCouponToEdit(null);
              setActiveView('list');
            }}
          >
            <FaList /> View All Coupons
          </button>
          <button 
            className={`superadmin-toggle-btn ${activeView === 'add' ? 'active' : ''}`}
            onClick={() => {
              setCouponToEdit(null);
              setActiveView('add');
            }}
          >
            <FaPlus /> {couponToEdit ? 'Edit Coupon' : 'Create Platform Coupon'}
          </button>
        </div>
      </div>
      
      <div className="superadmin-coupons-content">
        {activeView === 'list' ? (
          <SuperAdminCouponList onEditCoupon={handleEditCoupon} />
        ) : (
          <SuperAdminCouponForm 
            couponToEdit={couponToEdit}
            onSuccess={handleFormSuccess}
            onCancel={handleFormCancel}
          />
        )}
      </div>
    </div>
  );
};

export default SuperAdminCoupons;
