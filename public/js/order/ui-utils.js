// Setup image previews
document.getElementById('paymentProofInput')?.addEventListener('change', function(e) {
  setupImagePreview(e.target, 'paymentProofPreview');
});

document.getElementById('shippingProofInput')?.addEventListener('change', function(e) {
  setupImagePreview(e.target, 'shippingProofPreview');
});

function setupImagePreview(input, previewId) {
  const preview = document.getElementById(previewId);
  preview.innerHTML = '';
  if (input.files) {
    Array.from(input.files).forEach(file => {
      const reader = new FileReader();
      reader.onload = function(e) {
        const col = document.createElement('div');
        col.className = 'col-4';
        col.innerHTML = `<img src="${e.target.result}" class="img-thumbnail" style="width: 100%; height: 100px; object-fit: cover;">`;
        preview.appendChild(col);
      };
      reader.readAsDataURL(file);
    });
  }
}

// Image modal functions
function showImageModal(imageSrc) {
  const modal = document.getElementById('imageModal');
  const modalImg = document.getElementById('modalImage');
  modalImg.src = imageSrc;
  modal.style.display = 'flex';
}

function closeImageModal() {
  const modal = document.getElementById('imageModal');
  modal.style.display = 'none';
}

document.getElementById('imageModal')?.addEventListener('click', function(e) {
  if (e.target === this) {
    closeImageModal();
  }
});