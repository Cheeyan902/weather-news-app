// ===============================================
// WorldPulse Dashboard - Refactored JavaScript
// Enhanced Analytics, Weather Trends & Notifications
// ===============================================

// State Management
let currentCategory = 'technology';
let weatherCities = [];
let bookmarkedArticles = new Map();
let likedArticles = new Set();
let allArticles = [];
let notificationSettings = {
    enabled: false,
    interval: 30,
    categories: ['technology']
};
let readingAnalytics = {
    totalTime: 0,
    articlesRead: 0,
    categoryBreakdown: {},
    readingHistory: [],
    favoriteCategory: 'Technology'
};
let weatherHistory = [];
let notificationInterval = null;
let readingChartInstance = null;
let categoryChartInstance = null;

// Initialize Application
document.addEventListener('DOMContentLoaded', function() {
    console.log('🌍 WorldPulse Dashboard - Initializing...');
    loadSavedData();
    initializeDefaultCities();
    loadWeatherForAllCities();
    loadNews();
    requestNotificationPermission();
    setupNotificationListeners();
    
    // Auto-refresh every 5 minutes
    setInterval(() => {
        console.log('🔄 Auto-refreshing data...');
        loadWeatherForAllCities();
        loadNews();
    }, 300000);
    
    // Collect weather history every hour
    setInterval(() => {
        collectWeatherHistory();
    }, 3600000);
});

// ==================== LOCAL STORAGE ====================

function loadSavedData() {
    try {
        const savedBookmarks = localStorage.getItem('wp_bookmarks');
        if (savedBookmarks) {
            bookmarkedArticles = new Map(JSON.parse(savedBookmarks));
        }
        
        const savedLikes = localStorage.getItem('wp_likes');
        if (savedLikes) {
            likedArticles = new Set(JSON.parse(savedLikes));
        }
        
        const savedCities = localStorage.getItem('wp_cities');
        if (savedCities) {
            weatherCities = JSON.parse(savedCities);
        }
        
        const savedAnalytics = localStorage.getItem('wp_analytics');
        if (savedAnalytics) {
            readingAnalytics = JSON.parse(savedAnalytics);
        }
        
        const savedWeatherHistory = localStorage.getItem('wp_weather_history');
        if (savedWeatherHistory) {
            weatherHistory = JSON.parse(savedWeatherHistory);
        }
        
        const savedNotificationSettings = localStorage.getItem('wp_notification_settings');
        if (savedNotificationSettings) {
            notificationSettings = JSON.parse(savedNotificationSettings);
            updateNotificationUI();
        }
        
        updateBookmarkCounts();
    } catch (error) {
        console.error('Error loading saved data:', error);
    }
}

function saveData() {
    try {
        localStorage.setItem('wp_bookmarks', JSON.stringify([...bookmarkedArticles]));
        localStorage.setItem('wp_likes', JSON.stringify([...likedArticles]));
        localStorage.setItem('wp_cities', JSON.stringify(weatherCities));
        localStorage.setItem('wp_analytics', JSON.stringify(readingAnalytics));
        localStorage.setItem('wp_weather_history', JSON.stringify(weatherHistory));
        localStorage.setItem('wp_notification_settings', JSON.stringify(notificationSettings));
    } catch (error) {
        console.error('Error saving data:', error);
    }
}

// ==================== NOTIFICATIONS ====================

function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        // Don't auto-request, wait for user action
    }
}

function toggleNotifications() {
    if (!('Notification' in window)) {
        showToast('❌ Your browser doesn\'t support notifications', true);
        return;
    }
    
    if (Notification.permission === 'granted') {
        notificationSettings.enabled = !notificationSettings.enabled;
        updateNotificationUI();
        saveData();
        
        if (notificationSettings.enabled) {
            startNotificationChecks();
            showToast('🔔 Notifications enabled');
        } else {
            stopNotificationChecks();
            showToast('🔕 Notifications disabled');
        }
    } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
                notificationSettings.enabled = true;
                updateNotificationUI();
                saveData();
                startNotificationChecks();
                showToast('🔔 Notifications enabled');
                showBrowserNotification('WorldPulse Dashboard', 'You\'ll now receive breaking news alerts!');
            } else {
                showToast('❌ Notification permission denied', true);
            }
        });
    } else {
        showToast('❌ Notifications are blocked. Enable them in browser settings.', true);
    }
}

