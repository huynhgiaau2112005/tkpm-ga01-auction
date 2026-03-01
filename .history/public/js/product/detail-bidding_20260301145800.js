document.addEventListener('DOMContentLoaded', function() {
  // ==================== SMART COUNTDOWN FUNCTIONALITY ====================
  let countdownEnded = false;
  
  function updateSmartCountdown() {
    const countdownElement = document.querySelector('.countdown-timer');
    if (!countdownElement) return;
    
    const endDate = new Date(countdownElement.getAttribute('data-end-date'));
    const now = new Date();
    const timeLeft = endDate - now;

    if (timeLeft <= 0) {
      countdownElement.textContent = 'Auction Ended';
      countdownElement.classList.remove('text-danger');
      countdownElement.classList.add('text-muted');
      if (!countdownEnded) {
        countdownEnded = true;
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      }
      return;
    }
    
    const THREE_DAYS_IN_MS = 3 * 24 * 60 * 60 * 1000;
    if (timeLeft > THREE_DAYS_IN_MS) {
      const dateOptions = { year: 'numeric', month: 'short', day: 'numeric' };
      const timeOptions = { hour: '2-digit', minute: '2-digit', hour12: true };
      const dateStr = endDate.toLocaleDateString('en-US', dateOptions);
      const timeStr = endDate.toLocaleTimeString('en-US', timeOptions);
      
      countdownElement.innerHTML = `${dateStr}<br>${timeStr}`;
      countdownElement.classList.remove('text-danger');
      countdownElement.classList.add('text-primary');
      
      const labelElement = countdownElement.closest('.info-box').querySelector('small.text-muted');
      if (labelElement) labelElement.textContent = 'Ends at';
    } else {
      const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
      const hours = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
      
      let timeString = '';
      if (days > 0) timeString = `${days}d ${hours}h ${minutes}m ${seconds}s`;
      else if (hours > 0) timeString = `${hours}h ${minutes}m ${seconds}s`;
      else if (minutes > 0) timeString = `${minutes}m ${seconds}s`;
      else timeString = `${seconds}s`;
      
      countdownElement.textContent = timeString;
      countdownElement.classList.remove('text-primary');
      countdownElement.classList.add('text-danger');
      
      const labelElement = countdownElement.closest('.info-box').querySelector('small.text-muted');
      if (labelElement) labelElement.textContent = 'Time Left';
      
      if (days === 0 && hours < 1) {
        countdownElement.classList.add('fw-bold');
      }
    }
  }
  
  if (window.ProductConfig.status === "ACTIVE") {
    updateSmartCountdown();
    setInterval(updateSmartCountdown, 1000);
  }

  // ==================== BID FUNCTIONALITY ====================
  const bidModalElement = document.getElementById('bidModal');
  let bidModal = null;
  if (bidModalElement) {
    bidModal = new bootstrap.Modal(bidModalElement);
  }

  function formatNumberWithCommas(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function removeCommas(str) {
    return str.replace(/,/g, '');
  }

  document.querySelector('.btn-place-bid')?.addEventListener('click', function () {
    if (window.ProductConfig.isAuthenticated) {
      const suggestedBid = window.ProductConfig.currentPrice + window.ProductConfig.minIncrement;
      const bidInput = document.getElementById('bidAmount');
      bidInput.value = formatNumberWithCommas(suggestedBid);
      bidInput.setAttribute('data-raw-value', suggestedBid);
      if (bidModal) bidModal.show();
    } else {
      window.location.href = '/account/signin?retUrl=/products/detail?id=' + window.ProductConfig.id;
    }
  });

  function adjustBid(amount) {
    const bidInput = document.getElementById('bidAmount');
    let currentBid = parseInt(bidInput.getAttribute('data-raw-value')) || (window.ProductConfig.currentPrice + window.ProductConfig.minIncrement);
    const minBid = window.ProductConfig.currentPrice + window.ProductConfig.minIncrement;
    const newBid = Math.max(minBid, currentBid + amount);

    bidInput.setAttribute('data-raw-value', newBid);
    bidInput.value = formatNumberWithCommas(newBid);
    bidInput.setCustomValidity('');
  }

  document.getElementById('increaseBid')?.addEventListener('click', function() {
    adjustBid(window.ProductConfig.minIncrement);
  });

  document.getElementById('decreaseBid')?.addEventListener('click', function() {
    adjustBid(-window.ProductConfig.minIncrement);
  });

  document.querySelectorAll('.quick-increment').forEach(btn => {
    btn.addEventListener('click', function() {
      const multiplier = parseInt(this.getAttribute('data-multiplier'));
      adjustBid(window.ProductConfig.minIncrement * multiplier);
    });
  });

  document.querySelectorAll('.quick-decrement').forEach(btn => {
    btn.addEventListener('click', function() {
      const multiplier = parseInt(this.getAttribute('data-multiplier'));
      adjustBid(-window.ProductConfig.minIncrement * multiplier);
    });
  });

  // ==================== BUY NOW FUNCTIONALITY ====================
  document.querySelector('.btn-buy-now')?.addEventListener('click', function() {
    if (window.ProductConfig.isAuthenticated) {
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
              If you do not complete payment, the seller may give you a <strong class="text-danger">negative rating</strong>, 
              which could affect your ability to bid in future auctions.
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
            title: 'Processing...',
            html: 'Please wait while we process your purchase.',
            allowOutsideClick: false,
            didOpen: () => {
              Swal.showLoading();
            }
          });

          fetch('/products/buy-now', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ productId: window.ProductConfig.id })
          })
          .then(response => response.json())
          .then(data => {
            if (data.success) {
              Swal.fire({
                icon: 'success',
                title: 'Success!',
                html: data.message,
                confirmButtonColor: '#72AEC8',
                confirmButtonText: 'Proceed to Payment'
              }).then(() => {
                if (data.redirectUrl) {
                  window.location.href = data.redirectUrl;
                } else {
                  window.location.reload();
                }
              });
            } else {
              Swal.fire({
                icon: 'error',
                title: 'Error',
                text: data.message || 'Failed to purchase product',
                confirmButtonColor: '#72AEC8'
              });
            }
          })
          .catch(error => {
            console.error('Error:', error);
            Swal.fire({
              icon: 'error',
              title: 'Error',
              text: 'An error occurred. Please try again.',
              confirmButtonColor: '#72AEC8'
            });
          });
        }
      });
    } else {
      window.location.href = '/account/signin?retUrl=/products/detail?id=' + window.ProductConfig.id;
    }
  });
});