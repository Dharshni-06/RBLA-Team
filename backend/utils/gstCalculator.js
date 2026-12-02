// Architect: SP - Indian GST Calculation Engine
/**
 * Decimal-safe rounding to 2 decimal places
 */
const round2 = (val) => {
    return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
};

/**
 * Standard Indian State Normalization
 */
const normalizeState = (stateStr) => {
    if (!stateStr || typeof stateStr !== 'string') return 'Tamil Nadu';
    const trimmed = stateStr.trim().toLowerCase();
    
    // Common abbreviations / aliases
    const stateMap = {
        'tn': 'Tamil Nadu',
        'tamilnadu': 'Tamil Nadu',
        'tamil nadu': 'Tamil Nadu',
        'ka': 'Karnataka',
        'karnataka': 'Karnataka',
        'kl': 'Kerala',
        'kerala': 'Kerala',
        'ap': 'Andhra Pradesh',
        'andhra pradesh': 'Andhra Pradesh',
        'ts': 'Telangana',
        'telangana': 'Telangana',
        'mh': 'Maharashtra',
        'maharashtra': 'Maharashtra',
        'dl': 'Delhi',
        'delhi': 'Delhi',
        'new delhi': 'Delhi',
        'wb': 'West Bengal',
        'west bengal': 'West Bengal',
        'gj': 'Gujarat',
        'gujarat': 'Gujarat',
        'rj': 'Rajasthan',
        'rajasthan': 'Rajasthan',
        'up': 'Uttar Pradesh',
        'uttar pradesh': 'Uttar Pradesh',
        'mp': 'Madhya Pradesh',
        'madhya pradesh': 'Madhya Pradesh',
        'hr': 'Haryana',
        'haryana': 'Haryana',
        'pb': 'Punjab',
        'punjab': 'Punjab',
        'or': 'Odisha',
        'odisha': 'Odisha',
        'br': 'Bihar',
        'bihar': 'Bihar',
        'as': 'Assam',
        'assam': 'Assam',
        'ga': 'Goa',
        'goa': 'Goa'
    };

    return stateMap[trimmed] || stateStr.trim();
};

/**
 * Calculate GST for a single item
 * @param {Object} item - { price, quantity, gstRate, isTaxInclusive, hsnCode, name, store }
 * @param {Boolean} isInterState - true if IGST, false if CGST + SGST
 */
const calculateItemGst = (item, isInterState = false) => {
    const quantity = Math.max(1, parseInt(item.quantity !== undefined ? item.quantity : (item.qty || 1), 10) || 1);
    const unitPrice = round2(item.price !== undefined ? item.price : (item.unitPrice !== undefined ? item.unitPrice : (item.new_price || 0)));
    const gstRate = item.gstRate !== undefined ? Math.max(0, Number(item.gstRate)) : 5; // default 5%
    const isTaxInclusive = Boolean(item.isTaxInclusive);

    let taxableAmount = 0;
    let gstAmount = 0;
    let itemTotalWithTax = 0;

    if (gstRate === 0) {
        // Exempt / Zero-rated supply
        taxableAmount = round2(unitPrice * quantity);
        gstAmount = 0;
        itemTotalWithTax = taxableAmount;
    } else if (isTaxInclusive) {
        // Price already includes GST: taxable = gross / (1 + (rate / 100))
        const gross = round2(unitPrice * quantity);
        taxableAmount = round2(gross / (1 + (gstRate / 100)));
        gstAmount = round2(gross - taxableAmount);
        itemTotalWithTax = gross;
    } else {
        // Price is exclusive of GST (standard): taxable = price * qty; gst = taxable * (rate / 100)
        taxableAmount = round2(unitPrice * quantity);
        gstAmount = round2(taxableAmount * (gstRate / 100));
        itemTotalWithTax = round2(taxableAmount + gstAmount);
    }

    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    if (isInterState) {
        igst = gstAmount;
        cgst = 0;
        sgst = 0;
    } else {
        igst = 0;
        cgst = round2(gstAmount / 2);
        sgst = round2(gstAmount - cgst); // Prevents rounding 1-paisa drift
    }

    return {
        unitPrice,
        quantity,
        gstRate,
        isTaxInclusive,
        hsnCode: item.hsnCode || '5208',
        taxableAmount,
        totalGst: gstAmount,
        cgst,
        sgst,
        igst,
        totalWithTax: itemTotalWithTax,
        store: item.store || 'entrepreneur 1'
    };
};

/**
 * Calculate complete GST and order summary
 * @param {Array} items - List of items [{ productid, price, quantity, gstRate, isTaxInclusive, store, productName }]
 * @param {Object} shippingAddress - { state, city, pincode, ... }
 * @param {Object} options - { discount, sellerState, customShippingFee, customPlatformFee }
 */
