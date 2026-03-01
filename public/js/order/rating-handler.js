async function submitRating() {
  const orderId = window.OrderConfig.orderId;
  const isBuyer = window.OrderConfig.isBuyer;
  const targetName = window.OrderConfig.targetName;
  
  const { value: formValues } = await Swal.fire({
    title: `Rate ${targetName}`,
    html: `
      <div class="mb-3">
        <label class="form-label">Rating:</label>
        <div class="btn-group w-100" role="group">
          <input type="radio" class="btn-check" name="rating" id="rating-positive" value="positive" autocomplete="off">
          <label class="btn btn-outline-success" for="rating-positive"><i class="bi bi-hand-thumbs-up"></i> Positive</label>
          <input type="radio" class="btn-check" name="rating" id="rating-negative" value="negative" autocomplete="off">
          <label class="btn btn-outline-danger" for="rating-negative"><i class="bi bi-hand-thumbs-down"></i> Negative</label>
        </div>
      </div>
      <div class="mb-3">
        <label class="form-label">Comment (optional):</label>
        <textarea class="form-control" id="rating-comment" rows="3" placeholder="Write your comment..."></textarea>
      </div>
    `,
    showCancelButton: true, confirmButtonColor: '#72AEC8', cancelButtonColor: '#6c757d',
    confirmButtonText: 'Submit Rating', cancelButtonText: 'Skip for now',
    preConfirm: () => {
      const rating = document.querySelector('input[name="rating"]:checked');
      const comment = document.getElementById('rating-comment').value;
      
      if (!rating) {
        Swal.showValidationMessage('Please select a rating');
        return false;
      }
      return { rating: rating.value, comment: comment, completeTransaction: true };
    }
  });
  
  if (formValues) {
    try {
      Swal.fire({ title: 'Processing...', html: 'Submitting rating...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); }});
      const response = await fetch('/products/order/' + orderId + '/submit-rating', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(formValues)
      });
      const result = await response.json();
      
      if (result.success) {
        await Swal.fire({ icon: 'success', title: 'Thank you!', text: 'Rating submitted successfully!', timer: 2000, showConfirmButton: false });
        window.location.href = isBuyer ? '/account/auctions' : '/seller/products/sold';
      } else {
        Swal.fire({ icon: 'error', title: 'Error!', text: result.error || 'Failed to submit rating' });
      }
    } catch (error) {
      console.error('Submit rating error:', error);
      Swal.fire({ icon: 'error', title: 'Error!', text: 'An error occurred: ' + error.message });
    }
  } else {
    try {
      const response = await fetch('/products/order/' + orderId + '/complete-transaction', { method: 'POST', headers: { 'Content-Type': 'application/json' }});
      const result = await response.json();
      if (result.success) {
        window.location.href = isBuyer ? '/account/auctions' : '/seller/products/sold';
      } else {
        Swal.fire({ icon: 'error', title: 'Error!', text: result.error || 'Failed to complete transaction' });
      }
    } catch (error) {
      console.error('Complete transaction error:', error);
      window.location.href = isBuyer ? '/account/auctions' : '/seller/products/sold';
    }
  }
}