function updateNotificationUI() {
    const toggle = document.getElementById('notificationToggle');
    if (notificationSettings.enabled) {
        toggle.classList.add('active');
    } else {
        toggle.classList.remove('active');
    }
    
    // Update interval buttons
    document.querySelectorAll('.interval-btn').forEach(btn => {
        const interval = parseInt(btn.dataset.interval);
        if (interval === notificationSettings.interval) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    // Update category buttons
    document.querySelectorAll('.category-btn').forEach(btn => {
        const category = btn.dataset.category;
        if (notificationSettings.categories.includes(category)) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function setupNotificationListeners() {
    // Interval buttons
    document.querySelectorAll('.interval-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            notificationSettings.interval = parseInt(this.dataset.interval);
            updateNotificationUI();
            saveData();
            
            if (notificationSettings.enabled) {
                stopNotificationChecks();
                startNotificationChecks();
            }
            
            showToast(`⏱️ Interval set to ${this.textContent}`);
        });
    });
    
    // Category buttons
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const category = this.dataset.category;
            if (notificationSettings.categories.includes(category)) {
                notificationSettings.categories = notificationSettings.categories.filter(c => c !== category);
            } else {
                notificationSettings.categories.push(category);
            }
            
            if (notificationSettings.categories.length === 0) {
                notificationSettings.categories = ['technology'];
            }
            
            updateNotificationUI();
            saveData();
            showToast(`📰 Categories updated`);
        });
    });
}

function startNotificationChecks() {
    stopNotificationChecks();
    
    notificationInterval = setInterval(() => {
        checkBreakingNews();
    }, notificationSettings.interval * 60 * 1000);
    
    console.log(`🔔 Started notification checks every ${notificationSettings.interval} minutes`);
}

function stopNotificationChecks() {
    if (notificationInterval) {
        clearInterval(notificationInterval);
        notificationInterval = null;
    }
}

async function checkBreakingNews() {
    if (!notificationSettings.enabled) return;
    
    try {
        for (const category of notificationSettings.categories) {
            const response = await fetch(`/api/news?category=${category}&pageSize=5`);
            const data = await response.json();
            
            if (data.success && data.articles?.length > 0) {
                const breakingNews = data.articles.filter(a => a.trending);
                if (breakingNews.length > 0) {
                    showBrowserNotification('🔥 Breaking News!', breakingNews[0].title);
                    break;
                }
            }
        }
    } catch (error) {
        console.error('Error checking breaking news:', error);
    }
}

function showBrowserNotification(title, body) {
    if (Notification.permission === 'granted' && notificationSettings.enabled) {
        new Notification(title, {
            body,
            icon: '🌍',
            badge: '📰'
        });
    }
}

function testNotification() {
    if (Notification.permission === 'granted') {
        showBrowserNotification('Test Notification', 'This is how breaking news will appear!');
        showToast('🧪 Test notification sent!');
    } else {
        showToast('❌ Please enable notifications first', true);
    }
}

function toggleNotificationSettings() {
    const modal = document.getElementById('notificationModal');
    modal.classList.toggle('active');
}

// ==================== WEATHER FUNCTIONS ====================

function initializeDefaultCities() {
    if (weatherCities.length === 0) {
        weatherCities = ['Kuala Lumpur', 'London', 'Tokyo'];
        saveData();
    }
    document.getElementById('citiesCount').textContent = weatherCities.length;
}

async function loadWeatherForAllCities() {
    const weatherGrid = document.getElementById('weatherGrid');
    const weatherLoading = document.getElementById('weatherLoading');
    
    weatherLoading.style.display = 'block';
    weatherGrid.innerHTML = '';
    
    try {
        const promises = weatherCities.map(city => fetchWeatherData(city));
        const results = await Promise.allSettled(promises);
        
        weatherLoading.style.display = 'none';
        
        results.forEach((result, index) => {
            if (result.status === 'fulfilled' && result.value.success) {
                const card = createWeatherCard(result.value);
                weatherGrid.innerHTML += card;
            }
        });
    } catch (error) {
        console.error('Error loading weather:', error);
        weatherLoading.style.display = 'none';
    }
}

