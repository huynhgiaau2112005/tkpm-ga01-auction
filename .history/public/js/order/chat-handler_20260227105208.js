let isSendingMessage = false;

async function sendChatMessage() {
  const orderId = window.OrderConfig.orderId;
  const input = document.getElementById('chatInput');
  const message = input.value.trim();
  
  if (!message || isSendingMessage) return;
  
  isSendingMessage = true;
  input.disabled = true;
  const originalValue = input.value;
  input.value = 'Sending...';
  
  try {
    const response = await fetch('/products/order/' + orderId + '/send-message', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message })
    });
    const result = await response.json();
    
    if (result.success) {
      input.value = '';
      const chatMessages = document.getElementById('chatMessages');
      if (chatMessages) {
        const messagesResponse = await fetch('/products/order/' + orderId + '/messages');
        const messagesData = await messagesResponse.json();
        if (messagesData.success) {
          chatMessages.innerHTML = messagesData.messagesHtml || '';
          chatMessages.scrollTop = chatMessages.scrollHeight;
        }
      }
    } else {
      input.value = originalValue;
      Swal.fire({ icon: 'error', title: 'Error!', text: 'Failed to send message', toast: true, position: 'top-end', timer: 3000, showConfirmButton: false });
    }
  } catch (error) {
    console.error('Send message error:', error);
    input.value = originalValue;
    Swal.fire({ icon: 'error', title: 'Error!', text: 'An error occurred while sending message', toast: true, position: 'top-end', timer: 3000, showConfirmButton: false });
  } finally {
    input.disabled = false;
    isSendingMessage = false;
    input.focus();
  }
}

// Auto scroll on load
window.addEventListener('DOMContentLoaded', () => {
  const chatMessages = document.getElementById('chatMessages');
  if (chatMessages) {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
});

function toggleChat() {
  const chatWidget = document.getElementById('chatWidget');
  const toggleBtn = document.getElementById('chatToggleBtn');
  const chatMessages = document.getElementById('chatMessages');
  
  chatWidget.classList.toggle('minimized');
  
  if (chatWidget.classList.contains('minimized')) {
    toggleBtn.innerHTML = '<i class="bi bi-chevron-up"></i>';
  } else {
    toggleBtn.innerHTML = '<i class="bi bi-chevron-down"></i>';
    if (chatMessages) {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }
}