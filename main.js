let rawData = [];
let filteredData = [...rawData];
let currentPage = 1;
const itemsPerPage = 12;

document.addEventListener("DOMContentLoaded", () => {
    // 💡 同時載入 data1.json 與 data2.json
    Promise.all([
        fetch('data1.json').then(res => {
            if (!res.ok) throw new Error('無法載入 data1.json');
            return res.json();
        }),
        fetch('data2.json').then(res => {
            if (!res.ok) throw new Error('無法載入 data2.json');
            return res.json();
        })
    ])
    .then(([data1, data2]) => {
        // 將兩份資料合併為一個完整的 rawData
        rawData = [...data1, ...data2];
        filteredData = [...rawData];

        initCountryFilter();
        updateProvinceOptions('all');
        // initCarousel(); // 如果需要頂部輪播，可在此初始化

        document.getElementById('countryFilter').onchange = (e) => { 
            updateProvinceOptions(e.target.value); 
        };
        
        document.getElementById('provinceFilter').onchange = (e) => {
            const selectedCountry = document.getElementById('countryFilter').value;
            updateCityOptions(selectedCountry, e.target.value);
        };

        document.getElementById('cityFilter').onchange = () => {};
        
        // 點擊 Go 按鈕時才真正執行篩選與渲染
        document.getElementById('goBtn').onclick = () => {
            handleFilter(); 
        };

        document.getElementById('resetBtn').onclick = () => {
            document.getElementById('countryFilter').value = 'all';
            updateProvinceOptions('all');
            document.getElementById('searchInput').value = '';
            filteredData = [...rawData];
            currentPage = 1;
            renderGallery(); 
        };

        setupLightbox();
    })
    .catch(error => {
        console.error('載入資料發生錯誤:', error);
        const gallery = document.getElementById('gallery');
        if (gallery) {
            gallery.innerHTML = '<p class="col-span-full text-center text-red-500">無法成功載入資料檔案，請確認 data1.json 與 data2.json 格式與路徑是否正確。</p>';
        }
    });
});

// 💡 輔助函式：自動解析 Google Drive 網址中的檔案 ID
function getGoogleDriveId(url) {
    if (!url) return null;
    const regId = /\/file\/d\/([a-zA-Z0-9_-]+)/;
    const regIdQuery = /[?&]id=([a-zA-Z0-9_-]+)/;
    
    const match1 = url.match(regId);
    if (match1 && match1[1]) return match1[1];
    
    const match2 = url.match(regIdQuery);
    if (match2 && match2[1]) return match2[1];
    
    return null;
}

function getThumbnail(url) {
    if (!url) return 'https://via.placeholder.com/400x260?text=No+Preview';
    const driveId = getGoogleDriveId(url);
    if (driveId) {
        // 改用這個格式，通常對公開分享的圖片穩定度更高
        return `https://lh3.googleusercontent.com/d/${driveId}=w1200`;
    }
    return url;
}

// function getThumbnail(url) {
//    if (!url) return 'https://via.placeholder.com/400x260?text=No+Preview';
//    const driveId = getGoogleDriveId(url);
//    if (driveId) {
//        return `https://drive.google.com/thumbnail?sz=w1200&id=${driveId}`;
//    }
//    const match = url.match(/\/d\/([^\/]+)/) || url.match(/id=([^&]+)/);
//    if (match && match[1]) {
//        return `https://lh3.googleusercontent.com/d/${match[1]}=w600`;
//    }
//    return url;
//}

// 隨機取 30 張照片進行頂部輪播
function initCarousel() {
    const track = document.getElementById('carousel-track');
    if (!track) return;

    const shuffled = [...rawData].sort(() => 0.5 - Math.random());
    const carouselItems = shuffled.slice(0, 30);
    const duplicatedItems = [...carouselItems, ...carouselItems];

    track.innerHTML = duplicatedItems.map(item => {
        const thumb = getThumbnail(item.url);
        return `
            <div class="w-48 h-32 mx-2 flex-shrink-0 overflow-hidden rounded shadow-sm border border-stone-800 bg-stone-900 relative group cursor-pointer" onclick="openLightbox(${item.id})">
              <img src="${thumb}" alt="${item.country || ''}" class="w-full h-full object-cover opacity-75 hover:opacity-100 transition-opacity duration-300">
              ${item.type === 'video' ? `
                <div class="absolute inset-0 flex items-center justify-center bg-black/30 text-white pointer-events-none">
                  <i class="fa-solid fa-play text-xs opacity-85"></i>
                </div>
              ` : ''}
            </div>
        `;
    }).join('');
}