async function fetchWeatherData(city) {
    const response = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
    const data = await response.json();
    return data;
}

function createWeatherCard(data) {
    return `
        <div class="weather-card">
            <div class="weather-main">
                <div class="weather-icon">${data.emoji}</div>
                <div class="weather-temp">${data.temperature}°C</div>
            </div>
            <div>
                <h3 style="font-size: 1.3em; margin-bottom: 5px;">${data.city}, ${data.country}</h3>
                <p style="opacity: 0.9; margin-bottom: 15px;">${data.description}</p>
                <div class="weather-stats">
                    <div class="weather-stat">
                        <div style="font-size: 1.1em; font-weight: 700;">${data.feels_like}°</div>
                        <div style="font-size: 0.75em; opacity: 0.75;">Feels Like</div>
                    </div>
                    <div class="weather-stat">
                        <div style="font-size: 1.1em; font-weight: 700;">${data.humidity}%</div>
                        <div style="font-size: 0.75em; opacity: 0.75;">Humidity</div>
                    </div>
                    <div class="weather-stat">
                        <div style="font-size: 1.1em; font-weight: 700;">${data.wind_speed}</div>
                        <div style="font-size: 0.75em; opacity: 0.75;">Wind</div>
                    </div>
                </div>
                <button onclick="removeWeatherCity('${data.city}')" style="width: 100%; margin-top: 15px; padding: 10px; background: rgba(255, 255, 255, 0.2); border: none; border-radius: 8px; color: white; font-weight: 600; cursor: pointer;">
                    🗑️ Remove City
                </button>
            </div>
        </div>
    `;
}

async function addWeatherCity() {
    const input = document.getElementById('cityInput');
    const city = input.value.trim();
    
    if (!city) {
        showToast('❌ Please enter a city name', true);
        return;
    }
    
    if (weatherCities.some(c => c.toLowerCase() === city.toLowerCase())) {
        showToast('❌ City already added', true);
        return;
    }
    
    try {
        const data = await fetchWeatherData(city);
        
        if (data.success) {
            weatherCities.push(data.city);
            saveData();
            document.getElementById('citiesCount').textContent = weatherCities.length;
            input.value = '';
            await loadWeatherForAllCities();
            showToast(`✅ ${data.city} added successfully`);
        } else {
            showToast(`❌ ${data.error}`, true);
        }
    } catch (error) {
        showToast('❌ City not found. Please check the name and try again.', true);
    }
}

function removeWeatherCity(city) {
    weatherCities = weatherCities.filter(c => c !== city);
    saveData();
    document.getElementById('citiesCount').textContent = weatherCities.length;
    loadWeatherForAllCities();
    showToast(`🗑️ ${city} removed`);
}

async function collectWeatherHistory() {
    console.log('📊 Collecting weather history...');
    
    for (const city of weatherCities) {
        try {
            const data = await fetchWeatherData(city);
            if (data.success) {
                const timestamp = new Date().toISOString();
                
                let cityHistory = weatherHistory.find(h => h.city === data.city);
                if (!cityHistory) {
                    cityHistory = { city: data.city, history: [] };
                    weatherHistory.push(cityHistory);
                }
                
                cityHistory.history.push({
                    timestamp,
                    temp: data.temperature,
                    humidity: data.humidity,
                    pressure: data.pressure,
                    wind_speed: data.wind_speed
                });
                
                // Keep only last 24 entries
                if (cityHistory.history.length > 24) {
                    cityHistory.history = cityHistory.history.slice(-24);
                }
            }
        } catch (error) {
            console.error(`Error collecting history for ${city}:`, error);
        }
    }
    
    saveData();
}

// ==================== NEWS FUNCTIONS ====================

