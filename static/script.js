document.addEventListener('DOMContentLoaded', () => {
  // Application State
  let allNotes = [];
  let categories = [];
  let lastUpdated = null;
  let activeCategory = 'all';
  let searchQuery = '';

  // DOM Elements
  const refreshBtn = document.getElementById('refresh-btn');
  const refreshSpinner = refreshBtn.querySelector('.spinner');
  const refreshText = refreshBtn.querySelector('.btn-text');
  const lastUpdatedEl = document.getElementById('last-updated');
  const searchInput = document.getElementById('search-input');
  const categoryFilters = document.getElementById('category-filters');
  const notesContainer = document.getElementById('notes-container');
  const totalCountEl = document.getElementById('total-count');
  
  // Modal Elements
  const tweetModal = document.getElementById('tweet-modal');
  const modalClose = document.getElementById('modal-close');
  const modalCancel = document.getElementById('modal-cancel');
  const tweetTextarea = document.getElementById('tweet-textarea');
  const charCount = document.getElementById('char-count');
  const modalTweetBtn = document.getElementById('modal-tweet-btn');
  const modalCopyBtn = document.getElementById('modal-copy-btn');
  
  // Initialize Toast Container
  const toastContainer = document.createElement('div');
  toastContainer.className = 'toast-container';
  document.body.appendChild(toastContainer);

  // Helper: Toast Notifications
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconSvg = '';
    if (type === 'success') {
      iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg>`;
    } else if (type === 'error') {
      iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>`;
    } else {
      iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>`;
    }
    
    toast.innerHTML = `
      ${iconSvg}
      <div class="toast-message">${message}</div>
    `;
    
    toastContainer.appendChild(toast);
    
    // Trigger Reflow for transition
    toast.offsetHeight;
    toast.classList.add('show');
    
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 350);
    }, 3500);
  }

  // Helper: Relative Time Format
  function formatRelativeTime(timestamp) {
    if (!timestamp) return 'Never';
    const seconds = Math.floor(new Date().getTime() / 1000 - timestamp);
    
    if (seconds < 10) return 'Just now';
    if (seconds < 60) return `${seconds}s ago`;
    
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    
    return new Date(timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  // Update last updated text every minute
  setInterval(() => {
    if (lastUpdated) {
      lastUpdatedEl.textContent = `Updated: ${formatRelativeTime(lastUpdated)}`;
    }
  }, 10000);

  // Helper: Map note types to style configurations
  function getStyleForType(type) {
    const norm = type.toLowerCase();
    if (norm.includes('feature')) {
      return {
        accent: 'var(--color-feature)',
        bg: 'var(--color-feature-bg)',
        glow: 'hsla(142, 70%, 45%, 0.05)'
      };
    }
    if (norm.includes('announcement')) {
      return {
        accent: 'var(--color-announcement)',
        bg: 'var(--color-announcement-bg)',
        glow: 'hsla(270, 75%, 65%, 0.05)'
      };
    }
    if (norm.includes('change')) {
      return {
        accent: 'var(--color-change)',
        bg: 'var(--color-change-bg)',
        glow: 'hsla(38, 92%, 50%, 0.05)'
      };
    }
    if (norm.includes('issue')) {
      return {
        accent: 'var(--color-issue)',
        bg: 'var(--color-issue-bg)',
        glow: 'hsla(346, 80%, 55%, 0.05)'
      };
    }
    if (norm.includes('breaking')) {
      return {
        accent: 'var(--color-breaking)',
        bg: 'var(--color-breaking-bg)',
        glow: 'hsla(15, 85%, 55%, 0.05)'
      };
    }
    return {
      accent: 'var(--color-default)',
      bg: 'var(--color-default-bg)',
      glow: 'transparent'
    };
  }

  // Render Category Filter Pills
  function renderCategoryFilters() {
    categoryFilters.innerHTML = '';
    
    // Add "All" pill
    const allPill = document.createElement('button');
    allPill.className = `filter-pill ${activeCategory === 'all' ? 'active' : ''}`;
    allPill.textContent = 'All Updates';
    allPill.addEventListener('click', () => setCategory('all'));
    categoryFilters.appendChild(allPill);
    
    // Add dynamically parsed categories
    categories.forEach(cat => {
      const pill = document.createElement('button');
      pill.className = `filter-pill ${activeCategory === cat ? 'active' : ''}`;
      pill.textContent = cat;
      pill.addEventListener('click', () => setCategory(cat));
      categoryFilters.appendChild(pill);
    });
  }

  // Filter state updates
  function setCategory(category) {
    activeCategory = category;
    document.querySelectorAll('.filter-pill').forEach(pill => {
      if (pill.textContent === (category === 'all' ? 'All Updates' : category)) {
        pill.classList.add('active');
      } else {
        pill.classList.remove('active');
      }
    });
    filterAndRender();
  }

  // Main Filtering and Rendering Logic
  function filterAndRender() {
    let filtered = allNotes;
    
    // Apply category filter
    if (activeCategory !== 'all') {
      filtered = filtered.filter(note => note.type.toLowerCase() === activeCategory.toLowerCase());
    }
    
    // Apply search filter
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(note => 
        note.content_text.toLowerCase().includes(query) || 
        note.type.toLowerCase().includes(query) || 
        note.date.toLowerCase().includes(query)
      );
    }
    
    totalCountEl.textContent = `Showing ${filtered.length} of ${allNotes.length} updates`;
    
    if (filtered.length === 0) {
      notesContainer.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <h3>No release notes found</h3>
          <p>Try refining your search keyword or switching categories.</p>
        </div>
      `;
      return;
    }
    
    notesContainer.innerHTML = '';
    filtered.forEach(note => {
      const colors = getStyleForType(note.type);
      const card = document.createElement('div');
      card.className = 'note-card';
      card.id = note.id;
      card.style.setProperty('--card-accent-color', colors.accent);
      card.style.setProperty('--card-bg-color', colors.bg);
      card.style.setProperty('--card-glow-color', colors.glow);
      
      card.innerHTML = `
        <div class="note-header">
          <div class="note-meta">
            <span class="note-date">${note.date}</span>
            <span class="category-badge">${note.type}</span>
          </div>
        </div>
        <div class="note-body">
          ${note.content_html}
        </div>
        <div class="note-actions">
          <button class="tweet-btn" data-id="${note.id}">
            <svg viewBox="0 0 24 24">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
            </svg>
            Tweet Update
          </button>
        </div>
      `;
      
      // Wire tweet button click
      card.querySelector('.tweet-btn').addEventListener('click', () => {
        openTweetModal(note);
      });
      
      notesContainer.appendChild(card);
    });
  }

  // Fetch data from Flask API
  async function fetchNotes(refresh = false) {
    // Show spinner and loading skeleton state
    refreshSpinner.style.display = 'inline-block';
    refreshBtn.disabled = true;
    refreshText.textContent = refresh ? 'Refreshing...' : 'Loading...';
    
    if (allNotes.length === 0) {
      notesContainer.innerHTML = Array(3).fill(0).map(() => '<div class="skeleton-card"></div>').join('');
    }
    
    try {
      const response = await fetch(`/api/releases?refresh=${refresh}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }
      
      allNotes = data.notes;
      categories = data.categories;
      lastUpdated = data.last_updated;
      
      lastUpdatedEl.textContent = `Updated: ${formatRelativeTime(lastUpdated)}`;
      
      renderCategoryFilters();
      filterAndRender();
      
      if (data.warning) {
        showToast(data.warning, 'error');
      } else if (refresh) {
        showToast(`Successfully updated feed! Found ${allNotes.length} release notes.`, 'success');
      }
    } catch (error) {
      console.error("Fetch failed:", error);
      showToast(`Failed to load release notes: ${error.message}`, 'error');
      
      if (allNotes.length === 0) {
        notesContainer.innerHTML = `
          <div class="empty-state" style="border-left: 4px solid var(--color-issue);">
            <svg viewBox="0 0 24 24" style="fill: var(--color-issue);">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <h3>Unable to fetch updates</h3>
            <p>${error.message}</p>
            <button class="btn btn-primary" id="retry-btn" style="margin-top: 1rem;">Retry Connection</button>
          </div>
        `;
        document.getElementById('retry-btn').addEventListener('click', () => fetchNotes(true));
      }
    } finally {
      refreshSpinner.style.display = 'none';
      refreshBtn.disabled = false;
      refreshText.textContent = 'Refresh Feed';
    }
  }

  // Tweet Modal handlers
  function openTweetModal(note) {
    tweetTextarea.value = note.tweet_text;
    updateCharCount();
    
    tweetModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    
    // Auto focus and select
    setTimeout(() => {
      tweetTextarea.focus();
    }, 100);
  }

  function closeTweetModal() {
    tweetModal.classList.remove('active');
    document.body.style.overflow = '';
  }

  function updateCharCount() {
    const len = tweetTextarea.value.length;
    charCount.textContent = `${len}/280`;
    
    charCount.className = 'character-counter';
    if (len > 250 && len <= 280) {
      charCount.classList.add('warning');
    } else if (len > 280) {
      charCount.classList.add('danger');
    }
    
    modalTweetBtn.disabled = len === 0;
  }

  // Modal actions
  modalTweetBtn.addEventListener('click', () => {
    const text = tweetTextarea.value;
    // Twitter Web Intent format
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    closeTweetModal();
    showToast('Redirecting to X...', 'success');
  });

  modalCopyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(tweetTextarea.value);
      showToast('Tweet content copied to clipboard!', 'success');
    } catch (err) {
      console.error('Copy failed:', err);
      // Fallback
      tweetTextarea.select();
      document.execCommand('copy');
      showToast('Tweet content copied to clipboard!', 'success');
    }
  });

  // Event Listeners
  refreshBtn.addEventListener('click', () => fetchNotes(true));
  
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    filterAndRender();
  });
  
  modalClose.addEventListener('click', closeTweetModal);
  modalCancel.addEventListener('click', closeTweetModal);
  
  tweetModal.addEventListener('click', (e) => {
    if (e.target === tweetModal) closeTweetModal();
  });
  
  tweetTextarea.addEventListener('input', updateCharCount);

  // Initial Load
  fetchNotes();
});