const calculateOrderSummary = (arg1 = [], arg2 = {}, arg3 = {}) => {
    let items = [];
    let shippingAddress = {};
    let options = {};

    if (arg1 && !Array.isArray(arg1) && typeof arg1 === 'object' && arg1.items) {
        items = Array.isArray(arg1.items) ? arg1.items : [];
        shippingAddress = arg1.shippingAddress || { state: arg1.shippingState };
        options = {
            ...arg1,
            shippingFee: arg1.shippingFee,
            platformFee: arg1.platformFee,
            discount: arg1.discount,
            sellerState: arg1.sellerState
        };
    } else {
        items = Array.isArray(arg1) ? arg1 : [];
        shippingAddress = typeof arg2 === 'string' ? { state: arg2 } : (arg2 || {});
        options = arg3 || {};
    }

    const defaultSellerState = process.env.SELLER_STATE || 'Tamil Nadu';
    const sellerState = normalizeState(options.sellerState || defaultSellerState);
    const placeOfSupply = normalizeState(shippingAddress?.state || shippingAddress?.city || defaultSellerState);

    // Intra-state vs Inter-state supply determination
    const isInterState = sellerState.toLowerCase() !== placeOfSupply.toLowerCase();

    let subtotal = 0;
    let taxableAmount = 0;
    let totalGst = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    const itemSummaries = [];
    const storesSet = new Set();

    items.forEach((item) => {
        const itemResult = calculateItemGst(item, isInterState);
        itemSummaries.push({
            ...item,
            ...itemResult
        });

        subtotal = round2(subtotal + (itemResult.unitPrice * itemResult.quantity));
        taxableAmount = round2(taxableAmount + itemResult.taxableAmount);
        totalGst = round2(totalGst + itemResult.totalGst);
        totalCgst = round2(totalCgst + itemResult.cgst);
        totalSgst = round2(totalSgst + itemResult.sgst);
        totalIgst = round2(totalIgst + itemResult.igst);

        if (itemResult.store) {
            storesSet.add(itemResult.store);
        }
    });

    // Standard business rules for Shipping and Platform Fee
    // Free shipping on orders above ₹1199, else ₹75
    const shippingFee = options.shippingFee !== undefined
        ? Number(options.shippingFee)
        : (options.customShippingFee !== undefined 
            ? Number(options.customShippingFee) 
            : (subtotal > 1199 ? 0 : 75));

    // Standard platform fee of ₹19
    const platformFee = options.platformFee !== undefined
        ? Number(options.platformFee)
        : (options.customPlatformFee !== undefined 
            ? Number(options.customPlatformFee) 
            : 19);

    const discount = round2(Number(options.discount || 0));

    // Calculate final payable total
    // (taxableAmount + totalGst) represents gross product price + tax
    const totalBeforeFees = round2(taxableAmount + totalGst - discount);
    const finalTotal = round2(totalBeforeFees + shippingFee + platformFee);

    // Extract unique rates and rate tiers
    const uniqueRates = [...new Set(itemSummaries.map(it => it.gstRate))].sort((a, b) => a - b);
    const gstRateLabel = uniqueRates.length > 0 ? uniqueRates.map(r => `${r}%`).join(', ') : '5%';
    const cgstRateLabel = uniqueRates.length > 0 ? uniqueRates.map(r => `${round2(r / 2)}%`).join(', ') : '2.5%';
    const sgstRateLabel = uniqueRates.length > 0 ? uniqueRates.map(r => `${round2(r / 2)}%`).join(', ') : '2.5%';
    const igstRateLabel = uniqueRates.length > 0 ? uniqueRates.map(r => `${r}%`).join(', ') : '5%';

    const rateWise = itemSummaries.reduce((acc, it) => {
        const r = it.gstRate;
        if (!acc[r]) {
            acc[r] = {
                rate: r,
                gstRate: r,
                cgstRate: isInterState ? 0 : round2(r / 2),
                sgstRate: isInterState ? 0 : round2(r / 2),
                igstRate: isInterState ? r : 0,
                taxable: 0,
                gst: 0,
                cgst: 0,
                sgst: 0,
                igst: 0
            };
        }
        acc[r].taxable = round2(acc[r].taxable + it.taxableAmount);
        acc[r].gst = round2(acc[r].gst + it.totalGst);
        acc[r].cgst = round2(acc[r].cgst + it.cgst);
        acc[r].sgst = round2(acc[r].sgst + it.sgst);
        acc[r].igst = round2(acc[r].igst + it.igst);
        return acc;
    }, {});

    const rateTiers = Object.values(rateWise);

    return {
        sellerState,
        placeOfSupply,
        isInterState,
        supplyType: isInterState ? 'Inter-State Supply (IGST)' : 'Intra-State Supply (CGST + SGST)',
        sellerGstin: process.env.SELLER_GSTIN || '33AAAAA0000A1Z5',
        subtotal: round2(subtotal),
        taxableAmount: round2(taxableAmount),
        totalGst: round2(totalGst),
        cgst: round2(totalCgst),
        sgst: round2(totalSgst),
        igst: round2(totalIgst),
        shippingFee: round2(shippingFee),
        platformFee: round2(platformFee),
        discount: round2(discount),
        finalTotal: round2(finalTotal),
        grandTotal: round2(finalTotal),
        gstRateLabel,
        cgstRateLabel,
        sgstRateLabel,
        igstRateLabel,
        uniqueRates,
        rateTiers,
        items: itemSummaries,
        stores: Array.from(storesSet),
        taxBreakdown: {
            rateWise,
            rateTiers
        }
    };
};

module.exports = {
    round2,
    normalizeState,
    calculateItemGst,
    calculateOrderSummary,
    calculateGst: calculateOrderSummary
};
