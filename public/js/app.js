// ==================== THEME & SETTINGS ====================

const themeToggle = document.getElementById('themeToggle');
const settingsToggle = document.getElementById('settingsToggle');
const settingsPanel = document.getElementById('settingsPanel');
const settingsClose = document.getElementById('settingsClose');
const colorOptions = document.querySelectorAll('.color-option');

// Load saved theme
const savedTheme = localStorage.getItem('theme') || 'light';
const savedColor = localStorage.getItem('colorTheme') || 'purple';
document.documentElement.setAttribute('data-theme', savedTheme);
applyColorTheme(savedColor);
updateThemeIcon(savedTheme);

// Theme toggle
if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeIcon(newTheme);
    });
}

function updateThemeIcon(theme) {
    if (themeToggle) {
        themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
    }
}

// Settings panel
if (settingsToggle) {
    settingsToggle.addEventListener('click', () => {
        settingsPanel.classList.add('open');
    });
}

if (settingsClose) {
    settingsClose.addEventListener('click', () => {
        settingsPanel.classList.remove('open');
    });
}

// Color theme selection
colorOptions.forEach(option => {
    const theme = option.getAttribute('data-theme');
    if (theme === savedColor) {
        option.classList.add('active');
    }

    option.addEventListener('click', () => {
        colorOptions.forEach(opt => opt.classList.remove('active'));
        option.classList.add('active');
        applyColorTheme(theme);
        localStorage.setItem('colorTheme', theme);
    });
});

function applyColorTheme(theme) {
    const themes = {
        purple: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        blue: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
        pink: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        green: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
        orange: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
        sunset: 'linear-gradient(135deg, #ff6a00 0%, #ee0979 100%)'
    };

    if (document.documentElement.getAttribute('data-theme') !== 'dark') {
        document.body.style.background = themes[theme];
    }
}

// ==================== PARTICLES ====================

function createParticles() {
    const particles = document.getElementById('particles');
    if (!particles) return;
    
    const particleCount = 60;

    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        particle.style.width = Math.random() * 120 + 40 + 'px';
        particle.style.height = particle.style.width;
        particle.style.left = Math.random() * 100 + '%';
        particle.style.top = Math.random() * 100 + '%';
        particle.style.animationDelay = Math.random() * 20 + 's';
        particle.style.animationDuration = Math.random() * 20 + 15 + 's';
        particles.appendChild(particle);
    }
}

createParticles();

// ==================== STATISTICS ANIMATION ====================

function animateStats() {
    const stats = document.querySelectorAll('.stat-number');
    stats.forEach(stat => {
        const target = parseInt(stat.getAttribute('data-target'));
        if (target) {
            let current = 0;
            const increment = target / 100;
            const timer = setInterval(() => {
                current += increment;
                if (current >= target) {
                    current = target;
                    clearInterval(timer);
                }
                stat.textContent = Math.floor(current).toLocaleString();
            }, 20);
        }
    });
}

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            animateStats();
            observer.unobserve(entry.target);
        }
    });
});

const statsSection = document.querySelector('.stats-section');
if (statsSection) {
    observer.observe(statsSection);
}

// ==================== TABS ====================

const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const tabName = btn.getAttribute('data-tab');
        
        tabBtns.forEach(b => b.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));
        
        btn.classList.add('active');
        const targetTab = document.getElementById(tabName + 'Tab');
        if (targetTab) {
            targetTab.classList.add('active');
        }
    });
});

// ==================== SINGLE FILE UPLOAD ====================

const API_URL = '/api';
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const previewContainer = document.getElementById('previewContainer');
const convertBtn = document.getElementById('convertBtn');
const downloadBtn = document.getElementById('downloadBtn');
const progressContainer = document.getElementById('progressContainer');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const notification = document.getElementById('notification');
const notificationText = document.getElementById('notificationText');

let currentFile = null;
let convertedFileName = null;

if (uploadArea && fileInput) {
    const browseBtn = uploadArea.querySelector('.browse-btn');
    
    if (browseBtn) {
        browseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            fileInput.click();
        });
    }

    uploadArea.addEventListener('click', (e) => {
        if (e.target !== browseBtn) {
            fileInput.click();
        }
    });

    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length) {
            handleFile(e.target.files[0]);
        }
    });
}

function handleFile(file) {
    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
        showNotification('File size must be less than 50MB', 'error');
        return;
    }

    currentFile = file;
    convertedFileName = null;
    if (convertBtn) convertBtn.disabled = false;
    if (downloadBtn) downloadBtn.disabled = true;
    if (progressContainer) progressContainer.style.display = 'none';

    displayPreview(file);
}

