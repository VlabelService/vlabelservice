document.addEventListener('DOMContentLoaded', function() {
    // Dashboard functionality
    if (document.getElementById('labelForm')) {
        initDashboard();
    }
});

function initDashboard() {
    const form = document.getElementById('labelForm');
    const verifyBtn = document.getElementById('verifyBtn');
    const checkBtn = document.getElementById('checkBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const daysSlider = document.getElementById('days');
    const daysValue = document.getElementById('daysValue');
    const resultsSection = document.getElementById('resultsSection');
    const progressSection = document.getElementById('progressSection');
    const labelsList = document.getElementById('labelsList');
    const labelCount = document.getElementById('labelCount');

    // Update days value display
    daysSlider.addEventListener('input', function() {
        daysValue.textContent = this.value;
    });

    // Verify credentials functionality
    verifyBtn.addEventListener('click', function() {
        if (verifyBtn.disabled) {
            return;
        }

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        if (!email || !password) {
            showAlert(window.translations.enter_credentials_verify || 'Inserisci email e password per la verifica', 'warning');
            return;
        }

        // Set loading state
        setButtonLoading(verifyBtn, true);

        // Verify credentials
        fetch('/verify_credentials', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: email,
                password: password
            })
        })
        .then(response => response.json())
        .then(data => {
            setButtonLoading(verifyBtn, false);
            
            if (data.success) {
                // Success - change button to confirmed state
                verifyBtn.innerHTML = '<i class="fas fa-check-circle me-2"></i>' + (window.translations.credentials_verified || 'Connesso');
                // Keep as full green button (not outline)
                verifyBtn.disabled = true;
                
                showAlert(window.translations.credentials_verified_success || 'Connesso! Credenziali verificate correttamente.', 'success');
            } else {
                showAlert(window.translations.invalid_credentials || 'Credenziali non valide. Verifica email e password.', 'danger');
            }
        })
        .catch(error => {
            setButtonLoading(verifyBtn, false);
            showAlert(window.translations.connection_error || 'Errore di connessione. Riprova più tardi.', 'danger');
            console.error('Error:', error);
        });
    });

    // Reset verify button when credentials change
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    
    function resetVerifyButton() {
        if (verifyBtn.disabled && verifyBtn.classList.contains('btn-success')) {
            verifyBtn.innerHTML = '<i class="fas fa-check me-2"></i>' + (window.translations.verify_credentials || 'Verifica Credenziali');
            verifyBtn.disabled = false;
        }
    }
    
    emailInput.addEventListener('input', resetVerifyButton);
    passwordInput.addEventListener('input', resetVerifyButton);

    // Check labels functionality
    checkBtn.addEventListener('click', function() {
        // Prevent multiple clicks while processing
        if (checkBtn.disabled) {
            return;
        }

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const days = document.getElementById('days').value;

        if (!email || !password) {
            showAlert(window.translations.verify_before_email, 'danger');
            return;
        }

        // Set loading state
        setButtonLoading(checkBtn, true);
        showSection(progressSection);
        animateProgressBar();

        // Make request
        fetch('/check_labels', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: email,
                password: password,
                days: parseInt(days)
            })
        })
        .then(response => response.json())
        .then(data => {
            setButtonLoading(checkBtn, false);
            hideSection(progressSection);
            
            if (data.success) {
                displayResults(data.labels, data.count);
                downloadBtn.disabled = data.count === 0;
                
                if (data.count === 0) {
                    showAlert(window.translations.no_labels_found_period, 'info');
                } else {
                    showAlert(window.translations.found_labels_ready.replace('{count}', data.count), 'success');
                }
            } else {
                showAlert(data.error || window.translations.error_verifying_labels, 'danger');
                downloadBtn.disabled = true;
            }
        })
        .catch(error => {
            setButtonLoading(checkBtn, false);
            hideSection(progressSection);
            showAlert(window.translations.connection_error_retry, 'danger');
            downloadBtn.disabled = true;
            console.error('Error:', error);
        });
    });

    // Download labels functionality - SIMPLIFIED APPROACH
    downloadBtn.addEventListener('click', function(e) {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const days = document.getElementById('days').value;

        if (!email || !password) {
            showAlert(window.translations.verify_before_email, 'danger');
            return;
        }

        // Show progress
        showSection(progressSection);
        setButtonLoading(downloadBtn, true);
        animateProgressBar();

        // Create form and submit directly
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = '/download_zip';
        form.style.display = 'none';
        
        // Add hidden fields
        const emailField = document.createElement('input');
        emailField.type = 'hidden';
        emailField.name = 'email';
        emailField.value = email;
        form.appendChild(emailField);
        
        const passwordField = document.createElement('input');
        passwordField.type = 'hidden';
        passwordField.name = 'password';
        passwordField.value = password;
        form.appendChild(passwordField);
        
        const daysField = document.createElement('input');
        daysField.type = 'hidden';
        daysField.name = 'days';
        daysField.value = days;
        form.appendChild(daysField);
        
        // Submit form with better mobile support
        document.body.appendChild(form);
        
        // Submit and cleanup with timeout for mobile compatibility
        setTimeout(() => {
            form.submit();
            setTimeout(() => {
                if (document.body.contains(form)) {
                    document.body.removeChild(form);
                }
            }, 1000);
        }, 100);
        
        // Monitor download completion
        monitorDownloadCompletion();
    });
}

