async function submitShipping(event) {
  event.preventDefault();
  const orderId = window.OrderConfig.orderId;
  const form = event.target;
  const submitBtn = document.getElementById('submitShippingBtn');
  const trackingNumber = form.querySelector('[name="tracking_number"]').value.trim();
  const shippingProvider = form.querySelector('[name="shipping_provider"]').value;
  const shippingProofInput = document.getElementById('shippingProofInput');
  
  if (!trackingNumber) {
    Swal.fire({ icon: 'error', title: 'Missing Information', text: 'Please enter the tracking number.', confirmButtonColor: '#72AEC8' });
    document.getElementById('trackingNumber').focus();
    return;
  }
  
  if (!shippingProvider) {
    Swal.fire({ icon: 'error', title: 'Missing Information', text: 'Please select a shipping provider.', confirmButtonColor: '#72AEC8' });
    document.getElementById('shippingProvider').focus();
    return;
  }
  
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Sending...';
  
  try {
    let imageUrls = [];
    if (shippingProofInput.files && shippingProofInput.files.length > 0) {
      if (shippingProofInput.files.length > 2) {
        Swal.fire({ icon: 'warning', title: 'Too Many Images!', text: 'Maximum 2 images allowed!', confirmButtonColor: '#72AEC8' });
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="bi bi-truck"></i> Update Shipping';
        return;
      }
      
      const formData = new FormData();
      Array.from(shippingProofInput.files).forEach(file => {
        formData.append('images', file);
      });
      
      const uploadResponse = await fetch('/products/order/upload-images', { method: 'POST', body: formData });
      if (!uploadResponse.ok) throw new Error('Image upload failed');
      
      const uploadResult = await uploadResponse.json();
      imageUrls = uploadResult.urls;
    }
    
    const data = {
      tracking_number: trackingNumber,
      shipping_provider: shippingProvider,
      shipping_proof_urls: imageUrls,
      note: form.querySelector('[name="note"]').value
    };
    
    const response = await fetch('/products/order/' + orderId + '/submit-shipping', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    
    const result = await response.json();
    if (result.success) {
      await Swal.fire({ icon: 'success', title: 'Success!', text: 'Shipping info updated!', timer: 2000, showConfirmButton: false });
      location.reload();
    } else {
      Swal.fire({ icon: 'error', title: 'Error!', text: result.error || 'Failed to update' });
    }
  } catch (error) {
    console.error('Submit shipping error:', error);
    Swal.fire({ icon: 'error', title: 'Error!', text: 'An error occurred: ' + error.message });
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<i class="bi bi-truck"></i> Update Shipping';
  }
}

async function confirmDelivery() {
  const orderId = window.OrderConfig.orderId;
  const result = await Swal.fire({
    title: 'Confirm Receipt?', text: 'Did you receive the item in good condition?', icon: 'question',
    showCancelButton: true, confirmButtonText: 'Confirm Receipt', cancelButtonText: 'Cancel'
  });
  
  if (!result.isConfirmed) return;
  
  try {
    const response = await fetch('/products/order/' + orderId + '/confirm-delivery', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }
    });
    const res = await response.json();
    
    if (res.success) {
      await Swal.fire({ icon: 'success', title: 'Confirmed!', text: 'Receipt confirmed!', timer: 2000, showConfirmButton: false });
      location.reload();
    } else {
      Swal.fire({ icon: 'error', title: 'Error!', text: res.error || 'Failed to confirm' });
    }
  } catch (error) {
    console.error('Confirm delivery error:', error);
    Swal.fire({ icon: 'error', title: 'Error!', text: 'An error occurred: ' + error.message });
  }
}