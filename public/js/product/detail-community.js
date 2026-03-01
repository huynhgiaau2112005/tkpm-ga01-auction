document.addEventListener('DOMContentLoaded', function() {
  // ==================== COMMENT FORM SUBMISSION ====================
  const commentForm = document.querySelector('.comment-form form');
  if (commentForm) {
    commentForm.addEventListener('submit', function(e) {
      const submitBtn = this.querySelector('button[type="submit"]');
      if (submitBtn.disabled) { e.preventDefault(); return false; }
      
      submitBtn.disabled = true;
      const originalHTML = submitBtn.innerHTML;
      submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Posting...';
      
      setTimeout(() => {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
      }, 3000);
    });
  }

  // ==================== COMMENT REPLIES ====================
  document.querySelectorAll('.reply-btn').forEach(btn => {
    btn.addEventListener('click', function () {
      const commentId = this.getAttribute('data-comment-id');
      const userName = this.getAttribute('data-user-name');
      const replyForm = document.getElementById(`reply-form-${commentId}`);
      const replyInput = replyForm.querySelector('.reply-input');

      if (userName && replyInput) {
        replyInput.innerHTML = `<span class="mention">@${userName}</span>&nbsp;`;
        replyInput.focus();
        const range = document.createRange();
        const sel = window.getSelection();
        range.selectNodeContents(replyInput);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }

      replyForm.style.display = 'block';
      this.style.display = 'none';
    });
  });

  document.querySelectorAll('.cancel-reply').forEach(btn => {
    btn.addEventListener('click', function () {
      const commentId = this.getAttribute('data-comment-id');
      const replyForm = document.getElementById(`reply-form-${commentId}`);
      const replyBtn = document.querySelector(`.reply-btn[data-comment-id="${commentId}"]`);
      const replyInput = replyForm.querySelector('.reply-input');

      if (replyInput) replyInput.innerHTML = '';
      replyForm.style.display = 'none';
      replyBtn.style.display = 'inline-block';
    });
  });

  document.querySelectorAll('.reply-input').forEach(editor => {
    const form = editor.closest('form');
    if (form) {
      form.addEventListener('submit', function (e) {
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn && submitBtn.disabled) { e.preventDefault(); return false; }
        
        const hiddenInput = form.querySelector('.reply-content-hidden');
        if (hiddenInput) hiddenInput.value = editor.textContent;
        
        if (submitBtn) {
          submitBtn.disabled = true;
          const originalHTML = submitBtn.innerHTML;
          submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Sending...';
          setTimeout(() => { submitBtn.disabled = false; submitBtn.innerHTML = originalHTML; }, 3000);
        }
      });
    }
  });

  // ==================== REJECT/UNREJECT BIDDER ====================
  document.querySelectorAll('.reject-bidder-btn').forEach(btn => {
    btn.addEventListener('click', function(e) {
      e.preventDefault(); e.stopPropagation();
      const bidderId = this.getAttribute('data-bidder-id');
      const bidderName = this.getAttribute('data-bidder-name');
      
      Swal.fire({
        title: 'Reject Bidder?',
        html: `Are you sure you want to reject bidder <strong>"${bidderName}"</strong>?<br><br>This bidder will not be able to bid on this product anymore.`,
        icon: 'warning', showCancelButton: true, confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d', confirmButtonText: 'Yes, reject', cancelButtonText: 'Cancel'
      }).then((result) => {
        if (result.isConfirmed) {
          this.disabled = true;
          this.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
          
          fetch('/products/reject-bidder', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ productId: window.ProductConfig.productId, bidderId: bidderId })
          })
          .then(res => res.json())
          .then(data => {
            if (data.success) {
              Swal.fire({ title: 'Rejected!', text: 'The bidder has been rejected successfully.', icon: 'success', confirmButtonColor: '#72AEC8' })
              .then(() => window.location.reload());
            } else {
              Swal.fire({ title: 'Error!', text: data.message || 'Unable to reject bidder.', icon: 'error', confirmButtonColor: '#72AEC8' });
              this.disabled = false; this.innerHTML = '<i class="bi bi-x-circle"></i>';
            }
          }).catch(() => {
            Swal.fire({ title: 'Error!', text: 'An error occurred while rejecting the bidder.', icon: 'error', confirmButtonColor: '#72AEC8' });
            this.disabled = false; this.innerHTML = '<i class="bi bi-x-circle"></i>';
          });
        }
      });
    });
  });

  document.querySelectorAll('.unreject-bidder-btn').forEach(btn => {
    btn.addEventListener('click', function(e) {
      e.preventDefault(); e.stopPropagation();
      const bidderId = this.getAttribute('data-bidder-id');
      const bidderName = this.getAttribute('data-bidder-name');
      
      Swal.fire({
        title: 'Unban Bidder?',
        html: `Allow <strong>"${bidderName}"</strong> to bid on this product again?`,
        icon: 'question', showCancelButton: true, confirmButtonColor: '#28a745',
        cancelButtonColor: '#6c757d', confirmButtonText: 'Yes, allow', cancelButtonText: 'Cancel'
      }).then((result) => {
        if (result.isConfirmed) {
          this.disabled = true;
          this.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
          
          fetch('/products/unreject-bidder', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ productId: window.ProductConfig.productId, bidderId: bidderId })
          })
          .then(res => res.json())
          .then(data => {
            if (data.success) {
              Swal.fire({ title: 'Unbanned!', text: 'The bidder can now bid on this product again.', icon: 'success', confirmButtonColor: '#72AEC8' })
              .then(() => window.location.reload());
            } else {
              Swal.fire({ title: 'Error!', text: data.message || 'Unable to unban bidder.', icon: 'error', confirmButtonColor: '#72AEC8' });
              this.disabled = false; this.innerHTML = '<i class="bi bi-check-circle"></i>';
            }
          }).catch(() => {
            Swal.fire({ title: 'Error!', text: 'An error occurred while unbanning the bidder.', icon: 'error', confirmButtonColor: '#72AEC8' });
            this.disabled = false; this.innerHTML = '<i class="bi bi-check-circle"></i> Unban';
          });
        }
      });
    });
  });
});

