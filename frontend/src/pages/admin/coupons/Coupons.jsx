// Architect: SP
import React, { useState, useEffect } from 'react';
import CouponList from './CouponList';
import CouponForm from './CouponForm';
import { FaList, FaPlus } from 'react-icons/fa';
import './Coupons.css';

const Coupons = () => {
  const [activeView, setActiveView] = useState('list'); // 'list' or 'add'
  const [couponToEdit, setCouponToEdit] = useState(null);

  useEffect(() => {
    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
      mainContent.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  }, [activeView]);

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
    <div className="coupons-page">
      <div className="coupons-header">
        <h1>Coupons & Promo Codes</h1>
        <div className="view-toggle">
          <button 
            className={`toggle-btn ${activeView === 'list' ? 'active' : ''}`}
            onClick={() => {
              setCouponToEdit(null);
              setActiveView('list');
            }}
          >
            <FaList /> List Coupons
          </button>
          <button 
            className={`toggle-btn ${activeView === 'add' ? 'active' : ''}`}
            onClick={() => {
              setCouponToEdit(null);
              setActiveView('add');
            }}
          >
            <FaPlus /> {couponToEdit ? 'Edit Coupon' : 'Create Coupon'}
          </button>
        </div>
      </div>
      
      <div className="coupons-content">
        {activeView === 'list' ? (
          <CouponList onEditCoupon={handleEditCoupon} />
        ) : (
          <CouponForm 
            couponToEdit={couponToEdit}
            onSuccess={handleFormSuccess}
            onCancel={handleFormCancel}
          />
        )}
      </div>
    </div>
  );
};

export default Coupons;
