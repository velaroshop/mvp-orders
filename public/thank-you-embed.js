/**
 * Thank You Page Embed Script
 *
 * This script handles post-purchase upsell offers and confirmation messages
 * on the thank you page after order placement.
 *
 * Usage:
 * <script src="https://app.ecom-society.com/thank-you-embed.js"></script>
 * <div id="{ORG_SLUG}-thank-you"></div>
 *
 * The script reads the order ID from URL query parameter: ?order=xxx
 */

(function() {
  'use strict';

  // Auto-detect domain from the script's own URL (works with any domain)
  const API_DOMAIN = (function() {
    try {
      const scriptSrc = document.currentScript && document.currentScript.src;
      if (scriptSrc) {
        const url = new URL(scriptSrc);
        return url.origin;
      }
    } catch (e) {}
    return 'https://mvp-orders.vercel.app';
  })();

  /**
   * Get URL query parameter by name
   */
  function getQueryParam(name) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(name);
  }

  /**
   * State management
   */
  let orderData = null;
  let countdown = 0;
  let countdownInterval = null;
  let isPreviewMode = false;
  let thankYouContainer = null;

  /**
   * Fetch order data from API
   */
  async function fetchOrderData(orderId) {
    try {
      const response = await fetch(`${API_DOMAIN}/api/thank-you/verify?order=${orderId}`);

      if (!response.ok) {
        throw new Error('Failed to fetch order data');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching order data:', error);
      return null;
    }
  }

  /**
   * Handle postsale acceptance
   */
  async function handleAcceptPostsale(orderId, upsell) {
    // Disable both buttons to prevent multiple clicks
    const acceptBtn = document.getElementById('accept-postsale-btn');
    const declineBtn = document.getElementById('decline-postsale-btn');

    if (acceptBtn) {
      acceptBtn.disabled = true;
      acceptBtn.style.opacity = '0.5';
      acceptBtn.style.cursor = 'not-allowed';
      acceptBtn.textContent = 'SE PROCESEAZĂ...';
    }
    if (declineBtn) {
      declineBtn.disabled = true;
      declineBtn.style.opacity = '0.5';
      declineBtn.style.cursor = 'not-allowed';
    }

    try {
      const response = await fetch(`${API_DOMAIN}/api/orders/${orderId}/add-postsale-upsell`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          upsellId: upsell.id,
          title: upsell.title,
          quantity: upsell.quantity,
          price: upsell.price,
          productId: upsell.productId,
          productSku: upsell.productSku,
          productName: upsell.productName,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to add postsale upsell');
      }

      // Show confirmation message with accepted postsale upsell
      showConfirmationMessage(orderData.customerName, {
        name: upsell.productName || upsell.title,
        quantity: upsell.quantity,
        price: upsell.price,
      });
    } catch (error) {
      console.error('Error adding postsale:', error);

      // Re-enable buttons on error
      if (acceptBtn) {
        acceptBtn.disabled = false;
        acceptBtn.style.opacity = '1';
        acceptBtn.style.cursor = 'pointer';
        acceptBtn.textContent = 'DA, ADAUGĂ LA OFERTĂ';
      }
      if (declineBtn) {
        declineBtn.disabled = false;
        declineBtn.style.opacity = '1';
        declineBtn.style.cursor = 'pointer';
      }

      alert('A apărut o eroare. Te rugăm să reîncarci pagina.');
    }
  }

  /**
   * Handle postsale decline
   */
  async function handleDeclinePostsale(orderId) {
    // Disable both buttons to prevent multiple clicks
    const acceptBtn = document.getElementById('accept-postsale-btn');
    const declineBtn = document.getElementById('decline-postsale-btn');

    if (acceptBtn) {
      acceptBtn.disabled = true;
      acceptBtn.style.opacity = '0.5';
      acceptBtn.style.cursor = 'not-allowed';
    }
    if (declineBtn) {
      declineBtn.disabled = true;
      declineBtn.style.opacity = '0.5';
      declineBtn.style.cursor = 'not-allowed';
      declineBtn.textContent = 'SE PROCESEAZĂ...';
    }

    try {
      const response = await fetch(`${API_DOMAIN}/api/orders/${orderId}/finalize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to finalize order');
      }

      // Show confirmation message
      showConfirmationMessage(orderData.customerName);
    } catch (error) {
      console.error('Error finalizing order:', error);

      // Re-enable buttons on error
      if (acceptBtn) {
        acceptBtn.disabled = false;
        acceptBtn.style.opacity = '1';
        acceptBtn.style.cursor = 'pointer';
      }
      if (declineBtn) {
        declineBtn.disabled = false;
        declineBtn.style.opacity = '1';
        declineBtn.style.cursor = 'pointer';
        declineBtn.textContent = 'NU MĂ INTERESEAZĂ';
      }

      alert('A apărut o eroare. Te rugăm să reîncarci pagina.');
    }
  }

  /**
   * Render postsale offer - SPECTACULAR DESIGN
   */
  /**
   * Make the widget edge-to-edge: break out of the theme's page container and paint the page
   * in the widget's dark colour so no white margins remain. Runs only on the thank-you page.
   */
  function applyFullBleed(container) {
    try {
      container.style.width = '100vw';
      container.style.maxWidth = '100vw';
      container.style.position = 'relative';
      container.style.left = '50%';
      container.style.marginLeft = '-50vw';
      container.style.marginRight = '-50vw';
      document.documentElement.style.background = '#0f172a';
      document.body.style.background = '#0f172a';
      document.body.style.overflowX = 'hidden';
    } catch (e) {}
  }

  function renderPostsaleOffer(container, data) {
    const upsell = data.postsaleUpsells[0]; // Take first upsell
    const colors = data.storeColors;

    // Calculate countdown
    const expiresAt = new Date(data.queueExpiresAt).getTime();
    const now = Date.now();
    countdown = Math.max(0, Math.floor((expiresAt - now) / 1000));

    // Calculate discount percentage
    // price is per piece; the offer costs price x quantity and srp is the list price of the whole offer
    const offerPieces = Math.max(1, Number(upsell.quantity) || 1);
    const offerTotal = upsell.price * offerPieces;
    const discountPercent = upsell.srp > offerTotal ? Math.round(((upsell.srp - offerTotal) / upsell.srp) * 100) : 0;
    const offerUnitNote = offerPieces > 1 ? `${offerPieces} buc. × ${upsell.price.toFixed(2)} Lei` : '';

    // Generate sparkle particles
    let particlesHtml = '';
    for (let i = 0; i < 20; i++) {
      const left = Math.random() * 100;
      const top = Math.random() * 100;
      const delay = Math.random() * 3;
      const size = Math.random() * 4 + 2;
      particlesHtml += `<div style="position: absolute; left: ${left}%; top: ${top}%; width: ${size}px; height: ${size}px; background: rgba(255, 215, 0, 0.6); border-radius: 50%; animation: sparkle 3s ease-in-out ${delay}s infinite;"></div>`;
    }

    const html = `
      <div style="min-height: 100vh; display: flex; align-items: flex-start; justify-content: center; background: linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; overflow: hidden; position: relative; padding-top: 4px;">

        <!-- Animated sparkles/particles background -->
        <div style="position: absolute; inset: 0; overflow: hidden; pointer-events: none;">
          ${particlesHtml}
        </div>

        <!-- Main content - fits mobile screen -->
        <div style="position: relative; z-index: 10; width: 100%; max-width: 400px; padding: 16px; display: flex; flex-direction: column; align-items: center;">

          <!-- 1. ORDER CONFIRMED -->
          <div style="display: inline-flex; align-items: center; gap: 6px; background: rgba(34, 197, 94, 0.15); border: 1px solid rgba(34, 197, 94, 0.4); border-radius: 8px; padding: 6px 14px; margin-bottom: 6px;">
            <svg style="width: 16px; height: 16px; color: #22c55e; flex-shrink: 0;" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>
            <span style="font-size: 13px; font-weight: 700; color: #22c55e;">COMANDA TA A FOST TRIMISĂ CU SUCCES!</span>
          </div>

          <!-- 2. OFFER UNLOCKED -->
          <div style="text-align: center; margin-bottom: 4px;">
            <span style="font-size: 20px; font-weight: 800; color: #FFD700; text-shadow: 0 0 15px #FFD700, 0 0 30px #FFA500, 0 2px 4px rgba(0,0,0,0.5); display: block; line-height: 1.2; letter-spacing: 0.5px; margin-bottom: 4px;">
              AI DEBLOCAT O OFERTĂ SPECIALĂ!
            </span>
          </div>

          <!-- 3. COUNTDOWN TIMER -->
          <div style="display: inline-flex; align-items: center; gap: 6px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 6px; padding: 5px 12px; margin-bottom: 10px;">
            <span style="font-size: 12px; font-weight: 600; color: #f87171; letter-spacing: 0.5px;">OFERTA EXPIRĂ ÎN</span>
            <span id="countdown-timer" style="font-size: 14px; font-weight: 800; color: #fca5a5; font-variant-numeric: tabular-nums;">${Math.floor(countdown / 60)}:${String(countdown % 60).padStart(2, '0')}</span>
          </div>

          <!-- PRODUCT IMAGE with glow effect -->
          ${upsell.mediaUrl ? `
            <div style="position: relative; width: 92%; margin-bottom: 16px;">
              <div style="position: absolute; inset: -4px; background: linear-gradient(135deg, #ffd700, #ff6b6b, #ffd700); border-radius: 20px; filter: blur(15px); opacity: 0.6; animation: pulse 3s ease-in-out infinite;"></div>
              <img src="${upsell.mediaUrl}" alt="${upsell.title}" style="position: relative; width: 100%; height: auto; border-radius: 16px; box-shadow: 0 20px 40px rgba(0,0,0,0.4);">

              <!-- Discount badge on image - GREEN -->
              ${discountPercent > 0 ? `<div style="position: absolute; top: -10px; right: -10px; background: linear-gradient(135deg, #22c55e, #15803d); color: white; border-radius: 50%; width: 70px; height: 70px; display: flex; flex-direction: column; align-items: center; justify-content: center; font-weight: 900; box-shadow: 0 4px 15px rgba(34, 197, 94, 0.5); animation: bounce 1s ease-in-out infinite;">
                <span style="font-size: 20px; line-height: 1;">-${discountPercent}%</span>
              </div>` : ''}
            </div>
          ` : ''}

          <!-- OFFER TITLE -->
          <h2 style="font-size: 20px; font-weight: 700; color: white; text-align: center; margin: 0 0 8px 0; line-height: 1.3;">
            ${offerPieces > 1 ? `<span style="font-size: 26px; font-weight: 900; color: #22c55e;">${offerPieces}× </span>` : ''}${upsell.title}
          </h2>

          <!-- OFFER DESCRIPTION -->
          ${upsell.description ? `
            <p style="font-size: 14px; color: #cbd5e1; text-align: center; margin: 0 0 16px 0; line-height: 1.5; padding: 0 8px;">
              ${upsell.description}
            </p>
          ` : ''}

          <!-- PRICE SECTION -->
          <div style="text-align: center; margin-bottom: 16px;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap;">
              <span style="font-size: 32px; font-weight: 900; color: #22c55e; text-shadow: 0 0 20px rgba(34, 197, 94, 0.5);">${offerTotal.toFixed(2)} LEI</span>
              <span style="font-size: 14px; font-weight: 700; color: #cbd5e1; letter-spacing: 0.5px;">REDUS DE LA</span>
              <span style="font-size: 18px; font-weight: 600; color: #f87171;">${upsell.srp.toFixed(2)} LEI</span>
            </div>
            ${offerUnitNote ? `<div style="margin-top: 8px;"><span style="display: inline-block; padding: 5px 14px; border-radius: 999px; border: 1px solid rgba(34, 197, 94, 0.5); background: rgba(34, 197, 94, 0.12); color: #4ade80; font-size: 16px; font-weight: 800;">${offerUnitNote}</span></div>` : ''}
          </div>

          <!-- URGENCY MESSAGE -->
          <p style="font-size: 14px; color: #fbbf24; text-align: center; margin: 0 0 20px 0; font-weight: 600;">
            Această ofertă dispare când părăsești pagina!
          </p>

          <!-- ACTION BUTTONS - Stacked -->
          <div style="width: 100%; display: flex; flex-direction: column; gap: 12px;">
            <button
              id="decline-postsale-btn"
              style="width: 100%; background: rgba(100, 116, 139, 0.15); color: #cbd5e1; border: 1px solid #475569; padding: 14px 24px; font-size: 15px; font-weight: 600; border-radius: 12px; cursor: pointer; transition: all 0.3s;"
              onmouseover="this.style.background='rgba(100, 116, 139, 0.25)'; this.style.color='#e2e8f0';"
              onmouseout="this.style.background='rgba(100, 116, 139, 0.15)'; this.style.color='#cbd5e1';"
            >
              NU DORESC OFERTA SPECIALĂ
            </button>
            <button
              id="accept-postsale-btn"
              style="width: 100%; background: linear-gradient(135deg, #22c55e, #16a34a); color: white; border: none; padding: 18px 24px; font-size: 18px; font-weight: 800; border-radius: 12px; cursor: pointer; box-shadow: 0 4px 20px rgba(34, 197, 94, 0.4); transition: all 0.3s; text-transform: uppercase; letter-spacing: 0.5px;"
              onmouseover="this.style.transform='scale(1.02)'; this.style.boxShadow='0 6px 25px rgba(34, 197, 94, 0.5)';"
              onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 4px 20px rgba(34, 197, 94, 0.4)';"
            >
              DA, ADAUGĂ LA COMANDĂ
            </button>
          </div>
        </div>
      </div>

      <style>
        @keyframes sparkle {
          0%, 100% { opacity: 0; transform: scale(0); }
          50% { opacity: 1; transform: scale(1); }
        }
        @keyframes shimmer {
          0%, 100% { filter: brightness(1); }
          50% { filter: brightness(1.2); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
        @keyframes bounce {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-5px) rotate(3deg); }
        }
      </style>
    `;

    container.innerHTML = html;
    applyFullBleed(container);

    // Attach event listeners
    const acceptBtn = document.getElementById('accept-postsale-btn');
    const declineBtn = document.getElementById('decline-postsale-btn');

    if (acceptBtn && declineBtn) {
      acceptBtn.addEventListener('click', () => {
        handleAcceptPostsale(data.orderId, upsell);
      });

      declineBtn.addEventListener('click', () => {
        handleDeclinePostsale(data.orderId);
      });
    } else {
      console.error('Thank You: Buttons not found in DOM');
    }

    // Start countdown
    startCountdown(data.orderId);
  }

  /**
   * Start countdown timer
   */
  function startCountdown(orderId) {
    if (countdownInterval) {
      clearInterval(countdownInterval);
    }

    countdownInterval = setInterval(() => {
      countdown--;

      if (countdown <= 0) {
        clearInterval(countdownInterval);
        // Auto-finalize and show confirmation
        handleDeclinePostsale(orderId);
        return;
      }

      // Update countdown display
      const timerElement = document.getElementById('countdown-timer');
      if (timerElement) {
        const minutes = Math.floor(countdown / 60);
        const seconds = countdown % 60;
        timerElement.textContent = `${minutes}:${String(seconds).padStart(2, '0')}`;
      }
    }, 1000);
  }

  /**
   * Show confirmation message - SPECTACULAR DESIGN matching postsale
   * @param {string} customerName
   * @param {object} [acceptedPostsale] - postsale upsell that was just accepted { name, quantity, price }
   */
  function showConfirmationMessage(customerName, acceptedPostsale) {
    const container = thankYouContainer;
    if (!container) return;

    // Clear countdown
    if (countdownInterval) {
      clearInterval(countdownInterval);
    }

    // Generate sparkle particles
    let particlesHtml = '';
    for (let i = 0; i < 15; i++) {
      const left = Math.random() * 100;
      const top = Math.random() * 100;
      const delay = Math.random() * 3;
      const size = Math.random() * 4 + 2;
      particlesHtml += `<div style="position: absolute; left: ${left}%; top: ${top}%; width: ${size}px; height: ${size}px; background: rgba(34, 197, 94, 0.6); border-radius: 50%; animation: sparkle 3s ease-in-out ${delay}s infinite;"></div>`;
    }

    // Build order summary from orderData
    const details = orderData && orderData.orderDetails;
    let orderSummaryHtml = '';

    if (details) {
      // Collect all upsells (pre-existing + just-accepted postsale)
      const allUpsells = [...(details.upsells || [])];
      if (acceptedPostsale) {
        allUpsells.push(acceptedPostsale);
      }

      // Calculate updated total
      const postsaleExtra = acceptedPostsale ? (acceptedPostsale.price * acceptedPostsale.quantity) : 0;
      const updatedTotal = (details.total || 0) + postsaleExtra;
      const shippingCost = details.shippingCost || 0;

      // Main product line
      let productLinesHtml = '';
      if (details.productName) {
        const qty = details.productQuantity || 1;
        const productPrice = details.subtotal || 0;
        productLinesHtml += `
          <div style="display: flex; justify-content: space-between; align-items: baseline; padding: 4px 0; gap: 8px;">
            <span style="font-size: 13px; color: #e2e8f0; min-width: 0;">${qty}x ${details.productName}</span>
            <span style="font-size: 13px; color: #94a3b8; white-space: nowrap; flex-shrink: 0;">${productPrice.toFixed(2)} RON</span>
          </div>
        `;
      }

      // Upsell lines
      let upsellLinesHtml = '';
      if (allUpsells.length > 0) {
        upsellLinesHtml += `
          <div style="border-top: 1px solid rgba(34, 197, 94, 0.2); margin: 8px 0; padding-top: 8px;">
            <p style="font-size: 12px; font-weight: 600; color: #94a3b8; margin: 0 0 4px 0; text-transform: uppercase; letter-spacing: 0.5px;">Produse în ofertă</p>
            ${allUpsells.map(u => `
              <div style="display: flex; justify-content: space-between; align-items: baseline; padding: 3px 0; gap: 8px;">
                <span style="font-size: 13px; color: #e2e8f0; min-width: 0;">${u.quantity}x ${u.name}</span>
                <span style="font-size: 13px; color: #94a3b8; white-space: nowrap; flex-shrink: 0;">${(u.price * u.quantity).toFixed(2)} RON</span>
              </div>
            `).join('')}
          </div>
        `;
      }

      // Shipping line
      const shippingHtml = `
        <div style="border-top: 1px solid rgba(34, 197, 94, 0.2); margin: 8px 0; padding-top: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 3px 0;">
            <span style="font-size: 14px; color: #94a3b8;">Livrare</span>
            <span style="font-size: 14px; color: #94a3b8;">${shippingCost > 0 ? shippingCost.toFixed(2) + ' RON' : 'GRATUITĂ'}</span>
          </div>
        </div>
      `;

      // Total line
      const totalHtml = `
        <div style="border-top: 2px solid rgba(34, 197, 94, 0.4); margin: 8px 0 0 0; padding-top: 10px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 16px; font-weight: 700; color: white;">Total de plată:</span>
            <span style="font-size: 18px; font-weight: 800; color: #22c55e;">${updatedTotal.toFixed(2)} RON</span>
          </div>
        </div>
      `;

      orderSummaryHtml = `
        <!-- Order Summary Box -->
        <div style="width: 100%; background: rgba(34, 197, 94, 0.1); border: 1px solid rgba(34, 197, 94, 0.3); border-radius: 16px; padding: 20px; margin-bottom: 16px;">
          <p style="font-size: 13px; font-weight: 700; color: #94a3b8; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 0.5px;">Comanda ta</p>
          ${productLinesHtml}
          ${upsellLinesHtml}
          ${shippingHtml}
          ${totalHtml}
        </div>
      `;
    }

    const ctaHtml = buildCtaHtml();

    const html = `
      <div style="min-height: 100vh; display: flex; align-items: flex-start; justify-content: center; background: linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; overflow: hidden; position: relative; padding-top: 4px;">

        <!-- Animated sparkles/particles background -->
        <div style="position: absolute; inset: 0; overflow: hidden; pointer-events: none;">
          ${particlesHtml}
        </div>

        <!-- Main content -->
        <div style="position: relative; z-index: 10; width: 100%; max-width: 400px; padding: 12px 24px 24px; display: flex; flex-direction: column; align-items: center;">

          <!-- TITLE -->
          <div style="text-align: center; margin-bottom: 16px;">
            <span style="font-size: 26px; font-weight: 900; color: #22c55e; text-shadow: 0 0 20px rgba(34, 197, 94, 0.6), 0 2px 4px rgba(0,0,0,0.3); display: block; letter-spacing: -0.5px;">
              COMANDĂ FINALIZATĂ!
            </span>
          </div>

          ${orderSummaryHtml}

          ${ctaHtml || `
          <!-- Shipping & Payment info (compact, below summary) - shown only when the CTA block is off -->
          <div style="width: 100%; display: flex; flex-direction: column; gap: 4px; margin-bottom: 16px;">
            <p style="font-size: 13px; color: #94a3b8; margin: 0; text-align: center;">
              <span style="color: #e2e8f0; font-weight: 600;">Livrare prin curier rapid</span> · 1-3 zile lucrătoare
            </p>
            <p style="font-size: 13px; color: #94a3b8; margin: 0; text-align: center;">
              <span style="color: #e2e8f0; font-weight: 600;">Plată la livrare</span> · Cash sau card la curier
            </p>
          </div>`}

        </div>
      </div>

      <style>
        @keyframes sparkle {
          0%, 100% { opacity: 0; transform: scale(0); }
          50% { opacity: 1; transform: scale(1); }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 40px rgba(34, 197, 94, 0.5), 0 10px 30px rgba(0,0,0,0.3); }
          50% { transform: scale(1.05); box-shadow: 0 0 60px rgba(34, 197, 94, 0.7), 0 15px 40px rgba(0,0,0,0.4); }
        }
      </style>
    `;

    container.innerHTML = html;
    applyFullBleed(container);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Optional "see all products" block (store settings, enabled per landing page).
   * Only rendered when the API sends thankYouCta; plain text only, same-tab link.
   */
  function buildCtaHtml() {
    const cta = orderData && orderData.thankYouCta;
    if (!cta || !cta.url) return '';

    const message = escapeHtml(cta.message).replace(/\n/g, '<br>');
    // Remember the source for this tab so an order placed on a product page after the homepage
    // is still tagged "thank-you" (embed.js reads this when the product URL has no UTM).
    window.velaroRememberThankYouSource = function() {
      try { sessionStorage.setItem('velaro_thank_you_src', JSON.stringify({ at: Date.now() })); } catch (e) {}
    };
    return `
          <!-- CTA: see all products -->
          <div style="width: 100%; box-sizing: border-box; margin-top: 4px; padding: 18px 16px; border-radius: 16px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(148, 163, 184, 0.3); text-align: center;">
            <p style="font-size: 15px; line-height: 1.55; color: #e2e8f0; margin: 0 0 14px 0;">${message}</p>
            <a href="${escapeHtml(cta.url)}" onclick="window.velaroRememberThankYouSource && window.velaroRememberThankYouSource()" style="display: block; box-sizing: border-box; background: ${escapeHtml(cta.buttonColor)}; color: ${escapeHtml(cta.buttonTextColor)}; font-size: 18px; font-weight: 800; text-decoration: none; padding: 16px 12px; border-radius: 12px;">${escapeHtml(cta.buttonText)}</a>
          </div>
    `;
  }

  /**
   * Initialize the thank you page widget
   */
  async function init() {
    // Find the thank-you container dynamically: any element with ID ending in "-thank-you"
    // Format: {org-slug}-thank-you (e.g., velaro-thank-you, my-shop-thank-you)
    thankYouContainer = document.querySelector('[id$="-thank-you"]');
    const container = thankYouContainer;

    if (!container) {
      console.error('Thank You: Container element with ID ending in "-thank-you" not found');
      return;
    }

    // Get order ID or preview landing page ID from URL
    const orderId = getQueryParam('order');
    const previewId = getQueryParam('preview');
    isPreviewMode = !!previewId;

    if (!orderId && !previewId) {
      console.error('Thank You: No order ID found in URL');
      container.innerHTML = '<div style="padding: 40px; text-align: center; color: #dc2626;">Eroare: Comanda nu a fost găsită.</div>';
      return;
    }

    // Show loading state
    container.innerHTML = '<div style="padding: 60px; text-align: center; font-size: 18px; color: #6b7280;">Se încarcă...</div>';

    // Fetch order data (preview mode uses landing page ID)
    const fetchUrl = previewId
      ? `${API_DOMAIN}/api/thank-you/verify?preview=${previewId}`
      : `${API_DOMAIN}/api/thank-you/verify?order=${orderId}`;

    try {
      const response = await fetch(fetchUrl, { credentials: previewId ? 'include' : 'omit' });
      if (!response.ok) throw new Error('Failed to fetch');
      orderData = await response.json();
    } catch (error) {
      console.error('Error fetching data:', error);
      orderData = null;
    }

    if (!orderData) {
      container.innerHTML = '<div style="padding: 40px; text-align: center; color: #dc2626;">Eroare: Nu am putut încărca datele comenzii.</div>';
      return;
    }

    // Show postsale offer or confirmation message
    if (orderData.showPostsale && orderData.postsaleUpsells && orderData.postsaleUpsells.length > 0) {
      renderPostsaleOffer(container, orderData);
    } else {
      showConfirmationMessage(orderData.customerName);
    }

    // In preview mode: add badge and disable action buttons
    if (isPreviewMode) {
      const badge = document.createElement('div');
      badge.style.cssText = 'position:fixed;top:12px;right:12px;background:#7c3aed;color:white;padding:6px 16px;border-radius:20px;font-size:13px;font-weight:700;z-index:9999;letter-spacing:1px;box-shadow:0 2px 8px rgba(124,58,237,0.4);';
      badge.textContent = 'PREVIEW';
      document.body.appendChild(badge);

      const acceptBtn = document.getElementById('accept-postsale-btn');
      const declineBtn = document.getElementById('decline-postsale-btn');
      if (acceptBtn) {
        acceptBtn.onclick = function(e) { e.preventDefault(); };
        acceptBtn.style.cursor = 'default';
      }
      if (declineBtn) {
        declineBtn.onclick = function(e) { e.preventDefault(); };
        declineBtn.style.cursor = 'default';
      }
    }
  }

  // Auto-initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Expose global API
  window.VelaroThankYou = {
    init: init,
    version: '2.1.0'
  };
})();
