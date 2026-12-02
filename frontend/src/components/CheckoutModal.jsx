// Architect: SP
import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../Context/UserContext';
import { createRazorpayOrder, verifyRazorpayPayment, finalizeCheckout, calculateOrderSummary } from '../services/razorpayService';
import { validateCoupon } from '../services/couponService';
import { X, ShieldCheck, Lock, AlertCircle, RefreshCw, Tag, CheckCircle, Trash2 } from 'lucide-react';
import PolicyModal from './PolicyModal/PolicyModal';
import './CheckoutModal.css';

const INDIAN_STATES = [
    'Tamil Nadu', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 
    'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 
    'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 
    'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 
    'Rajasthan', 'Sikkim', 'Telangana', 'Tripura', 'Uttar Pradesh', 
    'Uttarakhand', 'West Bengal', 'Delhi', 'Puducherry', 'Jammu and Kashmir', 
    'Ladakh', 'Chandigarh'
];

const CheckoutModal = ({ 
    cart, 
    subtotal, 
    appliedCoupon: initialCoupon = null, 
    onCouponChange, 
    handleCheckoutSuccess, 
    onClose 
}) => {
    const navigate = useNavigate();
    const { user } = useUser();
    
    // Coupon state inside modal
    const [appliedCoupon, setAppliedCoupon] = useState(initialCoupon);
    const [couponCodeInput, setCouponCodeInput] = useState('');
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponError, setCouponError] = useState('');
    const [couponSuccess, setCouponSuccess] = useState('');

    const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;

    // Policy Modal State
    const [policyModalOpen, setPolicyModalOpen] = useState(false);
    const [policyTab, setPolicyTab] = useState('terms');

    const handleOpenPolicy = (e, tab) => {
        e.preventDefault();
        e.stopPropagation();
        setPolicyTab(tab);
        setPolicyModalOpen(true);
    };

    // Address state
    const [shippingAddress, setShippingAddress] = useState({
        name: '',
        phone: '',
        address: '',
        city: '',
        state: 'Tamil Nadu',
        postalCode: '',
        country: 'India'
    });

    const [billingAddress, setBillingAddress] = useState({
        name: '',
        phone: '',
        address: '',
        city: '',
        state: 'Tamil Nadu',
        postalCode: '',
        country: 'India'
    });

    const [billingOption, setBillingOption] = useState('same');
    const [paymentMethod, setPaymentMethod] = useState('Razorpay');
    const [upiId, setUpiId] = useState('');
    const [isTermsAccepted, setIsTermsAccepted] = useState(false);
    
    // GST & Pricing Summary from Backend
    const [summary, setSummary] = useState(null);
    const [isCalculating, setIsCalculating] = useState(false);

    // UI Feedback state
    const [error, setError] = useState('');
    const [processing, setProcessing] = useState(false);
    const [scriptLoaded, setScriptLoaded] = useState(false);

    // Sync with initial coupon if prop changes
    useEffect(() => {
        if (initialCoupon !== undefined) {
            setAppliedCoupon(initialCoupon);
        }
    }, [initialCoupon]);

    // Pre-fill user data if available
    useEffect(() => {
        if (user) {
            setShippingAddress(prev => ({
                ...prev,
                name: user.name || prev.name,
                phone: user.phoneNumber || prev.phone
            }));
            setBillingAddress(prev => ({
                ...prev,
                name: user.name || prev.name,
                phone: user.phoneNumber || prev.phone
            }));
        }
    }, [user]);

    // Fetch authoritative server-side GST breakdown
    const fetchSummary = useCallback(async () => {
        if (!cart || cart.length === 0) return;
        setIsCalculating(true);
        try {
            const items = cart.map(item => ({
                product: item.productId || item.product || item._id,
                name: item.productDetails?.name || item.name || 'Product',
                unitPrice: Number(item.price || item.productDetails?.new_price || 0),
                quantity: Number(item.quantity || 1),
                gstRate: item.productDetails?.gstRate,
                hsnCode: item.productDetails?.hsnCode,
                isTaxInclusive: item.productDetails?.isTaxInclusive,
                store: item.productDetails?.store || item.store
            }));

            const deliveryFee = subtotal > 1199 ? 0 : 75;
            const res = await calculateOrderSummary({
                items,
                shippingState: shippingAddress.state || 'Tamil Nadu',
                shippingFee: deliveryFee,
                platformFee: 19,
                discount: discountAmount,
                couponCode: appliedCoupon ? appliedCoupon.code : undefined
            });

            const responseData = res.summary || res.data;
            if (res.success && responseData) {
                setSummary(responseData);
            }
        } catch (err) {
            console.warn('Failed to fetch server summary, using local estimation:', err);
            // Local fallback estimation
            const deliveryFee = subtotal > 1199 ? 0 : 75;
            const isInterState = shippingAddress.state.trim().toLowerCase() !== 'tamil nadu';
            const approxGst = Number((subtotal * 0.05).toFixed(2));
            setSummary({
                subtotal: subtotal,
                taxableAmount: subtotal,
                totalGst: approxGst,
                cgst: isInterState ? 0 : Number((approxGst / 2).toFixed(2)),
                sgst: isInterState ? 0 : Number((approxGst / 2).toFixed(2)),
                igst: isInterState ? approxGst : 0,
                shippingFee: deliveryFee,
                platformFee: 19,
                discount: discountAmount,
                grandTotal: Math.max(0, Number((subtotal + approxGst - discountAmount + deliveryFee + 19).toFixed(2))),
                isInterState,
                cgstRateLabel: '2.5%',
                sgstRateLabel: '2.5%',
                igstRateLabel: '5%',
                gstRateLabel: '5%'
            });
        } finally {
            setIsCalculating(false);
        }
    }, [cart, subtotal, shippingAddress.state, discountAmount, appliedCoupon]);

    useEffect(() => {
        fetchSummary();
    }, [fetchSummary]);

    // Load Razorpay Script dynamically
    useEffect(() => {
        const loadScript = () => {
            if (window.Razorpay) {
                setScriptLoaded(true);
                return;
            }
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.async = true;
            script.onload = () => setScriptLoaded(true);
            script.onerror = () => setError("Failed to load Razorpay payment gateway.");
            document.body.appendChild(script);
        };
        
        loadScript();
    }, []);

    // Handle Promo Code in Modal
    const handleApplyCoupon = async (e) => {
        if (e) e.preventDefault();
        if (!couponCodeInput.trim()) {
            setCouponError('Please enter a valid coupon code.');
            setCouponSuccess('');
            return;
        }

        setCouponLoading(true);
        setCouponError('');
        setCouponSuccess('');

        try {
            const res = await validateCoupon(couponCodeInput.trim(), cart);
            if (res.success && res.data) {
                const newCoupon = {
                    code: res.data.coupon.code,
                    discountAmount: res.data.discountAmount,
                    discountType: res.data.coupon.discountType,
                    discountValue: res.data.coupon.discountValue,
                    eligibleSubtotal: res.data.eligibleSubtotal,
                    minimumPurchaseAmount: res.data.coupon.minimumPurchaseAmount,
                    maximumDiscountAmount: res.data.coupon.maximumDiscountAmount
                };
                setAppliedCoupon(newCoupon);
                if (onCouponChange) onCouponChange(newCoupon);
                setCouponSuccess('✓ Coupon applied successfully');
                setCouponCodeInput('');
            } else {
                setCouponError(res.message || 'Invalid coupon code.');
            }
        } catch (err) {
            setCouponError(err.message || 'Failed to apply coupon.');
        } finally {
            setCouponLoading(false);
        }
    };

    const handleRemoveCoupon = () => {
        setAppliedCoupon(null);
        if (onCouponChange) onCouponChange(null);
        setCouponCodeInput('');
        setCouponSuccess('');
        setCouponError('');
    };

    // Granular Address Validation with Specific, Descriptive Error Messages
    const validateAddressFieldByField = (addr, type = 'Shipping') => {
        if (!addr.name || !addr.name.trim()) {
            return `Please enter the ${type.toLowerCase()} recipient's full name.`;
        }
        if (addr.name.trim().length < 2) {
            return `${type} recipient name must contain at least 2 characters.`;
        }
        if (!addr.phone || !addr.phone.trim()) {
            return `Please enter a 10-digit mobile number for ${type.toLowerCase()} delivery.`;
        }
        const cleanPhone = addr.phone.replace(/[\s-]/g, '');
        if (!/^\d{10}$/.test(cleanPhone)) {
            return `Please enter a valid 10-digit mobile number for ${type.toLowerCase()} delivery.`;
        }
        if (!/^[6-9]/.test(cleanPhone)) {
            return `${type} mobile number must start with 6, 7, 8, or 9.`;
        }
        if (!addr.address || !addr.address.trim()) {
            return `Please enter the street address / house details for ${type.toLowerCase()}.`;
        }
        if (addr.address.trim().length < 5) {
            return `Please provide a more complete street address for ${type.toLowerCase()} (at least 5 characters).`;
        }
        if (!addr.city || !addr.city.trim()) {
            return `Please enter the city or town for ${type.toLowerCase()}.`;
        }
        if (!addr.state || !addr.state.trim()) {
            return `Please select the destination State for ${type.toLowerCase()} (required for accurate GST calculation).`;
        }
        if (!addr.postalCode || !addr.postalCode.trim()) {
            return `Please enter the 6-digit postal PIN code for ${type.toLowerCase()}.`;
        }
        if (!/^\d{6}$/.test(addr.postalCode.trim())) {
            return `Postal code for ${type.toLowerCase()} must be a valid 6-digit PIN code (e.g. 600001).`;
        }
        if (!addr.country || !addr.country.trim()) {
            return `Please enter the destination country for ${type.toLowerCase()}.`;
        }
        return null;
    };

    const finalBilling = billingOption === 'same' ? shippingAddress : billingAddress;
    const currentPayable = summary ? Math.max(0, summary.grandTotal) : Math.max(0, subtotal - discountAmount + (subtotal > 1199 ? 0 : 75) + 19);

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setError('');

        // Specific field-by-field validation checks
        const shippingError = validateAddressFieldByField(shippingAddress, 'Shipping');
        if (shippingError) {
            setError(shippingError);
            return;
        }

        if (billingOption === 'different') {
            const billingError = validateAddressFieldByField(billingAddress, 'Billing');
            if (billingError) {
                setError(billingError);
                return;
            }
        }

        if (!isTermsAccepted) {
            setError('Please review and check the box to agree to the Terms & Conditions and Privacy Policy.');
            return;
        }

        if (paymentMethod !== 'COD' && !scriptLoaded) {
            setError('The secure Razorpay payment gateway is still initializing. Please wait a moment and try again.');
            return;
        }

        setProcessing(true);

        const itemsPayload = cart.map(item => ({
            productid: item.productId || item.product || item._id,
            productName: item.productDetails?.name || item.name || 'Product',
            quantity: item.quantity,
            price: Number(item.price || item.productDetails?.new_price || 0),
            images: item.productDetails?.image ? [item.productDetails.image] : []
        }));

        try {
            // If paymentMethod is COD, skip Razorpay order generation and trigger checkout directly
            if (paymentMethod === 'COD') {
                const checkoutPayload = {
                    items: itemsPayload,
                    shippingAddress,
                    billingAddress: finalBilling,
                    paymentMethod: 'COD',
                    totalPrice: currentPayable,
                    userEmail: user?.email || '',
                    couponCode: appliedCoupon ? appliedCoupon.code : undefined,
                    razorpay_order_id: 'COD',
                    razorpay_payment_id: 'COD'
                };

                const checkoutResponse = await finalizeCheckout(checkoutPayload);

                if (checkoutResponse.success) {
                    setProcessing(false);
                    handleCheckoutSuccess();
                    onClose();
                    navigate(`/order/${checkoutResponse.orderId}`);
                } else {
                    throw new Error(checkoutResponse.message || 'Checkout finalization failed.');
                }
                return;
            }

            // Step 1: Call backend to create Razorpay order with verified items, address & optional coupon
            const orderPayload = {
                items: itemsPayload,
                shippingAddress,
                shippingFee: summary?.shippingFee !== undefined ? summary.shippingFee : (subtotal > 1199 ? 0 : 75),
                platformFee: summary?.platformFee !== undefined ? summary.platformFee : 19,
                discount: discountAmount,
                couponCode: appliedCoupon ? appliedCoupon.code : undefined
            };

            const rzpOrder = await createRazorpayOrder(orderPayload);

            // Step 2: Configure options for the Razorpay widget with explicit UPI block support
            const options = {
                key: rzpOrder.key || process.env.REACT_APP_RAZORPAY_KEY || 'rzp_test_TB2CyJmCWIEMYX',
                amount: rzpOrder.amount,
                currency: rzpOrder.currency || 'INR',
                name: 'RBLA Store',
                description: 'Order Checkout Payment (GST Included)',
                order_id: (rzpOrder.id && !rzpOrder.id.startsWith('order_mock_')) ? rzpOrder.id : undefined,
                prefill: {
                    name: shippingAddress.name,
                    contact: shippingAddress.phone,
                    email: user?.email || '',
                    method: (paymentMethod === 'UPI' || paymentMethod === 'Direct UPI Transfer') ? 'upi' : undefined
                },
                method: {
                    upi: true,
                    card: true,
                    netbanking: true,
                    wallet: true
                },
                config: {
                    display: {
                        blocks: {
                            upi: {
                                name: 'Pay via UPI (GPay, PhonePe, Paytm, QR)',
                                instruments: [
                                    {
                                        method: 'upi'
                                    }
                                ]
                            }
                        },
                        sequence: ['block.upi', 'block.other'],
                        preferences: {
                            show_default_blocks: true
                        }
                    }
                },
                theme: {
                    color: '#0055ff'
                },
                handler: async (response) => {
                    try {
                        setProcessing(true);
                        // Step 3: Verify signature in backend
                        const verificationData = {
                            razorpay_order_id: response.razorpay_order_id || rzpOrder.id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature || 'mock_signature_value',
                            paymentMethod,
                            amount: currentPayable,
                            billingAddress: finalBilling
                        };

                        await verifyRazorpayPayment(verificationData);

                        // Step 4: Finalize checkout, save order with GST snapshot, clear cart
                        const checkoutPayload = {
                            items: itemsPayload,
                            shippingAddress,
                            billingAddress: finalBilling,
                            paymentMethod,
                            totalPrice: currentPayable,
                            userEmail: user?.email || '',
                            couponCode: appliedCoupon ? appliedCoupon.code : undefined,
                            razorpay_order_id: response.razorpay_order_id || rzpOrder.id,
                            razorpay_payment_id: response.razorpay_payment_id
                        };

                        const checkoutResponse = await finalizeCheckout(checkoutPayload);

                        if (checkoutResponse.success) {
                            setProcessing(false);
                            handleCheckoutSuccess();
                            onClose();
                            navigate(`/order/${checkoutResponse.orderId}`);
                        } else {
                            throw new Error(checkoutResponse.message || 'Checkout finalization failed.');
                        }
                    } catch (err) {
                        console.error('Checkout error:', err);
                        setError(err.message || 'Error occurred while finalizing order.');
                        setProcessing(false);
                    }
                },
                modal: {
                    ondismiss: () => {
                        setProcessing(false);
                        setError('Payment process was cancelled by the user.');
                    }
                }
            };

            // Step 3: Open Razorpay modal
            const razorpayWidget = new window.Razorpay(options);
            razorpayWidget.open();

        } catch (err) {
            console.error('Order creation error:', err);
            setError(err.message || 'Could not initiate Razorpay order. Please try again.');
            setProcessing(false);
        }
    };

    return createPortal(
        <div className="checkout-modal-overlay">
            <div className="checkout-modal-container">
                {/* Header */}
                <div className="checkout-modal-header">
                    <h2>Checkout</h2>
                    <button className="close-modal-btn" onClick={onClose} disabled={processing} aria-label="Close Checkout">
                        <X size={20} />
                    </button>
                </div>

                {/* Scrollable Body */}
                <form className="checkout-modal-form" onSubmit={handleFormSubmit}>
                    
                    {error && (
                        <div className="checkout-modal-error">
                            <AlertCircle size={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Order Summary Section with Indian GST Breakdown */}
                    <div className="checkout-section-box">
                        <div className="section-title-row">
                            <h3>Order & GST Summary {isCalculating && <RefreshCw size={14} className="spin-icon" />}</h3>
                            <div className="items-list-right">
                                {cart.map((item, idx) => {
                                    const itemRate = item.productDetails?.gstRate !== undefined 
                                        ? item.productDetails.gstRate 
                                        : (item.gstRate !== undefined ? item.gstRate : 5);
                                    return (
                                        <div key={idx} className="summary-item-line">
                                            <span>{item.productDetails?.name || item.name || 'Product'} × {item.quantity} (₹{(Number(item.price || item.productDetails?.new_price || 0)).toFixed(0)})</span>
                                            <span className="item-gst-pill">GST {itemRate}%</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Promo Code section inside checkout modal */}
                        <div className="modal-promo-code-box">
                            {!appliedCoupon ? (
                                <div className="modal-promo-form">
                                    <div className="modal-promo-input-wrap">
                                        <Tag size={14} className="modal-promo-icon" />
                                        <input
                                            type="text"
                                            placeholder="Have a promo code?"
                                            value={couponCodeInput}
                                            onChange={e => {
                                                setCouponCodeInput(e.target.value.toUpperCase());
                                                setCouponError('');
                                            }}
                                            disabled={couponLoading}
                                        />
                                    </div>
                                    <button 
                                        type="button" 
                                        onClick={handleApplyCoupon}
                                        disabled={couponLoading || !couponCodeInput.trim()}
                                        className="modal-promo-apply-btn"
                                    >
                                        {couponLoading ? '...' : 'Apply'}
                                    </button>
                                </div>
                            ) : (
                                <div className="modal-promo-applied-badge">
                                    <div className="modal-applied-left">
                                        <CheckCircle size={16} color="#16a34a" />
                                        <span>
                                            <strong>{appliedCoupon.code}</strong> (
                                            {appliedCoupon.discountType === 'percentage' 
                                                ? `${appliedCoupon.discountValue}% OFF` 
                                                : `₹${appliedCoupon.discountValue} OFF`} - saved ₹{discountAmount.toFixed(2)})
                                        </span>
                                    </div>
                                    <button 
                                        type="button" 
                                        onClick={handleRemoveCoupon} 
                                        className="modal-promo-remove-btn"
                                        title="Remove Coupon"
                                    >
                                        <Trash2 size={14} /> Remove
                                    </button>
                                </div>
                            )}

                            {couponSuccess && <div className="modal-promo-msg success">{couponSuccess}</div>}
                            {couponError && <div className="modal-promo-msg error">{couponError}</div>}
                        </div>

                        <div className="checkout-summary-breakdown">
                            <div className="summary-breakdown-row">
                                <span>Subtotal (Items):</span>
                                <span>₹{(summary?.subtotal || subtotal).toFixed(2)}</span>
                            </div>

                            {summary?.taxableAmount !== undefined && (
                                <div className="summary-breakdown-row text-muted-row">
                                    <span>Taxable Value:</span>
                                    <span>₹{summary.taxableAmount.toFixed(2)}</span>
                                </div>
                            )}

                            {appliedCoupon && (
                                <div className="summary-breakdown-row discount-row" style={{ color: '#16a34a', fontWeight: '600' }}>
                                    <span>Coupon Discount ({appliedCoupon.code}):</span>
                                    <span>-₹{discountAmount.toFixed(2)}</span>
                                </div>
                            )}

                            {/* Detailed Intra-state vs Inter-state GST Breakdown with Percentages */}
                            {summary ? (
                                summary.isInterState ? (
                                    <>
                                        <div className="summary-breakdown-row gst-highlight">
                                            <span>IGST (Inter-State - {summary.igstRateLabel || (summary.gstRateLabel ? `${summary.gstRateLabel}` : '5%')}):</span>
                                            <span>₹{summary.igst.toFixed(2)}</span>
                                        </div>
                                        {summary.rateTiers && summary.rateTiers.length > 1 && (
                                            <div className="gst-tier-breakdown">
                                                {summary.rateTiers.map((tier) => (
                                                    <div key={tier.rate} className="summary-breakdown-row sub-tax-row">
                                                        <span>↳ IGST @ {tier.rate}% (on ₹{tier.taxable.toFixed(2)}):</span>
                                                        <span>₹{tier.igst.toFixed(2)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <div className="summary-breakdown-row gst-highlight">
                                            <span>CGST (Central Tax - {summary.cgstRateLabel || (summary.gstRate ? `${summary.gstRate / 2}%` : '2.5%')}):</span>
                                            <span>₹{summary.cgst.toFixed(2)}</span>
                                        </div>
                                        <div className="summary-breakdown-row gst-highlight">
                                            <span>SGST (State Tax - {summary.sgstRateLabel || (summary.gstRate ? `${summary.gstRate / 2}%` : '2.5%')}):</span>
                                            <span>₹{summary.sgst.toFixed(2)}</span>
                                        </div>
                                        {summary.rateTiers && summary.rateTiers.length > 1 && (
                                            <div className="gst-tier-breakdown">
                                                {summary.rateTiers.map((tier) => (
                                                    <div key={tier.rate} className="summary-breakdown-row sub-tax-row">
                                                        <span>↳ Rate {tier.rate}% (CGST {tier.rate / 2}% + SGST {tier.rate / 2}% on ₹{tier.taxable.toFixed(2)}):</span>
                                                        <span>₹{tier.gst.toFixed(2)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )
                            ) : null}

                            {summary?.totalGst > 0 && (
                                <div className="summary-breakdown-row text-muted-row">
                                    <span>Total GST ({summary.gstRateLabel || '5%'}):</span>
                                    <span>₹{summary.totalGst.toFixed(2)}</span>
                                </div>
                            )}

                            <div className="summary-breakdown-row">
                                <span>Delivery Fee:</span>
                                <span>{(summary?.shippingFee === 0 || (subtotal > 1199 && !summary)) ? 'FREE' : `₹${(summary?.shippingFee || 75).toFixed(2)}`}</span>
                            </div>

                            <div className="summary-breakdown-row">
                                <span>Platform Fee:</span>
                                <span>₹{(summary?.platformFee !== undefined ? summary.platformFee : 19).toFixed(2)}</span>
                            </div>

                            <div className="summary-breakdown-row total-highlight-row">
                                <span>Final Payable Amount:</span>
                                <span>₹{currentPayable.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Shipping Information Section */}
                    <div className="checkout-section-box">
                        <h3>Shipping Information</h3>
                        
                        <div className="checkout-form-group">
                            <label>Full Name *</label>
                            <input
                                type="text"
                                placeholder="Enter full name"
                                value={shippingAddress.name}
                                onChange={e => setShippingAddress({ ...shippingAddress, name: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>Phone Number *</label>
                            <input
                                type="tel"
                                placeholder="Enter 10-digit phone number"
                                value={shippingAddress.phone}
                                onChange={e => setShippingAddress({ ...shippingAddress, phone: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>Address *</label>
                            <input
                                type="text"
                                placeholder="Enter address details"
                                value={shippingAddress.address}
                                onChange={e => setShippingAddress({ ...shippingAddress, address: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>City *</label>
                            <input
                                type="text"
                                placeholder="Enter city"
                                value={shippingAddress.city}
                                onChange={e => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>State (Place of Supply for GST) *</label>
                            <select
                                className="checkout-select"
                                value={shippingAddress.state}
                                onChange={e => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                                required
                            >
                                {INDIAN_STATES.map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>

                        <div className="checkout-form-group">
                            <label>Postal Code *</label>
                            <input
                                type="text"
                                placeholder="Enter 6-digit postal code"
                                value={shippingAddress.postalCode}
                                onChange={e => setShippingAddress({ ...shippingAddress, postalCode: e.target.value })}
                                required
                            />
                        </div>

                        <div className="checkout-form-group">
                            <label>Country *</label>
                            <input
                                type="text"
                                placeholder="Enter country"
                                value={shippingAddress.country}
                                onChange={e => setShippingAddress({ ...shippingAddress, country: e.target.value })}
                                required
                            />
                        </div>
                    </div>

                    {/* Billing Information Section */}
                    <div className="checkout-section-box">
                        <h3>Billing Information</h3>
                        <div className="billing-radio-group">
                            <label className="checkout-radio-container">
                                <input
                                    type="radio"
                                    name="billingOption"
                                    value="same"
                                    checked={billingOption === 'same'}
                                    onChange={() => setBillingOption('same')}
                                />
                                <span className="radio-custom"></span>
                                Same as Shipping Address
                            </label>

                            <label className="checkout-radio-container">
                                <input
                                    type="radio"
                                    name="billingOption"
                                    value="different"
                                    checked={billingOption === 'different'}
                                    onChange={() => setBillingOption('different')}
                                />
                                <span className="radio-custom"></span>
                                Use Different Billing Address
                            </label>
                        </div>

                        {billingOption === 'different' && (
                            <div className="nested-billing-fields animate-slide-in">
                                <div className="checkout-form-group">
                                    <label>Billing Name *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter full name"
                                        value={billingAddress.name}
                                        onChange={e => setBillingAddress({ ...billingAddress, name: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>Phone Number *</label>
                                    <input
                                        type="tel"
                                        placeholder="Enter 10-digit phone number"
                                        value={billingAddress.phone}
                                        onChange={e => setBillingAddress({ ...billingAddress, phone: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>Billing Address *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter address details"
                                        value={billingAddress.address}
                                        onChange={e => setBillingAddress({ ...billingAddress, address: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>City *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter city"
                                        value={billingAddress.city}
                                        onChange={e => setBillingAddress({ ...billingAddress, city: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>State *</label>
                                    <select
                                        className="checkout-select"
                                        value={billingAddress.state}
                                        onChange={e => setBillingAddress({ ...billingAddress, state: e.target.value })}
                                        required
                                    >
                                        {INDIAN_STATES.map(s => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="checkout-form-group">
                                    <label>Postal Code *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter postal code"
                                        value={billingAddress.postalCode}
                                        onChange={e => setBillingAddress({ ...billingAddress, postalCode: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="checkout-form-group">
                                    <label>Country *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter country"
                                        value={billingAddress.country}
                                        onChange={e => setBillingAddress({ ...billingAddress, country: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Payment Information Section */}
                    <div className="checkout-section-box">
                        <h3>Payment Information</h3>
                        <div className="checkout-form-group">
                            <label>Payment Method</label>
                            <select 
                                className="checkout-select"
                                value={paymentMethod}
                                onChange={e => setPaymentMethod(e.target.value)}
                            >
                                <option value="Razorpay">Razorpay (Cards, Netbanking, Wallets, UPI)</option>
                                <option value="UPI">Direct UPI Transfer (GPay / PhonePe / Paytm / QR)</option>
                                <option value="COD">Cash on Delivery (COD)</option>
                                <option value="Credit Card">Credit Card</option>
                                <option value="Debit Card">Debit Card</option>
                            </select>
                        </div>

                        {(paymentMethod === 'UPI' || paymentMethod === 'Direct UPI Transfer') && (
                            <div className="upi-details-container animate-slide-in">
                                <div className="upi-qr-card">
                                    <div className="upi-apps-row">
                                        <span className="upi-app-badge gpay">Google Pay</span>
                                        <span className="upi-app-badge phonepe">PhonePe</span>
                                        <span className="upi-app-badge paytm">Paytm</span>
                                        <span className="upi-app-badge bhim">BHIM UPI</span>
                                    </div>
                                    <div className="qr-code-wrapper">
                                        <img 
                                            src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`upi://pay?pa=rblastore@okicici&pn=RBLA%20Store&am=${currentPayable.toFixed(2)}&cu=INR`)}`} 
                                            alt="Scan UPI QR Code to Pay" 
                                            className="upi-qr-img"
                                        />
                                        <p className="qr-scan-text">Scan with Google Pay, PhonePe, Paytm, or BHIM to Pay <strong>₹{currentPayable.toFixed(2)}</strong></p>
                                    </div>
                                    <div className="checkout-form-group" style={{ marginBottom: 0 }}>
                                        <label>Or Enter Your UPI ID (VPA)</label>
                                        <input
                                            type="text"
                                            placeholder="e.g. mobile@upi / username@okicici"
                                            value={upiId}
                                            onChange={e => setUpiId(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Terms Agreement Checkbox */}
                    <div className="terms-checkbox-section">
                        <label className="checkout-checkbox-container">
                            <input
                                type="checkbox"
                                checked={isTermsAccepted}
                                onChange={e => setIsTermsAccepted(e.target.checked)}
                                required
                            />
                            <span className="checkbox-custom"></span>
                            <span className="terms-text-wrapper">
                                I agree to the{' '}
                                <button
                                    type="button"
                                    className="text-blue-link-btn"
                                    onClick={(e) => handleOpenPolicy(e, 'terms')}
                                >
                                    Terms and Conditions
                                </button>
                                {' '}and{' '}
                                <button
                                    type="button"
                                    className="text-blue-link-btn"
                                    onClick={(e) => handleOpenPolicy(e, 'privacy')}
                                >
                                    Privacy Policy
                                </button>
                                {' '}*
                            </span>
                        </label>
                    </div>

                    {/* Pay Action Button */}
                    <div className="checkout-modal-footer-btn-container">
                        <button
                            type="submit"
                            className="checkout-pay-submit-btn"
                            disabled={processing}
                        >
                            {processing ? (
                                <span className="btn-spinner-text">
                                    <span className="spinner"></span> Processing...
                                </span>
                            ) : (
                                <>
                                    <Lock size={16} /> Pay ₹{currentPayable.toFixed(2)}
                                </>
                            )}
                        </button>
                    </div>
                </form>

                {/* Secure Trust Badges */}
                <div className="checkout-trust-section">
                    <ShieldCheck size={14} className="text-success" />
                    <span>256-bit SSL encrypted connection. All details are kept safe.</span>
                </div>
            </div>

            {/* Policy Details Modal Overlay */}
            <PolicyModal
                isOpen={policyModalOpen}
                onClose={() => setPolicyModalOpen(false)}
                initialTab={policyTab}
            />
        </div>,
        document.body
    );
};

export default CheckoutModal;
