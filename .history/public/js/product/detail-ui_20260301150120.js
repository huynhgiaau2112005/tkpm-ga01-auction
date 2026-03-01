// ==================== GALLERY & LIGHTBOX ====================
let currentImageIndex = 0;

function galleryNext() {
  const thumbnails = document.querySelectorAll('.gallery-thumb');
  if (thumbnails.length > 0) {
    const nextIndex = (currentImageIndex + 1) % thumbnails.length;
    thumbnails[nextIndex].click();
  }
}

function galleryPrev() {
  const thumbnails = document.querySelectorAll('.gallery-thumb');
  if (thumbnails.length > 0) {
    const prevIndex = (currentImageIndex - 1 + thumbnails.length) % thumbnails.length;
    thumbnails[prevIndex].click();
  }
}

function changeMainImage(element, index) {
  const imgSrc = element.querySelector('img').src;
  document.getElementById('mainImage').src = imgSrc;
  currentImageIndex = index;
  document.querySelectorAll('.gallery-thumb').forEach(thumb => {
    thumb.classList.remove('active');
  });
  element.classList.add('active');
}

function openLightbox(index) {
  currentImageIndex = index;
  const lightbox = document.getElementById('lightbox');
  const lightboxImage = document.getElementById('lightboxImage');
  lightboxImage.src = window.ProductConfig.galleryImages[index];
  document.getElementById('currentImageNum').textContent = index + 1;
  lightbox.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  const lightbox = document.getElementById('lightbox');
  lightbox.style.display = 'none';
  document.body.style.overflow = 'auto';
}

function nextImage() {
  currentImageIndex = (currentImageIndex + 1) % window.ProductConfig.galleryImages.length;
  document.getElementById('lightboxImage').src = window.ProductConfig.galleryImages[currentImageIndex];
  document.getElementById('currentImageNum').textContent = currentImageIndex + 1;
}

function prevImage() {
  currentImageIndex = (currentImageIndex - 1 + window.ProductConfig.galleryImages.length) % window.ProductConfig.galleryImages.length;
  document.getElementById('lightboxImage').src = window.ProductConfig.galleryImages[currentImageIndex];
  document.getElementById('currentImageNum').textContent = currentImageIndex + 1;
}

document.addEventListener('keydown', function (event) {
  const lightbox = document.getElementById('lightbox');
  if (lightbox.style.display === 'flex') {
    if (event.key === 'ArrowLeft') prevImage();
    if (event.key === 'ArrowRight') nextImage();
    if (event.key === 'Escape') closeLightbox();
  }
});

window.addEventListener('load', function () {
  const mainImage = document.getElementById('mainImage');
  if (mainImage) {
    mainImage.addEventListener('click', function () {
      openLightbox(currentImageIndex);
    });
  }
});

// ==================== TOGGLES ====================
function toggleDescription() {
  const descContent = document.getElementById('descriptionContent');
  const descToggle = document.getElementById('descriptionToggle');
  const isHidden = descContent.style.display === 'none';
  descContent.style.display = isHidden ? 'block' : 'none';
  descToggle.innerHTML = isHidden ? '<i class="bi bi-chevron-up"></i>' : '<i class="bi bi-chevron-down"></i>';
}

function toggleDetails() {
  const detailsContent = document.getElementById('detailsContent');
  const detailsToggle = document.getElementById('detailsToggle');
  const isHidden = detailsContent.style.display === 'none';
  detailsContent.style.display = isHidden ? 'block' : 'none';
  detailsToggle.innerHTML = isHidden ? '<i class="bi bi-chevron-up"></i>' : '<i class="bi bi-chevron-down"></i>';
}

// ==================== SMART COUNTDOWN ====================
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
      setTimeout(() => { window.location.reload(); }, 1000);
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
    
    if (days === 0 && hours < 1) countdownElement.classList.add('fw-bold');
  }
}

document.addEventListener('DOMContentLoaded', function() {
  if (window.ProductConfig.productStatus === "ACTIVE") {
    updateSmartCountdown();
    setInterval(updateSmartCountdown, 1000);
  }
});