function initCountryFilter() {
    const countrySelect = document.getElementById('countryFilter');
    if (!countrySelect) return;
    const countries = [...new Set(rawData.map(d => d.country))].filter(Boolean).sort();
    countries.forEach(c => countrySelect.add(new Option(c, c)));
}

function updateProvinceOptions(selectedCountry) {
    const provinceSelect = document.getElementById('provinceFilter');
    if (!provinceSelect) return;
    provinceSelect.innerHTML = '<option value="all">所有省/州</option>';
    const availableProvinces = rawData
        .filter(item => selectedCountry === 'all' || item.country === selectedCountry)
        .map(item => item.province)
        .filter(Boolean);
    [...new Set(availableProvinces)].sort().forEach(p => provinceSelect.add(new Option(p, p)));
    updateCityOptions(selectedCountry, provinceSelect.value);
}

function updateCityOptions(selectedCountry, selectedProvince) {
    const citySelect = document.getElementById('cityFilter');
    if (!citySelect) return;
    citySelect.innerHTML = '<option value="all">所有城市</option>';
    const availableCities = rawData
        .filter(item => {
            const matchCountry = (selectedCountry === 'all' || item.country === selectedCountry);
            const matchProvince = (selectedProvince === 'all' || item.province === selectedProvince);
            return matchCountry && matchProvince;
        })
        .map(item => item.city)
        .filter(Boolean);
    [...new Set(availableCities)].sort().forEach(c => citySelect.add(new Option(c, c)));
}

// 渲染照片網格
function renderGallery() {
    const gallery = document.getElementById('gallery');
    const stats = document.getElementById('stats');
    const emptyState = document.getElementById('emptyState');
    
    if (!gallery) return;

    gallery.innerHTML = '';
    if (stats) stats.textContent = `找到 ${filteredData.length} 筆資料 (第 ${currentPage} 頁)`;

    if (filteredData.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        const pagination = document.getElementById('pagination');
        if (pagination) pagination.innerHTML = '';
        return;
    }
    if (emptyState) emptyState.classList.add('hidden');

    const start = (currentPage - 1) * itemsPerPage;
    const pageItems = filteredData.slice(start, start + itemsPerPage);
    const fragment = document.createDocumentFragment();

    pageItems.forEach(item => {
        const card = document.createElement('div');
        card.className = 'glass-card rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col bg-white border border-stone-200 group';
        
        const countryBadgeHTML = item.country ? `
            <div class="absolute top-3 right-3 bg-white/90 backdrop-blur px-2 py-1 rounded text-[10px] font-bold text-blue-600 shadow-sm z-10">${item.country}</div>
        ` : '';

        // 如果是影片類型，在卡片上顯示播放按鈕圖示，讓使用者一眼識別
        const videoOverlayHTML = item.type === 'video' ? `
            <div class="absolute inset-0 flex items-center justify-center bg-stone-900 bg-opacity-30 z-10 text-white transition-opacity duration-300">
              <div class="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                <i class="fa-solid fa-play text-lg translate-x-0.5"></i>
              </div>
            </div>
        ` : '';

        const provinceCityText = [item.province, item.city].filter(Boolean).join(' ');
        const locationRowHTML = provinceCityText ? `
            <div class="text-sm font-bold text-black mb-1">${provinceCityText}</div>
        ` : '';

        const memoRowHTML = item.memo1 ? `
            <p class="text-xs font-semibold text-stone-600">🎯 ${item.memo1}</p>
        ` : '';

        const hasInfo = provinceCityText || item.memo1;

        card.innerHTML = `
            <div onclick="openLightbox(${item.id})" class="img-container relative aspect-[4/3] overflow-hidden bg-stone-100 cursor-pointer">
                <img src="${getThumbnail(item.url)}" 
                     loading="lazy" 
                     alt="${item.country || ''}" 
                     class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                     onerror="this.src='https://via.placeholder.com/400x260?text=Image+Not+Found'">
                <div class="absolute top-3 left-3 bg-white/90 backdrop-blur px-2 py-1 rounded text-[10px] font-bold text-blue-600 shadow-sm z-10">${item.year || ''} (#${item.id || ''})</div>
                ${countryBadgeHTML}
                ${videoOverlayHTML}
            </div>
            
            <div class="p-5 flex flex-col justify-between flex-grow bg-white border-t border-stone-50">
                ${hasInfo ? `
                    <h3 class="mb-2">
                        ${locationRowHTML}${memoRowHTML}
                    </h3>
                ` : ''}
            </div>
        `;
        fragment.appendChild(card);
    });

    gallery.appendChild(fragment);
    renderPagination();
}