function displayPreview(file) {
    if (!previewContainer) return;
    
    previewContainer.innerHTML = '';

    if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = document.createElement('img');
            img.src = e.target.result;
            img.classList.add('preview-image');
            img.alt = 'Preview';
            previewContainer.appendChild(img);
        };
        reader.readAsDataURL(file);
    } else {
        const fileInfo = createFileInfo(file);
        previewContainer.appendChild(fileInfo);
    }
}

function createFileInfo(file) {
    const div = document.createElement('div');
    div.className = 'file-info';
    const icon = getFileIcon(file.type);
    div.innerHTML = `
        <i class="${icon}" style="color: var(--primary);"></i>
        <h3>${file.name}</h3>
        <p>Type: ${file.type || 'Unknown'}</p>
        <p>Size: ${formatFileSize(file.size)}</p>
    `;
    return div;
}

function getFileIcon(mimeType) {
    if (mimeType.includes('word')) return 'far fa-file-word';
    if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) return 'far fa-file-excel';
    if (mimeType.includes('powerpoint') || mimeType.includes('presentation')) return 'far fa-file-powerpoint';
    if (mimeType.includes('pdf')) return 'far fa-file-pdf';
    if (mimeType.includes('text')) return 'far fa-file-alt';
    if (mimeType.includes('image')) return 'far fa-file-image';
    return 'far fa-file';
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

if (convertBtn) {
    convertBtn.addEventListener('click', async () => {
        if (!currentFile) return;

        if (currentFile.type === 'application/pdf') {
            showNotification('File is already in PDF format!', 'error');
            return;
        }

        convertBtn.innerHTML = '<span class="spinner"></span> Converting...';
        convertBtn.disabled = true;
        if (progressContainer) progressContainer.style.display = 'block';

        try {
            const formData = new FormData();
            formData.append('file', currentFile);

            console.log('Sending file to:', `${API_URL}/convert`);

            const response = await fetch(`${API_URL}/convert`, {
                method: 'POST',
                body: formData
            });

            console.log('Response status:', response.status);

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Conversion failed');
            }

            const result = await response.json();
            convertedFileName = result.filename;

            convertBtn.innerHTML = '<i class="fas fa-check"></i> Converted Successfully';
            convertBtn.style.background = 'var(--gradient-success)';
            if (progressContainer) progressContainer.style.display = 'none';
            if (downloadBtn) downloadBtn.disabled = false;

            showNotification('🎉 File converted successfully!', 'success');

            setTimeout(() => {
                convertBtn.innerHTML = '<i class="fas fa-magic"></i> <span>Convert to PDF</span>';
                convertBtn.style.background = '';
                convertBtn.disabled = false;
            }, 2500);

        } catch (error) {
            console.error('Conversion error:', error);
            convertBtn.innerHTML = '<i class="fas fa-times"></i> Conversion Failed';
            convertBtn.style.background = 'var(--gradient-secondary)';
            if (progressContainer) progressContainer.style.display = 'none';

            showNotification('❌ ' + (error.message || 'Conversion failed. Please try again.'), 'error');

            setTimeout(() => {
                convertBtn.innerHTML = '<i class="fas fa-magic"></i> <span>Convert to PDF</span>';
                convertBtn.style.background = '';
                convertBtn.disabled = false;
            }, 2500);
        }
    });
}

if (downloadBtn) {
    downloadBtn.addEventListener('click', async () => {
        if (!convertedFileName) return;

        try {
            const response = await fetch(`${API_URL}/download/${convertedFileName}`);
            if (!response.ok) throw new Error('Download failed');

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = convertedFileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);

            showNotification('✅ File downloaded successfully!', 'success');
        } catch (error) {
            console.error('Download error:', error);
            showNotification('❌ Download failed. Please try again.', 'error');
        }
    });
}

// ==================== BATCH UPLOAD ====================

const batchUploadArea = document.getElementById('batchUploadArea');
const batchFileInput = document.getElementById('batchFileInput');
const batchFilesList = document.getElementById('batchFilesList');
const batchConvertBtn = document.getElementById('batchConvertBtn');
const batchDownloadBtn = document.getElementById('batchDownloadBtn');
const batchStatus = document.getElementById('batchStatus');

let batchFiles = [];
let convertedBatchFiles = [];

if (batchUploadArea && batchFileInput) {
    const batchBrowseBtn = batchUploadArea.querySelector('.browse-btn');

    if (batchBrowseBtn) {
        batchBrowseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            batchFileInput.click();
        });
    }

    batchUploadArea.addEventListener('click', (e) => {
        if (e.target !== batchBrowseBtn) {
            batchFileInput.click();
        }
    });

    batchUploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        batchUploadArea.classList.add('dragover');
    });

    batchUploadArea.addEventListener('dragleave', () => {
        batchUploadArea.classList.remove('dragover');
    });

    batchUploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        batchUploadArea.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            handleBatchFiles(Array.from(e.dataTransfer.files));
        }
    });

    batchFileInput.addEventListener('change', (e) => {
        if (e.target.files.length) {
            handleBatchFiles(Array.from(e.target.files));
        }
    });
}

