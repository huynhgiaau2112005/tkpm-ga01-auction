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

// ==================== COMMENTS & REPLIES ====================
document.addEventListener('DOMContentLoaded', function() {
  const commentForm = document.querySelector('.comment-form form');
  if (commentForm) {
    commentForm.addEventListener('submit', function(e) {
      const submitBtn = this.querySelector('button[type="submit"]');
      if (submitBtn.disabled) {
        e.preventDefault();
        return false;
      }
      submitBtn.disabled = true;
      const originalHTML = submitBtn.innerHTML;
      submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Posting...';
      setTimeout(() => {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
      }, 3000);
    });
  }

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

      if (replyInput) {
        replyInput.innerHTML = '';
      }

      replyForm.style.display = 'none';
      replyBtn.style.display = 'inline-block';
    });
  });

  document.querySelectorAll('.reply-input').forEach(editor => {
    const form = editor.closest('form');
    if (form) {
      form.addEventListener('submit', function (e) {
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn && submitBtn.disabled) {
          e.preventDefault();
          return false;
        }
        
        const hiddenInput = form.querySelector('.reply-content-hidden');
        if (hiddenInput) {
          hiddenInput.value = editor.textContent;
        }
        
        if (submitBtn) {
          submitBtn.disabled = true;
          const originalHTML = submitBtn.innerHTML;
          submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Sending...';
          setTimeout(() => {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalHTML;
          }, 3000);
        }
      });
    }
  });
});