function renderPagination() {
    const container = document.getElementById('pagination');
    if (!container) return;
    const totalPages = Math.ceil(filteredData.length / itemsPerPage);
    container.innerHTML = '';
    if (totalPages <= 1) return;

    const createBtn = (label, page, active = false, disabled = false) => {
        const btn = document.createElement('button');
        btn.innerHTML = label;
        btn.disabled = disabled;
        btn.className = `min-w-[40px] h-10 px-3 rounded-lg font-medium ${active ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-100'} ${disabled ? 'opacity-30' : 'hover:bg-blue-50'}`;
        btn.onclick = () => { currentPage = page; renderGallery(); window.scrollTo({ top: 350, behavior: 'smooth' }); };
        return btn;
    };

    const maxVisible = 8;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endPage = startPage + maxVisible - 1;

    if (endPage > totalPages) {
        endPage = totalPages;
        startPage = Math.max(1, endPage - maxVisible + 1);
    }

    container.appendChild(createBtn('«', 1, false, currentPage === 1));
    container.appendChild(createBtn('‹', Math.max(1, currentPage - 1), false, currentPage === 1));
    
    for (let i = startPage; i <= endPage; i++) {
        container.appendChild(createBtn(i, i, i === currentPage));
    }
    
    container.appendChild(createBtn('›', Math.min(totalPages, currentPage + 1), false, currentPage === totalPages));
    container.appendChild(createBtn('»', totalPages, false, currentPage === totalPages));
}

// 將布林查詢字串轉成比對函式：支援 ( )、AND、OR、NOT、not(...)
function buildSearchMatcher(rawQuery) {
    const query = String(rawQuery || '').trim().toLowerCase();
    if (!query) return () => true;

    // 1. 全形括弧轉半形，並用空白拆出括弧
    const normalized = query
        .replace(/（/g, '(')
        .replace(/）/g, ')')
        .replace(/\(/g, ' ( ')
        .replace(/\)/g, ' ) ')
        .trim();

    const parts = normalized.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return () => true;

    const rawTokens = parts.map(part => {
        const upper = part.toUpperCase();
        if (part === '(') return { type: 'LPAREN' };
        if (part === ')') return { type: 'RPAREN' };
        if (upper === 'AND') return { type: 'AND' };
        if (upper === 'OR') return { type: 'OR' };
        if (upper === 'NOT') return { type: 'NOT' };
        return { type: 'TERM', value: part };
    });

    // 2. 隱式 AND（例如：日本 櫻花、亞洲 not(中國)）
    const tokens = [];
    const canEndExpr = (t) => t && (t.type === 'TERM' || t.type === 'RPAREN');
    const canStartExpr = (t) => t && (t.type === 'TERM' || t.type === 'LPAREN' || t.type === 'NOT');

    for (const curr of rawTokens) {
        const prev = tokens[tokens.length - 1];
        if (canEndExpr(prev) && canStartExpr(curr)) {
            tokens.push({ type: 'AND' });
        }
        tokens.push(curr);
    }

    // 3. 遞迴下降解析：OR < AND < NOT < Primary
    let pos = 0;
    let hasError = false;

    function parseOr() {
        let left = parseAnd();
        while (pos < tokens.length && tokens[pos].type === 'OR') {
            pos++;
            const right = parseAnd();
            const prevLeft = left;
            left = (text) => prevLeft(text) || right(text);
        }
        return left;
    }

    function parseAnd() {
        let left = parseNot();
        while (pos < tokens.length && tokens[pos].type === 'AND') {
            pos++;
            const right = parseNot();
            const prevLeft = left;
            left = (text) => prevLeft(text) && right(text);
        }
        return left;
    }

    function parseNot() {
        if (pos < tokens.length && tokens[pos].type === 'NOT') {
            pos++;
            const operand = parseNot();
            return (text) => !operand(text);
        }
        return parsePrimary();
    }

    function parsePrimary() {
        const tok = tokens[pos];
        if (!tok) {
            hasError = true;
            return () => false;
        }
        if (tok.type === 'LPAREN') {
            pos++;
            const expr = parseOr();
            if (pos < tokens.length && tokens[pos].type === 'RPAREN') {
                pos++;
            } else {
                hasError = true;
            }
            return expr;
        }
        if (tok.type === 'TERM') {
            pos++;
            const term = tok.value;
            return (text) => text.includes(term);
        }
        hasError = true;
        pos++;
        return () => false;
    }

    const matcher = parseOr();
    if (hasError || pos !== tokens.length) {
        return (text) => text.includes(query);
    }
    return matcher;
}

