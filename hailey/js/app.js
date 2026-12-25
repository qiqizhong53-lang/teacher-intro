// 教师介绍海报生成器 - 主应用（海报直接编辑 + 自由排版 + 动态标签）

(function () {
  'use strict';

  // 默认示例数据（Hailey 老师）
  const defaultData = {
    infoLabels: ['姓名：', '籍贯：', '专业：', '岗位：'],
    infoValues: ['Hailey老师', '广西柳州', '英语教育（本科）', '乐高搭建教练'],
    tags: [
      { title: '性格', desc: ['乐观温和，有耐心，善于沟通，愿意倾听孩子', '懂得换位思考，能及时给到鼓励和引导', '用心支持每个孩子探索创作'].join(String.fromCharCode(10)) },
      { title: '爱好', desc: ['听音乐、看电影、打乒乓球、徒步探险'].join(String.fromCharCode(10)) },
      { title: '教育理念', desc: ['乐高不只是积木，更是孩子探索世界的载体。我会带着', '孩子动手尝试、大胆猜想，在搭建里观察结构、思考', '因果、自由创造。不急于给出标准答案，陪着孩子在', '试错中感知科学规律、感受工程设计、发挥艺术想象，', '学会观察、表达与合作，保护好奇心，让孩子在搭建', '中慢慢拥有发现问题、分析问题、解决问题的能力。'].join(String.fromCharCode(10)) },
      { title: '带赛经验', desc: ['RoboRAVE 机器人竞赛教练员、优秀指导教练', 'Botball 国际机器人教练员', 'Botball 国际机器人大赛优秀指导教练', 'EnjoyAI 世界机器人大赛优秀指导教练'].join(String.fromCharCode(10)) },
      { title: '教育经验', desc: ['三年专注少儿乐高搭建启蒙教学，熟悉各年龄段儿童', '认知发展规律，能依据孩子现有水平分层设计搭建活动。', '将结构原理融入情境化课堂，以问题链引导学生分析', '搭建方案，推动孩子自主建构空间认知。课堂中重视', '过程性观察，关注孩子的思维表达与动手实操，引导', '孩子在实践中理解结构、优化作品。持续做好课堂反馈，', '主动和家长沟通孩子的学习进展，助力孩子循序渐进', '提升创新思考与问题解决能力。'].join(String.fromCharCode(10)) }
    ]
  };

  const LS_KEY = 'posterLayout_hailey';

  // 各元素初始布局（基于 3600×5088 画布，单位为画布像素）
  // 已由用户确认的 poster-layout.json 烘焙为模板
  const defaultLayout = {
    title: { x: 390, y: 609, w: 2520, scale: 1.07 },
    photoFrame: { x: 2177, y: 1200, w: 1296, scale: 0.9 },
    tags: [
      { x: 350, y: 1420, scale: 0.9 },
      { x: 350, y: 1918, scale: 0.9 },
      { x: 350, y: 2261, scale: 0.9 },
      { x: 350, y: 2991, scale: 0.9 },
      { x: 350, y: 3644, scale: 0.9 }
    ],
    info: { x: 2420, y: 2627, scale: 1 },
    mascot: { x: 2157, y: 3351, w: 1548, scale: 0.87 }
  };

  // 当前状态
  const state = {
    infoLabels: defaultData.infoLabels.slice(),
    infoValues: defaultData.infoValues.slice(),
    tags: JSON.parse(JSON.stringify(defaultData.tags)),
    photoSrc: 'assets/photo.png',
    photoPanX: 10,
    photoPanY: 100,
    photoZoom: 1,
    layout: JSON.parse(JSON.stringify(defaultLayout))
  };

  let currentStageScale = 0.2;
  let selectedKey = null;
  let posterZoom = 1; // 用户手动缩放（页面显示倍率）

  const STATIC_KEYS = ['title', 'photoFrame', 'info', 'mascot'];
  // 参与拖拽的静态键（info 块由 info-行负责拖动整块；photoFrame 固定不可拖）
  const DRAGGABLE_STATIC_KEYS = ['title', 'mascot'];

  // DOM 引用
  const els = {
    stage: document.getElementById('stage'),
    tagsLayer: document.getElementById('tags-layer'),
    infoBlock: document.getElementById('info-block'),
    photoFrame: document.getElementById('photo-frame'),
    photoCanvas: document.getElementById('photo-canvas'),
    photoHint: document.getElementById('photo-hint'),
    photoInput: document.getElementById('photo-input'),
    zoomInput: document.getElementById('photo-zoom'),
    zoomValue: document.getElementById('zoom-value'),
    stageZoom: document.getElementById('stage-zoom'),
    stageZoomValue: document.getElementById('stage-zoom-value'),
    btnExport: document.getElementById('btn-export'),
    loading: document.getElementById('loading'),
    floatActions: document.getElementById('float-actions'),
    btnFloatDup: document.getElementById('btn-float-dup'),
    btnFloatDel: document.getElementById('btn-float-del'),
    btnAlign: document.getElementById('btn-align'),
    toast: document.getElementById('toast')
  };

  function getLayout(key) {
    if (key.startsWith('tag-')) {
      const i = parseInt(key.split('-')[1], 10);
      return state.layout.tags[i];
    }
    if (key.startsWith('info-')) {
      return state.layout.info; // 信息行共享 info-block 的布局
    }
    return state.layout[key];
  }

  function getElementEl(key) {
    if (key.startsWith('info-')) {
      const i = parseInt(key.split('-')[1], 10);
      return els.infoBlock.querySelectorAll('.info-row')[i];
    }
    return document.querySelector(`[data-el="${key}"]`);
  }

  function allElementKeys() {
    const keys = STATIC_KEYS.slice();
    state.layout.tags.forEach((_, i) => keys.push('tag-' + i));
    state.infoLabels.forEach((_, i) => keys.push('info-' + i));
    return keys;
  }

  // 应用单个元素的布局到 DOM
  function applyElement(key) {
    if (key.startsWith('info-')) return; // 信息行无独立布局，由 info 块统一定位
    const layout = getLayout(key);
    if (!layout) return;
    const el = getElementEl(key);
    if (!el) return;
    el.style.left = layout.x + 'px';
    el.style.top = layout.y + 'px';
    if (layout.w) el.style.width = layout.w + 'px';
    el.style.transformOrigin = 'top left';
    el.style.transform = `scale(${layout.scale})`;
  }

  function applyLayout() {
    allElementKeys().forEach(applyElement);
  }

  // 渲染标签（动态）：清空后按 state.tags / state.layout.tags 重建
  function renderTags() {
    const layer = els.tagsLayer;
    layer.innerHTML = '';
    state.tags.forEach((tag, i) => {
      const row = document.createElement('div');
      row.className = 'tag-row draggable';
      row.setAttribute('data-el', 'tag-' + i);

      const pill = document.createElement('div');
      pill.className = 'tag-pill';
      const bg = document.createElement('img');
      bg.className = 'tag-bg';
      bg.src = 'assets/tag.png';
      bg.alt = '';
      const title = document.createElement('div');
      title.className = 'tag-title';
      title.setAttribute('contenteditable', 'true');
      title.textContent = tag.title || '';
      pill.appendChild(bg);
      pill.appendChild(title);

      const desc = document.createElement('div');
      desc.className = 'tag-desc';
      desc.setAttribute('contenteditable', 'true');
      desc.textContent = tag.desc || '';

      row.appendChild(pill);
      row.appendChild(desc);
      layer.appendChild(row);

      bindEditable(title);
      bindEditable(desc);
      makeDraggable('tag-' + i);
    });
  }

  // 从 DOM 读取当前值到 state
  function readStateFromDOM() {
    const tagRows = document.querySelectorAll('#tags-layer .tag-row');
    state.tags = Array.from(tagRows).map(r => ({
      title: r.querySelector('.tag-title').innerText.trim(),
      desc: r.querySelector('.tag-desc').innerText.trim()
    }));
    const infoRows = document.querySelectorAll('.info-block .info-row');
    state.infoLabels = Array.from(infoRows).map(r => r.querySelector('.info-label').innerText.trim());
    state.infoValues = Array.from(infoRows).map(r => r.querySelector('.info-value').innerText.trim());
  }

  function renderInfo() {
    els.infoBlock.innerHTML = '';
    state.infoLabels.forEach((label, i) => {
      const row = document.createElement('div');
      row.className = 'info-row draggable';
      row.setAttribute('data-el', 'info-' + i);
      const lbl = document.createElement('span');
      lbl.className = 'info-label editable';
      lbl.setAttribute('contenteditable', 'true');
      lbl.textContent = label;
      const val = document.createElement('span');
      val.className = 'info-value editable';
      val.setAttribute('contenteditable', 'true');
      val.textContent = state.infoValues[i] || '';
      row.appendChild(lbl);
      row.appendChild(val);
      els.infoBlock.appendChild(row);
      bindEditable(lbl);
      bindEditable(val);
      makeDraggable('info-' + i);
    });
  }

  // 照片预览由 photo.js 的 renderPhoto 负责（canvas 渲染），这里只同步缩放滑块显示
  function updatePhotoPreview() {
    els.zoomInput.value = state.photoZoom;
    els.zoomValue.textContent = state.photoZoom.toFixed(1);
    if (els.photoHint) {
      els.photoHint.style.display = state.photoSrc ? 'none' : 'flex';
    }
  }

  // 绑定单个 contenteditable
  function bindEditable(el) {
    if (!el) return;
    el.addEventListener('paste', (e) => {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, text);
    });
    el.addEventListener('blur', readStateFromDOM);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !el.classList.contains('tag-desc')) {
        e.preventDefault();
        el.blur();
      }
    });
  }

  // 元素拖拽与选中（Pointer Events）
  // 电脑：鼠标在非文字区直接拖拽，点文字=编辑
  // 手机：长按元素约 400ms 进入拖拽模式，再拖动；轻点=选择/编辑文字
  function makeDraggable(key) {
    const el = getElementEl(key);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      const isTouch = e.pointerType === 'touch';
      const isText = !!(e.target.closest && e.target.closest('[contenteditable="true"]'));
      const layoutKey = key.startsWith('info-') ? 'info' : key;

      // 电脑鼠标：点文字 = 编辑（不拖拽）
      if (!isTouch && isText) {
        selectElement(key);
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }

      selectElement(key);
      const layout = getLayout(layoutKey);
      const startX = e.clientX, startY = e.clientY;
      const startLeft = layout.x, startTop = layout.y;
      const THRESHOLD = 6;
      let moved = false;
      // 鼠标立即可拖；触摸需长按 400ms 后才可拖
      let armed = !isTouch;
      let longPressTimer = null;
      if (isTouch) {
        el.classList.add('longpress-pending');
        longPressTimer = setTimeout(() => {
          armed = true;
          el.classList.remove('longpress-pending');
          el.classList.add('dragging');
          document.body.classList.add('drag-armed'); // 禁用文字选中
        }, 400);
      } else {
        el.classList.add('dragging');
      }

      function move(ev) {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.abs(dx) < THRESHOLD && Math.abs(dy) < THRESHOLD) return;
        moved = true;
        if (!armed) {
          // 触摸：还没长按就滑动 → 视为普通手势，放弃拖拽
          clearTimeout(longPressTimer);
          cleanup();
          return;
        }
        layout.x = Math.round(startLeft + dx / currentStageScale);
        layout.y = Math.round(startTop + dy / currentStageScale);
        if (key.startsWith('info-')) {
          els.infoBlock.style.left = layout.x + 'px';
          els.infoBlock.style.top = layout.y + 'px';
        } else {
          applyElement(key);
        }
        if (selectedKey && (selectedKey.startsWith('tag-') || selectedKey.startsWith('info-'))) {
          positionFloatActions(selectedKey);
        }
      }
      function up() {
        clearTimeout(longPressTimer);
        cleanup();
      }
      function cleanup() {
        document.body.classList.remove('drag-armed');
        el.classList.remove('longpress-pending');
        el.classList.remove('dragging');
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
      }
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  }

  // 浮动操作按钮定位（显示在选中元素上方居中）
  function positionFloatActions(key) {
    const el = getElementEl(key);
    if (!el) return;
    // 先临时显示以测量尺寸
    els.floatActions.classList.add('show');
    const rect = el.getBoundingClientRect();
    const aw = els.floatActions.offsetWidth || 140;
    const ah = els.floatActions.offsetHeight || 36;
    let x = rect.left + rect.width / 2 - aw / 2;
    let y = rect.top - ah - 8;
    // 边界保护
    x = Math.max(8, Math.min(window.innerWidth - aw - 8, x));
    if (y < 8) y = rect.bottom + 8;
    y = Math.max(8, Math.min(window.innerHeight - ah - 8, y));
    els.floatActions.style.left = x + 'px';
    els.floatActions.style.top = y + 'px';
  }

  function selectElement(key) {
    selectedKey = key;
    document.querySelectorAll('.draggable.selected, .info-row.selected-row').forEach(e => {
      e.classList.remove('selected');
      e.classList.remove('selected-row');
    });
    const el = getElementEl(key);
    if (el) {
      if (key.startsWith('info-')) {
        el.classList.add('selected-row');
      } else {
        el.classList.add('selected');
      }
    }

    // 浮动操作按钮：仅 tag 和 info-row 显示
    const isTag = key.startsWith('tag-');
    const isInfoRow = key.startsWith('info-');
    if (isTag || isInfoRow) {
      positionFloatActions(key);
    } else {
      els.floatActions.classList.remove('show');
    }
  }

  function clearSelection() {
    els.floatActions.classList.remove('show');
    document.querySelectorAll('.draggable.selected, .info-row.selected-row').forEach(el => {
      el.classList.remove('selected');
      el.classList.remove('selected-row');
    });
    selectedKey = null;
  }

  // 轻提示
  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2600);
  }

  // 标签：复制 / 删除（操作当前 selectedKey）
  function dupTag() {
    if (!selectedKey || !selectedKey.startsWith('tag-')) return;
    const i = parseInt(selectedKey.split('-')[1], 10);
    const t = state.tags[i];
    const l = state.layout.tags[i];
    state.tags.splice(i + 1, 0, { title: t.title, desc: t.desc });
    state.layout.tags.splice(i + 1, 0, { x: l.x, y: l.y + 360, scale: l.scale });
    renderTags();
    applyLayout();
    selectElement('tag-' + (i + 1));
    showToast('已复制标签');
  }

  function delTag() {
    if (!selectedKey || !selectedKey.startsWith('tag-')) return;
    const i = parseInt(selectedKey.split('-')[1], 10);
    state.tags.splice(i, 1);
    state.layout.tags.splice(i, 1);
    renderTags();
    applyLayout();
    clearSelection();
    showToast('已删除标签');
  }

  // 信息行：复制 / 删除（操作当前 selectedKey）
  function dupInfoRow() {
    if (!selectedKey || !selectedKey.startsWith('info-')) return;
    const i = parseInt(selectedKey.split('-')[1], 10);
    state.infoLabels.splice(i + 1, 0, state.infoLabels[i]);
    state.infoValues.splice(i + 1, 0, state.infoValues[i]);
    renderInfo();
    applyLayout();
    selectElement('info-' + (i + 1));
    showToast('已复制信息行');
  }

  function delInfoRow() {
    if (!selectedKey || !selectedKey.startsWith('info-')) return;
    const i = parseInt(selectedKey.split('-')[1], 10);
    if (state.infoLabels.length <= 1) {
      showToast('至少保留一行');
      return;
    }
    state.infoLabels.splice(i, 1);
    state.infoValues.splice(i, 1);
    renderInfo();
    applyLayout();
    clearSelection();
    showToast('已删除信息行');
  }

  // 浮动按钮的统一入口
  function onFloatDup() {
    if (!selectedKey) return;
    if (selectedKey.startsWith('tag-')) dupTag();
    else if (selectedKey.startsWith('info-')) dupInfoRow();
  }
  function onFloatDel() {
    if (!selectedKey) return;
    if (selectedKey.startsWith('tag-')) delTag();
    else if (selectedKey.startsWith('info-')) delInfoRow();
  }

  // 自动对齐：所有元素对齐到模板位置；标签列额外对齐到同一 x
  function alignLayout() {
    if (state.layout.tags.length > 1) {
      const targetX = state.layout.tags[0].x;
      state.layout.tags.forEach(t => { t.x = targetX; });
    }
    // 标题、照片框、信息块、吉祥物：对齐到模板默认位置
    ['title', 'photoFrame', 'info', 'mascot'].forEach(k => {
      if (state.layout[k] && defaultLayout[k]) {
        state.layout[k].x = defaultLayout[k].x;
        state.layout[k].y = defaultLayout[k].y;
      }
    });
    applyLayout();
    showToast('已自动对齐所有元素');
  }

  // 布局持久化
  function saveLayout() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(state.layout));
      showToast('布局已保存到本地，刷新后仍保留');
    } catch (e) {
      showToast('保存失败：' + e.message);
    }
  }

  function exportLayout() {
    const data = JSON.stringify(state.layout, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    downloadBlob(blob, 'poster-layout.json');
    showToast('已导出 poster-layout.json（到下载文件夹，发给助手即可固定为模板）');
  }

  function resetLayout() {
    localStorage.removeItem(LS_KEY);
    state.layout = JSON.parse(JSON.stringify(defaultLayout));
    state.tags = JSON.parse(JSON.stringify(defaultData.tags));
    state.infoLabels = defaultData.infoLabels.slice();
    state.infoValues = defaultData.infoValues.slice();
    renderTags();
    renderInfo();
    applyLayout();
    clearSelection();
    showToast('已重置为默认布局');
  }

  // 舞台自适应缩放（基础适配 × 用户缩放倍率）
  function fitStage() {
    const wrapper = document.querySelector('.stage-wrapper');
    const padding = 48;
    const availableW = wrapper.clientWidth - padding;
    const availableH = wrapper.clientHeight - padding;
    const scale = Math.min(availableW / 3600, availableH / 5088, 1);
    const finalScale = Math.max(scale, 0.12) * posterZoom;
    currentStageScale = finalScale;
    els.stage.style.transform = `translate(-50%, -50%) scale(${finalScale})`;
    // 重新定位浮动按钮（如果当前选中的是 tag/info-row）
    if (selectedKey && (selectedKey.startsWith('tag-') || selectedKey.startsWith('info-'))) {
      positionFloatActions(selectedKey);
    }
  }

  // 初始化
  function init() {
    try {
      const saved = localStorage.getItem(LS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.title && Array.isArray(parsed.tags)) {
          state.layout = parsed;
          if (state.layout.tags.length !== state.tags.length) {
            state.tags = state.layout.tags.map((_, i) => state.tags[i] || { title: '标签', desc: '请输入内容' });
          }
        }
      }
    } catch (e) { /* 忽略损坏数据 */ }

    renderTags();
    renderInfo();
    applyLayout();
    bindPhotoEvents(els, state);

    // 标题/照片框/吉祥物可拖拽；info 块由 info-行负责拖动
    DRAGGABLE_STATIC_KEYS.forEach(makeDraggable);

    // 点击空白取消选中
    document.querySelector('.stage-wrapper').addEventListener('mousedown', (e) => {
      if (!e.target.closest('.draggable') && !e.target.closest('.float-actions')) {
        clearSelection();
      }
    });

    // 浮动操作按钮
    els.btnFloatDup.addEventListener('click', (e) => { e.stopPropagation(); onFloatDup(); });
    els.btnFloatDel.addEventListener('click', (e) => { e.stopPropagation(); onFloatDel(); });

    // 点浮动按钮区域外不取消选中（按钮自己处理 stopPropagation）
    els.floatActions.addEventListener('mousedown', (e) => e.stopPropagation());

    els.btnAlign.addEventListener('click', alignLayout);

    els.btnExport.addEventListener('click', async () => {
      readStateFromDOM();
      els.loading.classList.add('active');
      try {
        await renderAndExportPoster(state);
        const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
        showToast(isMobileUA ? '海报已生成，请在分享面板选择「保存图片」' : '导出成功，请查看浏览器下载文件');
      } catch (err) {
        console.error(err);
        alert('导出失败：' + err.message);
      } finally {
        els.loading.classList.remove('active');
      }
    });

    window.addEventListener('resize', fitStage);
    document.fonts.ready.then(fitStage);
    window.addEventListener('load', fitStage);
    setTimeout(fitStage, 100);
    setTimeout(fitStage, 500);

    // 手机端：防止下拉刷新（页面在顶部时，阻止单指向下拖动的默认行为；
    // 双指（缩放）放行，不影响捏合放大）
    const wrapper = document.querySelector('.stage-wrapper');
    let touchStartY = 0;
    wrapper.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) touchStartY = e.touches[0].clientY;
    }, { passive: true });
    wrapper.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 1) return; // 双指缩放：放行
      const dy = e.touches[0].clientY - touchStartY;
      if (wrapper.scrollTop <= 0 && dy > 6) {
        e.preventDefault(); // 顶部下拉 → 阻止，避免触发浏览器刷新
      }
    }, { passive: false });

    // 页面缩放滑块
    function applyStageZoom(v) {
      posterZoom = Math.max(0.5, Math.min(4, v));
      els.stageZoom.value = posterZoom;
      els.stageZoomValue.textContent = posterZoom.toFixed(1) + 'x';
      fitStage();
    }
    els.stageZoom.addEventListener('input', () => {
      applyStageZoom(parseFloat(els.stageZoom.value));
    });

    // 双指捏合缩放海报（代替浏览器缩放，从源头避免触发刷新）
    let pinchDist = 0;
    let pinchZoomStart = 1;
    function pinchDistance(t1, t2) {
      return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
    }
    els.stage.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        pinchDist = pinchDistance(e.touches[0], e.touches[1]);
        pinchZoomStart = posterZoom;
      }
    }, { passive: true });
    els.stage.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2) {
        const d = pinchDistance(e.touches[0], e.touches[1]);
        if (pinchDist > 0 && d > 0) {
          applyStageZoom(pinchZoomStart * d / pinchDist);
        }
        e.preventDefault(); // 阻止浏览器自身的缩放/手势
      }
    }, { passive: false });
    els.stage.addEventListener('touchend', () => {
      pinchDist = 0;
    });
  }

  window.posterState = state;
  window.posterEls = els;
  window.updatePosterPreview = updatePhotoPreview;
  window.renderTags = renderTags;

  init();
})();
