document.addEventListener('DOMContentLoaded', function() {
  // ==================== BID FUNCTIONALITY ====================
  const bidModalElement = document.getElementById('bidModal');
  if (!bidModalElement) return;
  
  const bidModal = new bootstrap.Modal(bidModalElement);
  const currentPrice = window.ProductConfig.currentPrice;
  const minIncrement = window.ProductConfig.minIncrement;

  function formatNumberWithCommas(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function removeCommas(str) {
    return str.replace(/,/g, '');
  }

  // Open bid modal
  document.querySelector('.btn-place-bid')?.addEventListener('click', function () {
    if (window.ProductConfig.isAuthenticated) {
      const suggestedBid = currentPrice + minIncrement;
      const bidInput = document.getElementById('bidAmount');
      bidInput.value = formatNumberWithCommas(suggestedBid);
      bidInput.setAttribute('data-raw-value', suggestedBid);
      document.getElementById('bidAmountRaw').value = suggestedBid;
      
      // Reset checkbox state
      const checkbox = document.getElementById('confirmBidCheckbox');
      const submitBtn = document.getElementById('submitBidBtn');
      if(checkbox) checkbox.checked = false;
      if(submitBtn) {
        submitBtn.disabled = true;
        submitBtn.style.opacity = '0.6';
      }
      
      bidModal.show();
    } else {
      window.location.href = `/account/signin?retUrl=/products/detail?id=${window.ProductConfig.productId}`;
    }
  });

  // Adjust Bid Logic
  function adjustBid(amount) {
    const bidInput = document.getElementById('bidAmount');
    let currentBid = parseInt(bidInput.getAttribute('data-raw-value')) || (currentPrice + minIncrement);
    const minBid = currentPrice + minIncrement;
    const newBid = Math.max(minBid, currentBid + amount);

    bidInput.setAttribute('data-raw-value', newBid);
    bidInput.value = formatNumberWithCommas(newBid);
    document.getElementById('bidAmountRaw').value = newBid;
    bidInput.setCustomValidity('');
  }

  document.getElementById('increaseBid')?.addEventListener('click', () => adjustBid(minIncrement));
  document.getElementById('decreaseBid')?.addEventListener('click', () => adjustBid(-minIncrement));

  document.querySelectorAll('.quick-increment').forEach(btn => {
    btn.addEventListener('click', function() {
      adjustBid(minIncrement * parseInt(this.getAttribute('data-multiplier')));
    });
  });

  document.querySelectorAll('.quick-decrement').forEach(btn => {
    btn.addEventListener('click', function() {
      adjustBid(-minIncrement * parseInt(this.getAttribute('data-multiplier')));
    });
  });

  // Handle confirm checkbox
  document.getElementById('confirmBidCheckbox')?.addEventListener('change', function(e) {
    const submitBtn = document.getElementById('submitBidBtn');
    submitBtn.disabled = !e.target.checked;
    submitBtn.style.opacity = e.target.checked ? '1' : '0.6';
  });

  // Sync manual input
  document.getElementById('bidAmount')?.addEventListener('input', function(e) {
    let rawValue = removeCommas(e.target.value);
    if (!isNaN(rawValue) && rawValue !== '') {
        e.target.setAttribute('data-raw-value', rawValue);
        document.getElementById('bidAmountRaw').value = rawValue;
        e.target.value = formatNumberWithCommas(rawValue);
    }
  });

  // ==================== BUY NOW FUNCTIONALITY ====================
  document.querySelector('.btn-buy-now')?.addEventListener('click', function() {
    if (window.ProductConfig.isAuthenticated) {
      const productId = this.getAttribute('data-product-id');
      const buyNowPrice = parseFloat(this.getAttribute('data-buy-now-price'));
      const formattedPrice = buyNowPrice.toLocaleString('vi-VN');

      Swal.fire({
        title: '<strong>Confirm Buy Now Purchase</strong>',
        icon: 'warning',
        html: `
          <div style="text-align: left; padding: 10px;">
            <p class="mb-3"><strong>Are you sure you want to purchase this product now?</strong></p>
            <div class="alert alert-info" style="font-size: 0.95rem;">
              <i class="bi bi-info-circle-fill"></i> <strong>Important Information:</strong>
              <ul style="margin-top: 10px; margin-bottom: 0;">
                <li>Product will be purchased at <strong>${formattedPrice} VND</strong></li>
                <li>The auction will <strong>end immediately</strong></li>
                <li>Product status will change to <strong>pending payment</strong></li>
                <li>You must complete the payment process</li>
              </ul>
            </div>
            <div class="alert alert-warning" style="font-size: 0.9rem; margin-bottom: 0;">
              <i class="bi bi-exclamation-triangle-fill"></i> <strong>Warning:</strong> 
              If you do not complete payment, the seller may give you a <strong class="text-danger">negative rating</strong>.
            </div>
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Yes',
        cancelButtonText: 'Cancel',
        width: '600px',
        buttonsStyling: false,
        customClass: {
          confirmButton: 'swal-btn-confirm',
          cancelButton: 'swal-btn-cancel',
          actions: 'd-flex justify-content-center gap-3'
        }
      }).then((result) => {
        if (result.isConfirmed) {
          Swal.fire({
            title: 'Processing...', html: 'Please wait while we process your purchase.', allowOutsideClick: false,
            didOpen: () => { Swal.showLoading(); }
          });

          fetch('/products/buy-now', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ productId: productId })
          })
          .then(response => response.json())
          .then(data => {
            if (data.success) {
              Swal.fire({
                icon: 'success', title: 'Success!', html: data.message,
                confirmButtonColor: '#72AEC8', confirmButtonText: 'Proceed to Payment'
              }).then(() => {
                if (data.redirectUrl) window.location.href = data.redirectUrl;
                else window.location.reload();
              });
            } else {
              Swal.fire({ icon: 'error', title: 'Error', text: data.message || 'Failed to purchase product', confirmButtonColor: '#72AEC8' });
            }
          })
          .catch(error => {
            console.error('Error:', error);
            Swal.fire({ icon: 'error', title: 'Error', text: 'An error occurred. Please try again.', confirmButtonColor: '#72AEC8' });
          });
        }
      });
    } else {
      window.location.href = `/account/signin?retUrl=/products/detail?id=${window.ProductConfig.productId}`;
    }
  });
});