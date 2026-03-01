document.addEventListener('DOMContentLoaded', function() {
  function updateCountdowns() {
    // Lấy tất cả các thẻ có class countdown-timer trên bất kỳ trang nào
    const countdownElements = document.querySelectorAll('.countdown-timer');
    
    countdownElements.forEach(element => {
      const endDateStr = element.getAttribute('data-end-date');
      if (!endDateStr) return;

      const endDate = new Date(endDateStr);
      const now = new Date();
      const timeLeft = endDate - now;
      
      if (timeLeft <= 0) {
        element.textContent = 'Ended';
        element.classList.remove('text-danger', 'fw-bold');
        element.classList.add('text-muted');
        return;
      }
      
      // Calculate time units
      const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
      const hours = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
      
      // Lấy định dạng từ data-attribute, mặc định là chuẩn (standard)
      const format = element.getAttribute('data-format') || 'standard';
      let timeString = '';
      
      if (format === 'compact') {
        // Định dạng của trang Home (dùng dấu hai chấm)
        if (days > 0) {
          timeString = `${days}d ${hours}h ${minutes}m`;
        } else if (hours > 0) {
          timeString = `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        } else if (minutes > 0) {
          timeString = `${minutes}:${String(seconds).padStart(2, '0')}`;
        } else {
          timeString = `${seconds}s`;
        }
      } else {
        // Định dạng của trang List (dùng chữ)
        if (days > 0) {
          timeString = `${days}d ${hours}h ${minutes}m`;
        } else if (hours > 0) {
          timeString = `${hours}h ${minutes}m ${seconds}s`;
        } else if (minutes > 0) {
          timeString = `${minutes}m ${seconds}s`;
        } else {
          timeString = `${seconds}s`;
        }
      }
      
      element.textContent = timeString;

      // Đổi màu cảnh báo khi sắp hết giờ (< 1 tiếng)
      if (days === 0 && hours < 1) {
        element.classList.remove('text-danger');
        element.classList.add('text-danger', 'fw-bold');
      }
    });
  }
  
  // Update ngay lập tức và thiết lập interval 1 giây
  updateCountdowns();
  setInterval(updateCountdowns, 1000);
});