async function submitPayment(event) {
  event.preventDefault();
  const orderId = window.OrderConfig.orderId;
  const form = event.target;
  const submitBtn = document.getElementById('submitPaymentBtn');
  const paymentMethod = form.querySelector('[name="payment_method"]').value;
  const shippingAddress = form.querySelector('[name="shipping_address"]').value.trim();
  const shippingPhone = form.querySelector('[name="shipping_phone"]').value.trim();
  const paymentProofInput = document.getElementById('paymentProofInput');
  
  if (!paymentMethod) {
    Swal.fire({ icon: 'error', title: 'Missing Information', text: 'Please select a payment method.', confirmButtonColor: '#72AEC8' });
    document.getElementById('paymentMethod').focus();
    return;
  }
  
  if (!paymentProofInput.files || paymentProofInput.files.length === 0) {
    Swal.fire({ icon: 'warning', title: 'Missing Image!', text: 'Please upload at least 1 payment proof image.', confirmButtonColor: '#72AEC8' });
    paymentProofInput.focus();
    return;
  }
  
  if (paymentProofInput.files.length > 3) {
    Swal.fire({ icon: 'warning', title: 'Too Many Images!', text: 'Maximum 3 images allowed!', confirmButtonColor: '#72AEC8' });
    return;
  }
  
  if (!shippingAddress) {
    Swal.fire({ icon: 'error', title: 'Missing Information', text: 'Please enter your delivery address.', confirmButtonColor: '#72AEC8' });
    document.getElementById('shippingAddress').focus();
    return;
  }
  
  if (!shippingPhone) {
    Swal.fire({ icon: 'error', title: 'Missing Information', text: 'Please enter your phone number.', confirmButtonColor: '#72AEC8' });
    document.getElementById('shippingPhone').focus();
    return;
  }
  
  const phoneRegex = /^[0-9]{10,11}$/;
  if (!phoneRegex.test(shippingPhone)) {
    Swal.fire({ icon: 'error', title: 'Invalid Phone Number', text: 'Phone number must be 10-11 digits.', confirmButtonColor: '#72AEC8' });
    document.getElementById('shippingPhone').focus();
    return;
  }
  
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Sending...';
  
  try {
    const formData = new FormData();
    Array.from(paymentProofInput.files).forEach(file => {
      formData.append('images', file);
    });
    
    const uploadResponse = await fetch('/products/order/upload-images', { method: 'POST', body: formData });
    if (!uploadResponse.ok) throw new Error('Image upload failed');
    
    const uploadResult = await uploadResponse.json();
    const data = {
      payment_method: paymentMethod,
      payment_proof_urls: uploadResult.urls,
      note: form.querySelector('[name="note"]').value,
      shipping_address: shippingAddress,
      shipping_phone: shippingPhone
    };
    
    const response = await fetch('/products/order/' + orderId + '/submit-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    
    const result = await response.json();
    if (result.success) {
      await Swal.fire({ icon: 'success', title: 'Success!', text: 'Payment proof submitted!', timer: 2000, showConfirmButton: false });
      location.reload();
    } else {
      Swal.fire({ icon: 'error', title: 'Error!', text: result.error || 'Failed to submit payment' });
    }
  } catch (error) {
    console.error('Submit payment error:', error);
    Swal.fire({ icon: 'error', title: 'Error!', text: 'An error occurred: ' + error.message });
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<i class="bi bi-send"></i> Submit Payment Proof';
  }
}

async function confirmPayment() {
  const orderId = window.OrderConfig.orderId;
  const result = await Swal.fire({
    title: 'Confirm Payment?', text: 'Have you received full payment from bidder?', icon: 'question',
    showCancelButton: true, confirmButtonText: 'Payment Received', cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const response = await fetch('/products/order/' + orderId + '/confirm-payment', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }
    });
    const res = await response.json();
    
    if (res.success) {
      await Swal.fire({ icon: 'success', title: 'Confirmed!', text: 'Payment confirmed!', timer: 2000, showConfirmButton: false });
      location.reload();
    } else {
      Swal.fire({ icon: 'error', title: 'Error!', text: res.error || 'Failed to confirm' });
    }
  } catch (error) {
    console.error('Confirm payment error:', error);
    Swal.fire({ icon: 'error', title: 'Error!', text: 'An error occurred: ' + error.message });
  }
}