function handleBatchFiles(files) {
    const maxSize = 50 * 1024 * 1024;
    
    files.forEach(file => {
        if (file.size > maxSize) {
            showNotification(`${file.name} is too large (max 50MB)`, 'error');
            return;
        }
        
        if (!batchFiles.find(f => f.name === file.name)) {
            batchFiles.push(file);
        }
    });

    updateBatchList();
}

function updateBatchList() {
    if (!batchFilesList) return;
    
    batchFilesList.innerHTML = '';
    
    if (batchFiles.length === 0) {
        if (batchConvertBtn) batchConvertBtn.disabled = true;
        if (batchStatus) batchStatus.textContent = 'No files selected';
        return;
    }

    batchFiles.forEach((file, index) => {
        const item = document.createElement('div');
        item.className = 'batch-file-item';
        const icon = getFileIcon(file.type);
        
        item.innerHTML = `
            <i class="${icon}"></i>
            <div class="batch-file-info">
                <div class="batch-file-name">${file.name}</div>
                <div class="batch-file-size">${formatFileSize(file.size)}</div>
            </div>
            <button class="batch-file-remove" data-index="${index}">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        batchFilesList.appendChild(item);
    });

    // Add remove listeners
    document.querySelectorAll('.batch-file-remove').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.getAttribute('data-index'));
            batchFiles.splice(index, 1);
            updateBatchList();
        });
    });

    if (batchConvertBtn) batchConvertBtn.disabled = false;
    if (batchStatus) batchStatus.textContent = `${batchFiles.length} file(s) ready to convert`;
}

if (batchConvertBtn) {
    batchConvertBtn.addEventListener('click', async () => {
        if (batchFiles.length === 0) return;

        batchConvertBtn.innerHTML = '<span class="spinner"></span> Converting...';
        batchConvertBtn.disabled = true;
        convertedBatchFiles = [];

        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < batchFiles.length; i++) {
            const file = batchFiles[i];
            if (batchStatus) batchStatus.textContent = `Converting ${i + 1}/${batchFiles.length}...`;

            try {
                const formData = new FormData();
                formData.append('file', file);

                const response = await fetch(`${API_URL}/convert`, {
                    method: 'POST',
                    body: formData
                });

                if (!response.ok) throw new Error('Conversion failed');

                const result = await response.json();
                convertedBatchFiles.push(result.filename);
                successCount++;

            } catch (error) {
                console.error(`Failed to convert ${file.name}:`, error);
                failCount++;
            }
        }

        batchConvertBtn.innerHTML = '<i class="fas fa-check"></i> <span>Conversion Complete</span>';
        batchConvertBtn.style.background = 'var(--gradient-success)';
        if (batchDownloadBtn) batchDownloadBtn.disabled = false;
        if (batchStatus) batchStatus.textContent = `✅ ${successCount} converted, ❌ ${failCount} failed`;

        showNotification(`Batch conversion complete! ${successCount} files converted.`, 'success');

        setTimeout(() => {
            batchConvertBtn.innerHTML = '<i class="fas fa-magic"></i> <span>Convert All</span>';
            batchConvertBtn.style.background = '';
            batchConvertBtn.disabled = false;
        }, 3000);
    });
}

if (batchDownloadBtn) {
    batchDownloadBtn.addEventListener('click', async () => {
        if (convertedBatchFiles.length === 0) return;

        if (batchStatus) batchStatus.textContent = `Downloading ${convertedBatchFiles.length} files...`;

        for (const filename of convertedBatchFiles) {
            try {
                const response = await fetch(`${API_URL}/download/${filename}`);
                if (!response.ok) continue;

                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = filename;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(url);

                await new Promise(resolve => setTimeout(resolve, 500));

            } catch (error) {
                console.error(`Failed to download ${filename}:`, error);
            }
        }

        showNotification('All files downloaded!', 'success');
        if (batchStatus) batchStatus.textContent = 'Downloads complete!';
    });
}

// ==================== UTILITIES ====================

function showNotification(message, type) {
    if (!notification || !notificationText) return;
    
    notificationText.textContent = message;
    notification.className = `notification ${type} show`;

    const icon = notification.querySelector('i');
    if (icon) {
        if (type === 'success') {
            icon.className = 'fas fa-check-circle';
        } else {
            icon.className = 'fas fa-exclamation-circle';
        }
    }

    setTimeout(() => {
        notification.classList.remove('show');
    }, 4500);
}

// Close settings panel when clicking outside
document.addEventListener('click', (e) => {
    if (settingsPanel && settingsToggle && !settingsPanel.contains(e.target) && e.target !== settingsToggle && !settingsToggle.contains(e.target)) {
        settingsPanel.classList.remove('open');
    }
});