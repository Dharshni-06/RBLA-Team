// Architect: SP - Professional Indian GST Tax Invoice Generator

export const downloadInvoice = (order, userEmail = null) => {
    const printWindow = window.open('', '_blank', 'width=900,height=1000');
    if (!printWindow) {
        alert('Please allow popups to download or print the invoice');
        return;
    }

    const orderNumber = order.orderNumber || order._id;
    const invoiceNumber = order.invoiceNumber || ('INV-' + (order.orderNumber ? order.orderNumber.replace('ORD', '') : order._id.slice(-8).toUpperCase()));
    const rawDate = order.invoiceDate || order.orderDate || order.orderedDate || order.createdAt || new Date();
    const invoiceDate = new Date(rawDate).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    // Address extraction
    const shipping = order.shippingAddress || {};
    const customerName = shipping.fullName || shipping.name || order.customerName || 'Valued Customer';
    const placeOfSupply = order.placeOfSupply || shipping.state || 'Tamil Nadu';
    const sellerState = order.sellerState || 'Tamil Nadu';
    const sellerGstin = order.sellerGstin || '33AAAAA0000A1Z5';
    const isInterState = order.isInterState !== undefined 
        ? order.isInterState 
        : (placeOfSupply.trim().toLowerCase() !== sellerState.trim().toLowerCase());

    // Product rows formatting
    const products = order.products || order.items || [];
    let computedTaxableSubtotal = 0;
    let computedTotalGst = 0;

    const itemRows = products.map((item, index) => {
        const prod = item.product || {};
        const name = prod.name || item.name || item.productName || 'Handcrafted Textile Product';
        const hsnCode = prod.hsnCode || item.hsnCode || '5208';
        const qty = Number(item.quantity || 1);
        const unitPrice = Number(item.price || prod.new_price || 0);
        const itemTotal = unitPrice * qty;
        const gstRate = Number(prod.gstRate || item.gstRate || order.gstRate || 5);

        // Tax calculation per item
        const itemTax = Number(((itemTotal * gstRate) / 100).toFixed(2));
        computedTaxableSubtotal += itemTotal;
        computedTotalGst += itemTax;

        // Seller resolution
        const storeName = prod.store || item.store || order.store || 'Unity Threads Central';

        return `
            <tr>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eef2f5; text-align: center; font-size: 12px;">${index + 1}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eef2f5; text-align: left; vertical-align: top;">
                    <div style="font-weight: 600; color: #1e293b; font-size: 13px;">${name}</div>
                    <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Store: ${storeName}</div>
                </td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eef2f5; text-align: center; color: #475569; font-size: 12px;">${hsnCode}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eef2f5; text-align: center; color: #1e293b; font-size: 12px; font-weight: 600;">${qty}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eef2f5; text-align: right; color: #475569; font-size: 12px;">₹${unitPrice.toFixed(2)}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eef2f5; text-align: right; color: #1e293b; font-size: 12px;">₹${itemTotal.toFixed(2)}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eef2f5; text-align: center; color: #475569; font-size: 12px;">${gstRate}%</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eef2f5; text-align: right; color: #475569; font-size: 12px;">₹${itemTax.toFixed(2)}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid #eef2f5; text-align: right; font-weight: 700; color: #1e293b; font-size: 12px;">₹${(itemTotal + itemTax).toFixed(2)}</td>
            </tr>
        `;
    }).join('');

    // Totals snapshot from order or calculated
    const subtotal = order.subtotal !== undefined ? order.subtotal : computedTaxableSubtotal;
    const taxableAmount = order.taxableAmount !== undefined ? order.taxableAmount : computedTaxableSubtotal;
    const totalGst = order.totalGst !== undefined ? order.totalGst : computedTotalGst;
    const cgst = order.cgst !== undefined ? order.cgst : (isInterState ? 0 : Number((totalGst / 2).toFixed(2)));
    const sgst = order.sgst !== undefined ? order.sgst : (isInterState ? 0 : Number((totalGst - cgst).toFixed(2)));
    const igst = order.igst !== undefined ? order.igst : (isInterState ? totalGst : 0);

    // Compute distinct rate percentages for labels
    const uniqueRates = [...new Set(products.map(p => Number((p.product || p).gstRate || order.gstRate || 5)))].sort((a,b) => a-b);
    const gstRateLabel = uniqueRates.length > 0 ? uniqueRates.map(r => `${r}%`).join(', ') : '5%';
    const cgstRateLabel = uniqueRates.length > 0 ? uniqueRates.map(r => `${r / 2}%`).join(', ') : '2.5%';
    const sgstRateLabel = uniqueRates.length > 0 ? uniqueRates.map(r => `${r / 2}%`).join(', ') : '2.5%';
    const igstRateLabel = uniqueRates.length > 0 ? uniqueRates.map(r => `${r}%`).join(', ') : '5%';

    const shippingFee = order.shippingFee !== undefined ? order.shippingFee : (subtotal > 1199 ? 0 : 75);
    const platformFee = order.platformFee !== undefined ? order.platformFee : 19;
    const grandTotal = order.totalPrice !== undefined ? order.totalPrice : (order.totalAmount !== undefined ? order.totalAmount : (taxableAmount + totalGst + shippingFee + platformFee));

    const htmlContent = `
        <!DOCTYPE html>
        <html lang="en">
            <head>
                <meta charset="utf-8" />
                <title>GST Tax Invoice - ${invoiceNumber}</title>
                <style>
                    body {
                        font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                        color: #1e293b;
                        margin: 0;
                        padding: 30px;
                        background-color: #f8fafc;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    .invoice-box {
                        max-width: 840px;
                        margin: auto;
                        padding: 32px;
                        background: #ffffff;
                        border: 1px solid #e2e8f0;
                        border-radius: 8px;
                        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
                        font-size: 13px;
                        line-height: 1.5;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                    }
                    .header-table td {
                        padding-bottom: 20px;
                        vertical-align: top;
                    }
                    .title-brand {
                        font-size: 24px;
                        font-weight: 800;
                        color: #0055ff;
                        letter-spacing: -0.5px;
                    }
                    .tagline {
                        font-size: 11px;
                        color: #64748b;
                        font-weight: 500;
                        margin-top: 2px;
                    }
                    .invoice-badge-title {
                        font-size: 20px;
                        font-weight: 800;
                        color: #0f172a;
                        text-transform: uppercase;
                        letter-spacing: 0.5px;
                    }
                    .divider {
                        border: 0;
                        border-top: 1px solid #e2e8f0;
                        margin: 16px 0;
                    }
                    .info-grid {
                        width: 100%;
                        margin-bottom: 20px;
                    }
                    .info-grid td {
                        vertical-align: top;
                        width: 50%;
                        padding: 8px 12px;
                        background: #f8fafc;
                        border-radius: 6px;
                    }
                    .info-title {
                        font-size: 11px;
                        font-weight: 700;
                        color: #475569;
                        text-transform: uppercase;
                        letter-spacing: 0.5px;
                        margin-bottom: 4px;
                    }
                    .items-table {
                        margin-top: 20px;
                        margin-bottom: 24px;
                        border: 1px solid #e2e8f0;
                    }
                    .items-table th {
                        background: #f1f5f9;
                        border-bottom: 1.5px solid #cbd5e1;
                        padding: 10px 8px;
                        font-size: 11px;
                        font-weight: 700;
                        text-transform: uppercase;
                        color: #334155;
                        letter-spacing: 0.5px;
                    }
                    .totals-table {
                        width: 48%;
                        margin-left: auto;
                        margin-bottom: 30px;
                    }
                    .totals-table td {
                        padding: 6px 8px;
                        font-size: 13px;
                    }
                    .grand-total-row td {
                        font-size: 16px;
                        font-weight: 800;
                        color: #0055ff;
                        border-top: 2px solid #0055ff;
                        padding-top: 8px;
                    }
                    .gst-summary-box {
                        background: #eff6ff;
                        border: 1px solid #bfdbfe;
                        border-radius: 6px;
                        padding: 12px 16px;
                        margin-bottom: 24px;
                        font-size: 12px;
                    }
                    .footer-note {
                        text-align: center;
                        font-size: 11px;
                        color: #94a3b8;
                        border-top: 1px solid #e2e8f0;
                        padding-top: 18px;
                        line-height: 1.6;
                    }
                    @media print {
                        body {
                            background-color: #fff;
                            padding: 0;
                        }
                        .invoice-box {
                            border: none;
                            box-shadow: none;
                            padding: 0;
                            max-width: 100%;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="invoice-box">
                    <!-- Header -->
                    <table class="header-table">
                        <tr>
                            <td>
                                <div class="title-brand">RBLA - Unity Threads</div>
                                <div class="tagline">Empowering Artisans & Handloom Entrepreneurs</div>
                                <div style="margin-top: 8px; font-size: 12px; color: #475569;">
                                    <strong>State:</strong> ${sellerState} | <strong>GSTIN:</strong> ${sellerGstin}
                                </div>
                            </td>
                            <td style="text-align: right;">
                                <div class="invoice-badge-title">TAX INVOICE</div>
                                <div style="font-size: 12px; color: #64748b; margin-top: 4px;">(Original for Recipient)</div>
                                <div style="font-size: 12px; color: #0055ff; font-weight: 600; margin-top: 2px;">
                                    ${isInterState ? 'Inter-State Supply (IGST)' : 'Intra-State Supply (CGST + SGST)'}
                                </div>
                            </td>
                        </tr>
                    </table>

                    <hr class="divider" />

                    <!-- Recipient & Order Details Grid -->
                    <table class="info-grid">
                        <tr>
                            <td style="margin-right: 8px;">
                                <div class="info-title">Billed & Shipped To:</div>
                                <div style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 2px;">${customerName}</div>
                                <div style="color: #334155;">
                                    ${shipping.address || 'N/A'}<br />
                                    ${shipping.city || ''}${shipping.state ? ', ' + shipping.state : ''} - ${shipping.postalCode || shipping.pincode || ''}<br />
                                    <strong>Phone:</strong> ${shipping.phone || 'N/A'}<br />
                                    <strong>Email:</strong> ${order.customerEmail || order.user?.email || userEmail || 'N/A'}<br />
                                    <strong>Place of Supply (State):</strong> ${placeOfSupply}
                                </div>
                            </td>
                            <td>
                                <div class="info-title">Invoice & Payment Info:</div>
                                <div style="color: #334155; line-height: 1.6;">
                                    <strong>Invoice No:</strong> ${invoiceNumber}<br />
                                    <strong>Order Reference:</strong> ${orderNumber}<br />
                                    <strong>Invoice Date:</strong> ${invoiceDate}<br />
                                    <strong>Payment Mode:</strong> ${order.paymentMethod || 'Razorpay'}<br />
                                    <strong>Payment Status:</strong> <span style="font-weight: 700; color: ${order.paymentStatus === 'Paid' ? '#16a34a' : '#ea580c'};">${order.paymentStatus || 'Pending'}</span><br />
                                    ${order.razorpay_payment_id && order.razorpay_payment_id !== 'COD' ? `<strong>Transaction ID:</strong> ${order.razorpay_payment_id}` : ''}
                                </div>
                            </td>
                        </tr>
                    </table>

                    <!-- Items Table -->
                    <table class="items-table">
                        <thead>
                            <tr>
                                <th style="width: 5%; text-align: center;">#</th>
                                <th style="width: 32%; text-align: left;">Item Description</th>
                                <th style="width: 10%; text-align: center;">HSN</th>
                                <th style="width: 6%; text-align: center;">Qty</th>
                                <th style="width: 11%; text-align: right;">Unit Rate</th>
                                <th style="width: 12%; text-align: right;">Taxable Val</th>
                                <th style="width: 8%; text-align: center;">GST %</th>
                                <th style="width: 8%; text-align: right;">Tax (₹)</th>
                                <th style="width: 12%; text-align: right;">Total (₹)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemRows}
                        </tbody>
                    </table>

                    <!-- GST Tax Summary Box -->
                    <div class="gst-summary-box">
                        <strong style="color: #1e40af;">Tax Breakdown (${isInterState ? `IGST @ ${igstRateLabel} Applicable` : `CGST @ ${cgstRateLabel} & SGST @ ${sgstRateLabel} Applicable`}):</strong>
                        <div style="display: flex; justify-content: space-between; margin-top: 6px;">
                            <span>Taxable Value: <strong>₹${taxableAmount.toFixed(2)}</strong></span>
                            ${isInterState ? (
                                `<span>IGST (${igstRateLabel}): <strong>₹${igst.toFixed(2)}</strong></span>`
                            ) : (
                                `<span>CGST (${cgstRateLabel}): <strong>₹${cgst.toFixed(2)}</strong> &nbsp;|&nbsp; SGST (${sgstRateLabel}): <strong>₹${sgst.toFixed(2)}</strong></span>`
                            )}
                            <span>Total Tax Charged: <strong>₹${totalGst.toFixed(2)}</strong></span>
                        </div>
                    </div>

                    <!-- Totals Table -->
                    <table class="totals-table">
                        <tr>
                            <td style="color: #64748b;">Subtotal (Taxable):</td>
                            <td style="text-align: right; font-weight: 600;">₹${taxableAmount.toFixed(2)}</td>
                        </tr>
                        ${isInterState ? (
                            `<tr>
                                <td style="color: #0055ff;">IGST (${igstRateLabel}):</td>
                                <td style="text-align: right; font-weight: 600; color: #0055ff;">₹${igst.toFixed(2)}</td>
                            </tr>`
                        ) : (
                            `<tr>
                                <td style="color: #0055ff;">CGST (${cgstRateLabel}):</td>
                                <td style="text-align: right; font-weight: 600; color: #0055ff;">₹${cgst.toFixed(2)}</td>
                            </tr>
                            <tr>
                                <td style="color: #0055ff;">SGST (${sgstRateLabel}):</td>
                                <td style="text-align: right; font-weight: 600; color: #0055ff;">₹${sgst.toFixed(2)}</td>
                            </tr>`
                        )}
                        <tr>
                            <td style="color: #64748b;">Shipping & Handling:</td>
                            <td style="text-align: right; font-weight: 600;">${shippingFee === 0 ? 'FREE' : `₹${shippingFee.toFixed(2)}`}</td>
                        </tr>
                        <tr>
                            <td style="color: #64748b;">Platform Convenience Fee:</td>
                            <td style="text-align: right; font-weight: 600;">₹${platformFee.toFixed(2)}</td>
                        </tr>
                        <tr class="grand-total-row">
                            <td>Grand Total (INR):</td>
                            <td style="text-align: right;">₹${grandTotal.toFixed(2)}</td>
                        </tr>
                    </table>

                    <!-- Legal & Thank You Footer -->
                    <div class="footer-note">
                        This is a computer-generated tax invoice issued under the Goods and Services Tax Rules, India.<br />
                        No physical signature is required. All disputes are subject to the jurisdiction of courts in Chennai, Tamil Nadu.<br />
                        Thank you for supporting community entrepreneurship with Unity Threads!
                    </div>
                </div>

                <script>
                    window.onload = function() {
                        setTimeout(function() {
                            window.print();
                        }, 300);
                    }
                </script>
            </body>
        </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
};
