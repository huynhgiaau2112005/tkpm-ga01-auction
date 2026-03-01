$(document).ready(function() {
    let quillEditor;
    let quillEditors = {}; // Store multiple editors for edit mode
    let currentProductId = null;
    let currentProductName = '';
    
    // Initialize Quill editor when append modal is shown
    $('#appendDescModal').on('shown.bs.modal', function() {
        if (!quillEditor) {
            quillEditor = new Quill('#quill-editor-container', {
                theme: 'snow',
                placeholder: 'Enter additional description...',
                modules: {
                    toolbar: [
                        [{ 'header': [1, 2, 3, false] }],
                        ['bold', 'italic', 'underline', 'strike'],
                        [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                        [{ 'color': [] }, { 'background': [] }],
                        ['link', 'image'],
                        ['clean']
                    ]
                }
            });
        } else {
            quillEditor.setContents([]);
        }
    });

    // Handle edit updates button click
    $('.btn-edit-updates').on('click', function(e) {
        e.preventDefault();
        const productId = $(this).data('id');
        const productName = $(this).data('name');
        
        $('#editUpdatesModalLabel').text('Edit Description Updates - ' + productName);
        $('#editUpdatesBody').html('<div class="text-center py-5"><div class="spinner-border text-primary"></div><p class="mt-2">Loading updates...</p></div>');
        $('#editUpdatesModal').modal('show');
        
        // Load description updates
        $.ajax({
            url: `/seller/products/${productId}/description-updates`,
            method: 'GET',
            success: function(response) {
                if (response.updates && response.updates.length > 0) {
                    let html = '<div class="accordion" id="updatesAccordion">';
                    response.updates.forEach((update, index) => {
                        const updateDate = new Date(update.created_at).toLocaleString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                        });
                        html += `
                            <div class="accordion-item">
                                <h2 class="accordion-header" id="heading${update.id}">
                                    <button class="accordion-button ${index === 0 ? '' : 'collapsed'}" type="button" 
                                            data-bs-toggle="collapse" data-bs-target="#collapse${update.id}" 
                                            aria-expanded="${index === 0 ? 'true' : 'false'}" aria-controls="collapse${update.id}">
                                        <i class="bi bi-calendar3 me-2"></i> ${updateDate}
                                    </button>
                                </h2>
                                <div id="collapse${update.id}" class="accordion-collapse collapse ${index === 0 ? 'show' : ''}" 
                                     aria-labelledby="heading${update.id}" data-bs-parent="#updatesAccordion">
                                    <div class="accordion-body">
                                        <div id="editor-${update.id}" class="mb-3" style="height: 200px;"></div>
                                        <div class="d-flex justify-content-end gap-2">
                                            <button type="button" class="btn btn-primary btn-save-update" data-update-id="${update.id}">
                                                <i class="bi bi-check-circle me-1"></i>Save Changes
                                            </button>
                                            <button type="button" class="btn btn-danger btn-delete-update" data-update-id="${update.id}">
                                                <i class="bi bi-trash-fill me-1"></i>Delete
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        `;
                    });
                    html += '</div>';
                    $('#editUpdatesBody').html(html);
                    
                    // Initialize Quill editors for each update
                    response.updates.forEach(update => {
                        quillEditors[update.id] = new Quill(`#editor-${update.id}`, {
                            theme: 'snow',
                            modules: {
                                toolbar: [
                                    [{ 'header': [1, 2, 3, false] }],
                                    ['bold', 'italic', 'underline', 'strike'],
                                    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                                    [{ 'color': [] }, { 'background': [] }],
                                    ['link', 'image'],
                                    ['clean']
                                ]
                            }
                        });
                        quillEditors[update.id].root.innerHTML = update.content;
                    });
                } else {
                    $('#editUpdatesBody').html(`
                        <div class="text-center py-5 text-muted">
                            <i class="bi bi-inbox" style="font-size: 3rem;"></i>
                            <p class="mt-3">No description updates found for this product.</p>
                        </div>
                    `);
                }
            },
            error: function(xhr) {
                $('#editUpdatesBody').html(`
                    <div class="alert alert-danger">
                        <i class="bi bi-exclamation-triangle me-2"></i>
                        Failed to load updates: ${xhr.responseJSON?.message || 'Unknown error'}
                    </div>
                `);
            }
        });
    });

    // Handle save update button (using event delegation)
    $(document).on('click', '.btn-save-update', function(e) {
        e.preventDefault();
        const $btn = $(this);
        
        if ($btn.prop('disabled')) return;
        
        const updateId = $btn.data('update-id');
        const editor = quillEditors[updateId];
        
        if (!editor) {
            Swal.fire({ icon: 'error', title: 'Error!', text: 'Editor not found.' });
            return;
        }
        
        const content = editor.root.innerHTML.trim();
        
        if (!content || content === '<p><br></p>') {
            Swal.fire({ icon: 'warning', title: 'Empty Content', text: 'Please enter some content.' });
            return;
        }
        
        $btn.prop('disabled', true);
        const originalHTML = $btn.html();
        $btn.html('<span class="spinner-border spinner-border-sm me-1"></span>Saving...');
        
        $.ajax({
            url: `/seller/products/description-updates/${updateId}`,
            method: 'PUT',
            contentType: 'application/json',
            data: JSON.stringify({ content: content }),
            success: function(response) {
                Swal.fire({
                    icon: 'success',
                    title: 'Success!',
                    text: response.message || 'Updated successfully.',
                    timer: 1500,
                    showConfirmButton: false
                });
                $btn.prop('disabled', false);
                $btn.html(originalHTML);
            },
            error: function(xhr) {
                Swal.fire({
                    icon: 'error',
                    title: 'Error!',
                    text: xhr.responseJSON?.message || 'Failed to save update.'
                });
                $btn.prop('disabled', false);
                $btn.html(originalHTML);
            }
        });
    });

    // Handle delete update button (using event delegation)
    $(document).on('click', '.btn-delete-update', function(e) {
        e.preventDefault();
        
        const $btn = $(this);
        const updateId = $btn.data('update-id');
        
        Swal.fire({
            title: 'Delete Update?',
            text: 'Are you sure you want to delete this description update? This action cannot be undone.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc3545',
            cancelButtonColor: '#6c757d',
            confirmButtonText: 'Yes, delete it!'
        }).then((result) => {
            if (result.isConfirmed) {
                Swal.fire({
                    title: 'Deleting...',
                    html: 'Removing description update...',
                    allowOutsideClick: false,
                    didOpen: () => {
                        Swal.showLoading();
                    }
                });

                $.ajax({
                    url: `/seller/products/description-updates/${updateId}`,
                    method: 'DELETE',
                    success: function(response) {
                        Swal.fire({
                            icon: 'success',
                            title: 'Deleted!',
                            text: response.message || 'Deleted successfully.',
                            timer: 1500,
                            showConfirmButton: false
                        }).then(() => {
                            $('#editUpdatesModal').modal('hide');
                            setTimeout(() => {
                                location.reload();
                            }, 500);
                        });
                    },
                    error: function(xhr) {
                        Swal.fire({
                            icon: 'error',
                            title: 'Error!',
                            text: xhr.responseJSON?.message || 'Failed to delete update.'
                        });
                    }
                });
            }
        });
    });

    // Handle append description button click
    $('.btn-append-desc').on('click', function(e) {
        e.preventDefault();
        currentProductId = $(this).data('id');
        currentProductName = $(this).data('name');
        
        $('#modalProductName').text(currentProductName);
        $('#appendDescModal').modal('show');
    });

    // Handle save append description
    $('#btnSaveAppendDesc').on('click', function() {
        const $btn = $(this);
        
        if ($btn.prop('disabled')) return;
        
        const description = quillEditor.root.innerHTML.trim();
        
        if (!description || description === '<p><br></p>') {
            Swal.fire({
                icon: 'warning',
                title: 'Empty Description',
                text: 'Please enter some description content.'
            });
            return;
        }
        
        $btn.prop('disabled', true);
        const originalHTML = $btn.html();
        $btn.html('<span class="spinner-border spinner-border-sm me-1"></span>Saving...');
        
        $.ajax({
            url: `/seller/products/${currentProductId}/append-description`,
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({
                description: description
            }),
            success: function(response) {
                Swal.fire({
                    icon: 'success',
                    title: 'Success!',
                    text: response.message || 'Description appended successfully.',
                    timer: 1500,
                    showConfirmButton: false
                });
                $('#appendDescModal').modal('hide');
                $btn.prop('disabled', false);
                $btn.html(originalHTML);
            },
            error: function(xhr) {
                Swal.fire({
                    icon: 'error',
                    title: 'Error!',
                    text: xhr.responseJSON?.message || 'Failed to append description.'
                });
                $btn.prop('disabled', false);
                $btn.html(originalHTML);
            }
        });
    });
});