// ==================== SELLER RATINGS MODAL ====================
window.openSellerRatingsModal = function(sellerId, sellerName) {
  document.getElementById('sellerNameTitle').textContent = sellerName + "'s Ratings";
  const modal = new bootstrap.Modal(document.getElementById('sellerRatingsModal'));
  modal.show();

  document.getElementById('ratingsLoading').style.display = 'block';
  document.getElementById('ratingsError').style.display = 'none';
  document.getElementById('ratingsContent').style.display = 'none';

  fetch(`/products/api/seller-ratings/${sellerId}`)
    .then(res => { if (!res.ok) throw new Error('Failed to fetch'); return res.json(); })
    .then(data => {
      document.getElementById('ratingsLoading').style.display = 'none';
      document.getElementById('ratingsContent').style.display = 'block';
      
      const ratingPoint = data.rating_point || 0;
      document.getElementById('overallRating').textContent = ratingPoint === 1 ? '100.00%' : (ratingPoint * 100).toFixed(2) + '%';
      document.getElementById('totalReviewsCount').textContent = data.totalReviews || 0;
      document.getElementById('positiveCount').textContent = data.positiveReviews || 0;
      document.getElementById('negativeCount').textContent = data.negativeReviews || 0;
      document.getElementById('totalReviewsText').textContent = `Based on ${data.totalReviews || 0} review(s)`;
      
      const reviewsList = document.getElementById('reviewsList');
      const emptyState = document.getElementById('emptyState');

      if (data.reviews && data.reviews.length > 0) {
        reviewsList.innerHTML = data.reviews.map(review => `
          <div class="card mb-3 border-0" style="background: ${review.rating === 1 ? 'rgba(40, 167, 69, 0.05)' : 'rgba(220, 53, 69, 0.05)'}; border-left: 4px solid ${review.rating === 1 ? '#28a745' : '#dc3545'} !important;">
            <div class="card-body">
              <div class="row align-items-start">
                 <div class="col-md-3 mb-2 mb-md-0">
                  <div class="d-flex align-items-center">
                    <div class="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center me-2" style="width: 35px; height: 35px;"><i class="bi bi-person-fill"></i></div>
                    <div>
                      <div class="fw-bold small">${review.reviewer_name}</div>
                      <small class="text-muted">${new Date(review.created_at).toLocaleDateString()}</small>
                    </div>
                  </div>
                </div>
                <div class="col-md-4 mb-2 mb-md-0">
                  <small class="text-muted d-block mb-1">Product</small>
                  <div class="fw-500 small"><i class="bi bi-box-seam me-1"></i>${review.product_name}</div>
                </div>
                <div class="col-md-2 mb-2 mb-md-0">
                  <span class="badge ${review.rating === 1 ? 'bg-success' : 'bg-danger'} px-2 py-1">
                    <i class="bi bi-hand-thumbs-${review.rating === 1 ? 'up' : 'down'}-fill me-1"></i>${review.rating === 1 ? 'Positive' : 'Negative'}
                  </span>
                </div>
                <div class="col-md-3">
                  ${review.comment ? `<div class="bg-white p-2 rounded"><small class="text-muted d-block mb-1"><i class="bi bi-chat-left-quote-fill me-1"></i>Comment</small><p class="mb-0 small">${review.comment}</p></div>` : '<small class="text-muted fst-italic">No comment</small>'}
                </div>
              </div>
            </div>
          </div>
        `).join('');
        emptyState.style.display = 'none';
      } else {
        reviewsList.innerHTML = '';
        emptyState.style.display = 'block';
      }
    })
    .catch(() => {
      document.getElementById('ratingsLoading').style.display = 'none';
      document.getElementById('ratingsError').style.display = 'block';
    });
};