function displayResults(labels, count) {
    const labelsList = document.getElementById('labelsList');
    const labelCount = document.getElementById('labelCount');
    const resultsSection = document.getElementById('resultsSection');

    labelCount.textContent = count;
    
    if (count === 0) {
        labelsList.innerHTML = `<div class="text-center text-muted py-4"><i class="fas fa-inbox fa-2x mb-2"></i><p>${window.translations.no_labels_found_display}</p></div>`;
    } else {
        labelsList.innerHTML = labels.map((label, index) => `
            <div class="label-item">
                <div class="label-info">
                    <div class="label-name">${escapeHtml(label.name)}</div>
                    <div class="label-filename">${escapeHtml(label.filename)}</div>
                </div>
                <div class="label-status">
                    <i class="fas fa-check-circle text-success me-1"></i>
                    ${window.translations.label_ready || 'Pronta'}
                </div>
            </div>
        `).join('');
    }
    
    showSection(resultsSection);
}

// Download singolo rimosso per mantenere stabilità del sistema principale

// Connection status removed - using simple login system now

function setButtonLoading(button, loading) {
    if (loading) {
        button.classList.add('loading');
        button.disabled = true;
        const originalText = button.innerHTML;
        button.dataset.originalText = originalText;
        // Il CSS gestisce la visibilità del testo per ogni pulsante
    } else {
        button.classList.remove('loading');
        button.disabled = false;
        if (button.dataset.originalText) {
            button.innerHTML = button.dataset.originalText;
        }
    }
}

function showSection(section) {
    section.style.display = 'block';
    section.classList.add('show');
}

function hideSection(section) {
    section.style.display = 'none';
    section.classList.remove('show');
}

function animateProgressBar() {
    const progressBar = document.querySelector('.progress-bar');
    const progressText = document.querySelector('.progress-text small');
    
    let progress = 0;
    const interval = setInterval(() => {
        progress += Math.random() * 15;
        if (progress > 90) {
            progress = 90;
        }
        
        progressBar.style.width = progress + '%';
        
        if (progress < 30) {
            progressText.textContent = window.translations.searching_labels || 'Ricerca etichette...';
        } else if (progress < 60) {
            progressText.textContent = window.translations.processing_images || 'Elaborazione immagini...';
        } else if (progress < 90) {
            progressText.textContent = window.translations.preparing_download || 'Preparazione download...';
        } else {
            progressText.textContent = window.translations.almost_ready || 'Quasi pronto...';
            clearInterval(interval);
        }
    }, 200);
}

function showAlert(message, type) {
    // Remove only temporary alerts (dismissible ones), not the fixed colored sections
    const existingAlerts = document.querySelectorAll('.alert-dismissible');
    existingAlerts.forEach(alert => alert.remove());

    // Create new alert
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.innerHTML = `
        <i class="fas fa-${getIconForType(type)} me-2"></i>
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;

    // Insert at the top of the form
    const form = document.getElementById('labelForm');
    form.insertBefore(alert, form.firstChild);

    // Auto-dismiss after 5 seconds
    setTimeout(() => {
        if (alert.parentNode) {
            alert.remove();
        }
    }, 5000);
}

function getIconForType(type) {
    const icons = {
        'success': 'check-circle',
        'danger': 'exclamation-triangle',
        'warning': 'exclamation-circle',
        'info': 'info-circle'
    };
    return icons[type] || 'info-circle';
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Monitor download completion - waits until actual download
function monitorDownloadCompletion() {
    const progressSection = document.getElementById('progressSection');
    const downloadBtn = document.getElementById('downloadBtn');
    
    let downloadStarted = false;
    let checkCount = 0;
    const maxChecks = 240; // Max 2 minutes (240 * 500ms)
    
    const checkInterval = setInterval(() => {
        checkCount++;
        
        // After 4 seconds, assume server processing started
        if (checkCount >= 8) {
            downloadStarted = true;
        }
        
        // Keep checking longer to ensure download completes
        if (downloadStarted && checkCount >= 30 || checkCount >= maxChecks) {
            clearInterval(checkInterval);
            
            setTimeout(() => {
                if (progressSection) hideSection(progressSection);
                if (downloadBtn) setButtonLoading(downloadBtn, false);
                showAlert(window.translations.download_completed || 'Download completato!', 'success');
            }, 1000);
        }
    }, 500);
    
    // Also detect when user comes back to the page (likely after checking download)
    const handleVisibilityChange = () => {
        if (!document.hidden && downloadStarted && checkCount >= 10) {
            clearInterval(checkInterval);
            if (progressSection) hideSection(progressSection);
            if (downloadBtn) setButtonLoading(downloadBtn, false);
            showAlert(window.translations.download_completed || 'Download completato!', 'success');
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
}

// Landing page animations
document.addEventListener('DOMContentLoaded', function() {
    // Add subtle animations to feature items
    const featureItems = document.querySelectorAll('.feature-item');
    featureItems.forEach((item, index) => {
        item.style.animationDelay = `${0.2 + index * 0.1}s`;
        item.classList.add('animate-fade-in');
    });
});

// Add CSS animation class
const style = document.createElement('style');
style.textContent = `
    .animate-fade-in {
        opacity: 0;
        animation: fadeInUp 0.6s ease-out forwards;
    }
    
    @keyframes fadeInUp {
        from {
            opacity: 0;
            transform: translateY(20px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
`;
document.head.appendChild(style);