async function loadNews() {
    const newsContainer = document.getElementById('newsContainer');
    const newsLoading = document.getElementById('newsLoading');
    
    newsLoading.style.display = 'block';
    newsContainer.innerHTML = '';
    
    try {
        const response = await fetch(`/api/news?category=${currentCategory}&pageSize=12`);
        const data = await response.json();
        
        newsLoading.style.display = 'none';
        
        if (data.success && data.articles && data.articles.length > 0) {
            allArticles = data.articles;
            displayNewsArticles(data.articles);
            document.getElementById('newsCount').textContent = data.total;
            updateCategoryAnalytics(currentCategory, data.articles.length);
        }
    } catch (error) {
        console.error('Error loading news:', error);
        newsLoading.style.display = 'none';
    }
}

function displayNewsArticles(articles) {
    const newsContainer = document.getElementById('newsContainer');
    newsContainer.innerHTML = '';
    
    articles.forEach((article) => {
        const card = createNewsCard(article);
        newsContainer.innerHTML += card;
    });
}

function createNewsCard(article) {
    const isLiked = likedArticles.has(article.id);
    const isBookmarked = bookmarkedArticles.has(article.id);
    
    const imageHtml = article.image && article.image.trim() !== ''
        ? `<img src="${article.image}" alt="${escapeHtml(article.title)}" class="news-image" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
           <div class="news-image-placeholder" style="display:none;">📰</div>`
        : `<div class="news-image-placeholder">📰</div>`;
    
    return `
        <div class="news-card">
            ${imageHtml}
            <div class="news-content">
                <div style="font-size: 0.85em; color: var(--primary); margin-bottom: 12px; font-weight: 700;">
                    <span>${escapeHtml(article.source)}</span>
                    <span> • </span>
                    <span>${article.time_ago || escapeHtml(article.published)}</span>
                </div>
                <h3 style="font-size: 1.1em; margin-bottom: 10px; font-weight: 600;">${escapeHtml(article.title)}</h3>
                <p style="font-size: 0.95em; color: #666; margin-bottom: 15px;">${escapeHtml(article.description?.substring(0, 100))}...</p>
                <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 15px; border-top: 1px solid #eee;">
                    <a href="${article.url}" target="_blank" rel="noopener noreferrer" onclick="trackArticleRead(${article.id})" style="color: var(--primary); text-decoration: none; font-weight: 600;">
                        Read More →
                    </a>
                    <div class="news-actions">
                        <button class="action-btn ${isLiked ? 'liked' : ''}" onclick="toggleLike(${article.id}, event)">
                            ${isLiked ? '❤️' : '🤍'}
                        </button>
                        <button class="action-btn ${isBookmarked ? 'bookmarked' : ''}" onclick="toggleBookmark(${article.id}, event)">
                            ${isBookmarked ? '📌' : '🔖'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function setCategory(category) {
    currentCategory = category;
    
    const chips = document.querySelectorAll('.category-chip');
    chips.forEach(chip => {
        chip.classList.remove('active');
        if (chip.getAttribute('data-category') === category) {
            chip.classList.add('active');
        }
    });
    
    loadNews();
}

// ==================== BOOKMARKS & LIKES ====================

function toggleLike(articleId, event) {
    event.preventDefault();
    event.stopPropagation();
    
    const article = allArticles.find(a => a.id === articleId);
    if (!article) return;
    
    if (likedArticles.has(articleId)) {
        likedArticles.delete(articleId);
        showToast('💔 Removed from liked');
    } else {
        likedArticles.add(articleId);
        showToast('❤️ Added to liked articles');
    }
    
    saveData();
    updateBookmarkCounts();
    displayNewsArticles(allArticles);
    updateBookmarksPanel();
}

function toggleBookmark(articleId, event) {
    event.preventDefault();
    event.stopPropagation();
    
    const article = allArticles.find(a => a.id === articleId);
    if (!article) return;
    
    if (bookmarkedArticles.has(articleId)) {
        bookmarkedArticles.delete(articleId);
        showToast('🗑️ Removed from bookmarks');
    } else {
        bookmarkedArticles.set(articleId, {
            ...article,
            bookmarkedAt: new Date().toLocaleString()
        });
        showToast('📚 Added to bookmarks');
    }
    
    saveData();
    updateBookmarkCounts();
    displayNewsArticles(allArticles);
    updateBookmarksPanel();
}

function updateBookmarkCounts() {
    const bookmarkCount = bookmarkedArticles.size;
    const likedCount = likedArticles.size;
    
    document.getElementById('bookmarksTotal').textContent = bookmarkCount;
    document.getElementById('likedTotal').textContent = likedCount;
    
    const badge = document.getElementById('bookmarkCount');
    if (bookmarkCount > 0) {
        badge.textContent = bookmarkCount;
        badge.style.display = 'flex';
    } else {
        badge.style.display = 'none';
    }
}

function toggleBookmarksPanel() {
    const panel = document.getElementById('bookmarksPanel');
    panel.classList.toggle('active');
    if (panel.classList.contains('active')) {
        updateBookmarksPanel();
    }
}

function updateBookmarksPanel() {
    const container = document.getElementById('bookmarksContent');
    
    let html = '<h3 style="margin-bottom: 15px; font-size: 1.3em;">📚 Bookmarked Articles</h3>';
    
    if (bookmarkedArticles.size === 0) {
        html += `
            <div style="text-align: center; padding: 40px; color: var(--text-light);">
                <div style="font-size: 4em; margin-bottom: 15px; opacity: 0.5;">📚</div>
                <p>No bookmarks yet</p>
                <p style="font-size: 0.9em; margin-top: 10px;">Click the bookmark icon to save articles</p>
            </div>
        `;
    } else {
        bookmarkedArticles.forEach((article, id) => {
            html += `
                <div style="background: rgba(102, 126, 234, 0.05); border-radius: 10px; padding: 15px; margin-bottom: 15px; border-left: 4px solid var(--primary);">
                    <h4 style="font-size: 1em; margin-bottom: 8px;">${escapeHtml(article.title)}</h4>
                    <p style="font-size: 0.85em; color: var(--text-light); margin-bottom: 10px;">${escapeHtml(article.source)}</p>
                    <div style="display: flex; gap: 10px;">
                        <a href="${article.url}" target="_blank" style="color: var(--primary); font-size: 0.9em; font-weight: 600; text-decoration: none;">Read →</a>
                        <button onclick="removeBookmark(${id})" style="color: var(--danger); font-size: 0.9em; font-weight: 600; background: none; border: none; cursor: pointer;">Remove</button>
                    </div>
                </div>
            `;
        });
    }
    
    html += '<h3 style="margin: 25px 0 15px 0; font-size: 1.3em;">❤️ Liked Articles</h3>';
    
    if (likedArticles.size === 0) {
        html += `
            <div style="text-align: center; padding: 40px; color: var(--text-light);">
                <div style="font-size: 4em; margin-bottom: 15px; opacity: 0.5;">❤️</div>
                <p>No liked articles yet</p>
            </div>
        `;
    } else {
        likedArticles.forEach(id => {
            const article = allArticles.find(a => a.id === id);
            if (article) {
                html += `
                    <div style="background: rgba(245, 101, 101, 0.05); border-radius: 10px; padding: 15px; margin-bottom: 15px; border-left: 4px solid var(--danger);">
                        <h4 style="font-size: 1em; margin-bottom: 8px;">${escapeHtml(article.title)}</h4>
                        <p style="font-size: 0.85em; color: var(--text-light); margin-bottom: 10px;">${escapeHtml(article.source)}</p>
                        <a href="${article.url}" target="_blank" style="color: var(--danger); font-size: 0.9em; font-weight: 600; text-decoration: none;">Read →</a>
                    </div>
                `;
            }
        });
    }
    
    container.innerHTML = html;
}

function removeBookmark(articleId) {
    bookmarkedArticles.delete(articleId);
    saveData();
    updateBookmarkCounts();
    updateBookmarksPanel();
    displayNewsArticles(allArticles);
    showToast('🗑️ Bookmark removed');
}

// ==================== ANALYTICS ====================

function trackArticleRead(articleId) {
    readingAnalytics.articlesRead++;
    readingAnalytics.totalTime += 5;
    
    const today = new Date().toISOString().split('T')[0];
    const existingEntry = readingAnalytics.readingHistory.find(h => h.date === today);
    
    if (existingEntry) {
        existingEntry.articles++;
        existingEntry.time += 5;
    } else {
        readingAnalytics.readingHistory.push({
            date: today,
            articles: 1,
            time: 5
        });
    }
    
    // Keep only last 30 days
    if (readingAnalytics.readingHistory.length > 30) {
        readingAnalytics.readingHistory = readingAnalytics.readingHistory.slice(-30);
    }
    
    saveData();
}

function updateCategoryAnalytics(category, count) {
    readingAnalytics.categoryBreakdown[category] = (readingAnalytics.categoryBreakdown[category] || 0) + count;
    
    // Find favorite category
    let maxCount = 0;
    let favorite = 'Technology';
    Object.entries(readingAnalytics.categoryBreakdown).forEach(([cat, cnt]) => {
        if (cnt > maxCount) {
            maxCount = cnt;
            favorite = cat.charAt(0).toUpperCase() + cat.slice(1);
        }
    });
    readingAnalytics.favoriteCategory = favorite;
    
    saveData();
}

function showAnalytics() {
    const modal = document.getElementById('analyticsModal');
    modal.classList.add('active');
    
    document.getElementById('readingTime').textContent = readingAnalytics.totalTime;
    document.getElementById('articlesRead').textContent = readingAnalytics.articlesRead;
    document.getElementById('favoriteCategory').textContent = readingAnalytics.favoriteCategory;
    document.getElementById('readingStreak').textContent = calculateStreak();
    
    drawReadingChart();
    drawCategoryChart();
}

function closeAnalytics() {
    document.getElementById('analyticsModal').classList.remove('active');
}

function calculateStreak() {
    if (readingAnalytics.readingHistory.length === 0) return 0;
    
    let streak = 0;
    const today = new Date();
    
    for (let i = 0; i < 30; i++) {
        const checkDate = new Date(today);
        checkDate.setDate(checkDate.getDate() - i);
        const dateStr = checkDate.toISOString().split('T')[0];
        
        const hasReading = readingAnalytics.readingHistory.some(h => h.date === dateStr);
        if (hasReading) {
            streak++;
        } else if (i > 0) {
            break;
        }
    }
    
    return streak;
}

function drawReadingChart() {
    const ctx = document.getElementById('readingChart');
    if (!ctx) return;
    
    if (readingChartInstance) {
        readingChartInstance.destroy();
    }
    
    const last7Days = [];
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        
        const dayData = readingAnalytics.readingHistory.find(h => h.date === dateStr);
        
        last7Days.push({
            date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            articles: dayData ? dayData.articles : 0,
            time: dayData ? dayData.time : 0
        });
    }
    
    readingChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: last7Days.map(d => d.date),
            datasets: [{
                label: 'Articles Read',
                data: last7Days.map(d => d.articles),
                borderColor: '#667eea',
                backgroundColor: 'rgba(102, 126, 234, 0.1)',
                tension: 0.4,
                fill: true
            }, {
                label: 'Minutes',
                data: last7Days.map(d => d.time),
                borderColor: '#764ba2',
                backgroundColor: 'rgba(118, 75, 162, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                title: {
                    display: true,
                    text: '7-Day Reading History'
                }
            }
        }
    });
}

function drawCategoryChart() {
    const ctx = document.getElementById('categoryChart');
    if (!ctx) return;
    
    if (categoryChartInstance) {
        categoryChartInstance.destroy();
    }
    
    const categories = Object.entries(readingAnalytics.categoryBreakdown).map(([name, count]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        count
    }));
    
    if (categories.length === 0) {
        categories.push({ name: 'Technology', count: 0 });
    }
    
    categoryChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: categories.map(c => c.name),
            datasets: [{
                label: 'Articles',
                data: categories.map(c => c.count),
                backgroundColor: [
                    'rgba(102, 126, 234, 0.8)',
                    'rgba(118, 75, 162, 0.8)',
                    'rgba(72, 187, 120, 0.8)',
                    'rgba(245, 101, 101, 0.8)',
                    'rgba(237, 137, 54, 0.8)',
                    'rgba(66, 153, 225, 0.8)'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Category Breakdown'
                }
            }
        }
    });
}

// ==================== WEATHER TRENDS ====================

function showWeatherTrends() {
    const modal = document.getElementById('weatherModal');
    modal.classList.add('active');
    drawWeatherTrends();
}

function closeWeatherTrends() {
    document.getElementById('weatherModal').classList.remove('active');
}

function drawWeatherTrends() {
    const container = document.getElementById('weatherTrendsContent');
    
    if (weatherHistory.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px; color: var(--text-light);">
                <div style="font-size: 4em; margin-bottom: 20px; opacity: 0.5;">🌤️</div>
                <h3 style="margin-bottom: 10px;">No Weather History Yet</h3>
                <p>Weather data is collected hourly. Check back later to see trends.</p>
            </div>
        `;
        return;
    }
    
    let html = '';
    
    weatherHistory.forEach((cityData, index) => {
        if (cityData.history.length === 0) return;
        
        html += `
            <div class="chart-container">
                <h3 style="margin-bottom: 15px;">🌍 ${cityData.city} - Temperature & Humidity Trends</h3>
                <canvas id="weatherChart${index}"></canvas>
            </div>
        `;
    });
    
    container.innerHTML = html;
    
    // Draw charts after HTML is rendered
    setTimeout(() => {
        weatherHistory.forEach((cityData, index) => {
            if (cityData.history.length === 0) return;
            
            const ctx = document.getElementById(`weatherChart${index}`);
            if (!ctx) return;
            
            new Chart(ctx, {
                type: 'line',
                data: {
                    labels: cityData.history.map(h => {
                        const date = new Date(h.timestamp);
                        return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                    }),
                    datasets: [{
                        label: 'Temperature (°C)',
                        data: cityData.history.map(h => h.temp),
                        borderColor: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        yAxisID: 'y',
                        tension: 0.4,
                        fill: true
                    }, {
                        label: 'Humidity (%)',
                        data: cityData.history.map(h => h.humidity),
                        borderColor: '#3b82f6',
                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                        yAxisID: 'y1',
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    interaction: {
                        mode: 'index',
                        intersect: false,
                    },
                    plugins: {
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    let label = context.dataset.label || '';
                                    if (label) {
                                        label += ': ';
                                    }
                                    if (context.parsed.y !== null) {
                                        label += context.parsed.y + (context.datasetIndex === 0 ? '°C' : '%');
                                    }
                                    return label;
                                }
                            }
                        }
                    },
                    scales: {
                        y: {
                            type: 'linear',
                            display: true,
                            position: 'left',
                            title: {
                                display: true,
                                text: 'Temperature (°C)'
                            }
                        },
                        y1: {
                            type: 'linear',
                            display: true,
                            position: 'right',
                            title: {
                                display: true,
                                text: 'Humidity (%)'
                            },
                            grid: {
                                drawOnChartArea: false,
                            }
                        }
                    }
                }
            });
        });
    }, 100);
}

// ==================== UTILITY FUNCTIONS ====================

function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    if (isError) {
        toast.classList.add('error');
    } else {
        toast.classList.remove('error');
    }
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const icon = document.getElementById('themeIcon');
    const isDark = document.body.classList.contains('dark-mode');
    icon.textContent = isDark ? '☀️' : '🌙';
    showToast(isDark ? '🌙 Dark mode enabled' : '☀️ Light mode enabled');
    localStorage.setItem('wp_theme', isDark ? 'dark' : 'light');
}

// Load saved theme
const savedTheme = localStorage.getItem('wp_theme');
if (savedTheme === 'dark') {
    document.body.classList.add('dark-mode');
    document.getElementById('themeIcon').textContent = '☀️';
}

console.log('✅ WorldPulse Dashboard - Enhanced Script loaded successfully');