function handleFilter() {
    const c = document.getElementById('countryFilter').value;
    const p = document.getElementById('provinceFilter').value;
    const city = document.getElementById('cityFilter').value;
    const keyword = document.getElementById('searchInput').value.trim();
    const matchesKeyword = buildSearchMatcher(keyword);

    filteredData = rawData.filter(item => {
        const matchCountry = (c === 'all' || item.country === c);
        const matchProvince = (p === 'all' || item.province === p);
        const matchCity = (city === 'all' || item.city === city);

        if (!matchCountry || !matchProvince || !matchCity) return false;
        if (!keyword) return true;

        const text = [
            String(item.year || ''),
            String(item.region || ''),
            String(item.type || ''),
            String(item.country || ''),
            String(item.province || ''),
            String(item.city || ''),
            String(item.memo1 || ''),
            String(item.memo2 || '')
        ].join(' ').toLowerCase();

        return matchesKeyword(text);
    });

    currentPage = 1;
    renderGallery();
}

// 燈箱互動邏輯
function setupLightbox() {
    const lightbox = document.getElementById('lightbox');
    const closeBtn = document.getElementById('lightbox-close');

    if (!lightbox) return;

    if (closeBtn) {
        closeBtn.addEventListener('click', closeLightbox);
    }
    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox || e.target.id === 'lightbox-content-box') {
            closeLightbox();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !lightbox.classList.contains('hidden')) {
            closeLightbox();
        }
    });
}

window.openLightbox = function(id) {
    const item = rawData.find(d => d.id === id);
    if (!item) return;

    const lightbox = document.getElementById('lightbox');
    const contentBox = document.getElementById('lightbox-content-box');
    const titleText = document.getElementById('lightbox-title');
    const categoryText = document.getElementById('lightbox-category');

    if (titleText) titleText.innerText = item.memo1 || item.city || item.country || '';
    if (categoryText) categoryText.innerText = [item.country, item.province, item.city].filter(Boolean).join(' / ');

    if (lightbox) {
        lightbox.classList.remove('hidden');
        document.body.classList.add('overflow-hidden-lightbox');
        setTimeout(() => {
            lightbox.classList.remove('opacity-0');
        }, 10);
    }

    if (contentBox) {
        const driveId = getGoogleDriveId(item.url);
        
        // 判斷若為影片類型且有 Google Drive ID，則使用線上播放器嵌入燈箱；否則以圖片顯示
if (item.type === 'video' && driveId) {
            // 判斷是否為行動裝置
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

            if (isMobile) {
                // 📱 手機版：開啟新分頁前往 Google 雲端直接觀看
                const fullDriveUrl = `https://drive.google.com/file/d/${driveId}/view`;
                contentBox.innerHTML = `
                  <div class="flex flex-col items-center justify-center p-8 bg-stone-900 rounded-lg shadow-2xl text-center max-w-sm w-full">
                    <div class="w-16 h-16 rounded-full bg-[#8C6239] flex items-center justify-center text-white text-2xl mb-4 shadow-md">
                      <i class="fa-solid fa-play ml-1"></i>
                    </div>
                    <p class="text-white text-sm mb-6 font-medium">點擊下方按鈕前往 Google 雲端觀看影片，看完後關閉分頁即可返回</p>
                    <a href="${fullDriveUrl}" target="_blank" rel="noopener noreferrer" class="px-6 py-3 bg-white text-slate-900 rounded-lg font-bold hover:bg-stone-200 transition-all text-sm shadow">
                      前往 Google 雲端觀看
                    </a>
                  </div>
                `;
            } else {
                // 💻 電腦版：維持原本的 iframe 預覽
                contentBox.innerHTML = `
                  <iframe 
                    src="https://drive.google.com/file/d/${driveId}/preview" 
                    class="w-full max-w-4xl aspect-video rounded-lg shadow-2xl bg-black border-none" 
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                    allowfullscreen>
                  </iframe>
                `;
            }
        } else {
            const fullImgUrl = getThumbnail(item.url);
            contentBox.innerHTML = `
              <img src="${fullImgUrl}" alt="" class="max-w-full max-h-[75vh] object-contain rounded-lg shadow-2xl">
            `;
        }
    }
};

function closeLightbox() {
    const lightbox = document.getElementById('lightbox');
    const contentBox = document.getElementById('lightbox-content-box');

    if (!lightbox) return;

    lightbox.classList.add('opacity-0');
    document.body.classList.remove('overflow-hidden-lightbox');
    
    setTimeout(() => {
        lightbox.classList.add('hidden');
        if (contentBox) contentBox.innerHTML = ''; 
    }, 300);
}