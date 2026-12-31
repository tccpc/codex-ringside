// Runs inside the Codex renderer. Must stay self-contained: cdp.cjs injects this file as text.
function installCodexRingsideBackground() {
  const VERSION = 32;
  const KEY = '__codexRingsideBackground';
  const ATTRIBUTE = 'data-ringside-background';
  const PAGE_LAYER = 'data-ringside-page-layer';
  const BROWSER_REGION = 'data-ringside-browser-region';
  const MAC_BACKDROP = 'body > .macos-window-backdrop';
  const OPAQUE = 'data-ringside-native-opaque';
  const SWEEP_MS = 250;
  const SWEEP_POINTS = [0.25, 0.5, 0.75];
  const BROWSER_CONTENT = '[data-browser-sidebar-chrome-expanded], [data-browser-sidebar-primary-focus-target], [data-new-tab-scroll-root], [data-codex-cloud-browser]';
  const BROWSER_WEBVIEW = '[data-browser-sidebar-webview], webview';
  const BROWSER_HOST_ROOT = '[data-embedded-frame-host-root], [data-browser-host-root]';
  const UNTOUCHED = `.xterm, pre, code, webview, iframe, canvas, video, ${BROWSER_CONTENT}, [${BROWSER_REGION}]`;
  const TRACK_MS = 100;
  const SEND_DELAY_MS = 300;
  const FALLBACK_BLUR = 40;
  const GLASS_FLOOR = 0.3;
  const MIN_CROP = 0.05;
  const INVISIBLE_TRANSPARENCY = 95;
  const MAX_EDGE = 3840;
  const UPLOAD_CHUNK_BYTES = 384 * 1024;
  const MAX_RAW_UPLOAD = 32 * 1024 * 1024;
  const MAX_UPLOAD_BYTES = 64 * 1024 * 1024;
  const ZOOM_RANGE = [10, 400];
  const FRAME_MAX = [290, 180];
  const THEMES = [['system', '跟随系统'], ['light', '浅色'], ['dark', '深色']];
  const THEME_SETTING = { key: 'appearanceTheme' };
  const SOURCES = [['default', '关闭'], ['image', '图片'], ['wallpaper', '壁纸'], ['glass', '毛玻璃']];
  const EFFORTS = [['low', '轻度'], ['medium', '中'], ['high', '高'], ['xhigh', '极高'], ['max', 'Max'], ['ultra', 'Ultra']];
  const CUSTOM_SELECT = CSS.supports('appearance: base-select') && CSS.supports('selector(::picker(select))');
  const modelOrder = typeof RINGSIDE_MODEL_ORDER === 'undefined' ? [] : RINGSIDE_MODEL_ORDER;
  const LAYOUTS = [['cover', '铺满'], ['contain', '适应'], ['stretch', '拉伸'], ['center', '居中'], ['tile', '平铺']];
  const IMAGE_EDITS = { layout: 'cover', zoom: 100, x: 50, y: 30, crop: null, brightness: 100, contrast: 100, saturation: 100 };
  const CORNERS = ['nw', 'ne', 'sw', 'se'];
  const SCREEN_SOURCES = new Set(['wallpaper', 'glass']);
  if (window[KEY]?.version === VERSION) {
    window[KEY].place();
    return;
  }
  if (window[KEY]) {
    // These modules keep a reference to the panel that was active at startup.
    // Let the bootstrap rebind them when updating an open Codex window.
    window.__ringsideAutoEffort?.destroy();
    window.__ringsideQuickPicker?.destroy();
    window.__ringsideTaskTabs?.destroy();
    window[KEY].destroy?.();
  }

  const root = document.documentElement;
  const element = (className, text, tag = 'div') => {
    const node = document.createElement(tag);
    node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const button = (className, label, onClick) => {
    const node = element(className, label, 'button');
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const backdrop = element('');
  backdrop.id = 'codex-ringside-backdrop';
  backdrop.hidden = true;
  const base = element('ringside-backdrop-base');
  const picture = element('ringside-backdrop-image');
  const shields = element('ringside-backdrop-shields');
  backdrop.append(base, picture, shields);

  const panel = element('');
  panel.id = 'codex-ringside-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Ringside 设置');

  const paths = {
    rings: 'M20.7 7a10 10 0 1 1-5.1-4.3 M17 10a5.4 5.4 0 1 1-6.4-3.2 M12 12l8-9',
    back: 'M10 5l-7 7 7 7M3 12h18',
    close: 'M6 6l12 12M18 6 6 18',
    effort: 'M3 17a10 10 0 1 1 18 0M12 14l4.4-5.2M6.4 11.1l1 .5M10 7.8l.35 1M13.5 14a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
    models: 'm2 7.5 10-5 10 5-10 5zM2 12l10 5 10-5M2 16.5l10 5 10-5',
    speed: 'M14 2 4 14h7l-1 8L20 10h-7z',
    theme: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Zm0 0v18M15 7v10M18 10v4',
    image: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 5-6 4 5M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
    edit: 'm15 5 4 4M4 20l4.5-1L21 6.5a1.6 1.6 0 0 0 0-2.2L19.7 3a1.6 1.6 0 0 0-2.2 0L5 15.5Z',
    tabs: 'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM2 14h20M9 14v6M15 14v6',
    radar: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2',
    down: 'm6 9 6 6 6-6',
    fast: 'm9 5 7 7-7 7',
    ultrafast: 'm4 5 7 7-7 7m9-14 7 7-7 7'
  };
  function lineIcon(d, viewBox) {
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('viewBox', viewBox);
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    icon.append(path);
    return icon;
  }
  const symbol = name => lineIcon(paths[name], '0 0 24 24');

  function optionRow(text, icon, control) {
    const row = element('ringside-option-row');
    const title = element('ringside-panel-title', text);
    title.prepend(symbol(icon));
    row.append(title, control);
    return row;
  }

  const toolbar = element('ringside-toolbar');
  const brand = element('ringside-brand', 'Ringside');
  brand.prepend(symbol('rings'));
  let returnToUsage = null;
  let editingImage = false;
  let overviewScroll = 0;
  const back = button('ringside-back', '返回', () => {
    if (editingImage) return showImageEditor(false);
    const resume = returnToUsage;
    closePanel();
    resume?.();
  });
  back.prepend(symbol('back'));
  const editorTitle = element('ringside-editor-title', '编辑图片');
  const close = button('ringside-close', null, () => closePanel({ returnFocus: true }));
  close.setAttribute('aria-label', '关闭设置');
  close.append(symbol('close'));
  const tabs = element('ringside-segments');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', '设置分类');
  toolbar.append(brand, back, tabs, editorTitle, close);
  const panelNotice = element('ringside-effort-hint ringside-status');
  panelNotice.setAttribute('role', 'status');
  panel.append(toolbar, panelNotice);

  let lastPage;
  const pages = new Map();
  function addPage(id, label) {
    const body = element('ringside-page');
    const tab = button('ringside-segment', label, () => selectPage(id));
    tab.id = 'ringside-tab-' + id;
    body.id = 'ringside-page-' + id;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', body.id);
    body.setAttribute('role', 'tabpanel');
    body.setAttribute('aria-labelledby', tab.id);
    tabs.append(tab);
    panel.append(body);
    pages.set(id, { body, tab });
    return body;
  }
  const effortSettings = addPage('new', '自动选择');
  const appearance = addPage('appearance', '外观与布局');

  function selectPage(id, remember = true) {
    if (remember) lastPage = id;
    for (const [name, { body, tab }] of pages) {
      body.hidden = name !== id;
      tab.setAttribute('aria-selected', String(!body.hidden));
      tab.tabIndex = body.hidden ? -1 : 0;
    }
    positionPanel();
  }
  tabs.addEventListener('keydown', event => {
    const keys = [...pages.keys()];
    const index = keys.findIndex(key => pages.get(key).tab === event.target);
    if (index < 0) return;
    const next = { Home: 0, End: keys.length - 1, ArrowLeft: (index + keys.length - 1) % keys.length,
      ArrowRight: (index + 1) % keys.length }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    selectPage(keys[next]);
    pages.get(keys[next]).tab.focus();
  });


  function segmented(label, options, onPick) {
    const group = element('ringside-segments');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', label);
    const buttons = new Map(options.map(([value, text]) => {
      const node = button('ringside-segment', text, () => onPick(value));
      node.setAttribute('role', 'radio');
      group.append(node);
      return [value, node];
    }));
    return { group, buttons };
  }

  function field(label, name, min, max, unit, caption = label) {
    const wrapper = element('ringside-field', null, 'label');
    const input = element('', null, 'input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.setAttribute('aria-label', label);
    const output = element('ringside-field-value', null, 'span');
    input.addEventListener('input', () => adjust({ [name]: Number(input.value) }));
    wrapper.append(element('ringside-field-label', caption, 'span'), input, output);
    function update(value) {
      input.value = String(value);
      input.style.setProperty('--filled', `${100 * (input.valueAsNumber - min) / (max - min)}%`);
      output.textContent = input.value + unit;
    }
    return { wrapper, input, name, update };
  }

  const themes = segmented('外观模式', THEMES, chooseTheme);
  const themeControls = optionRow('外观模式', 'theme', themes.group);
  themeControls.hidden = true;
  const sources = segmented('背景来源', SOURCES, chooseSource);
  const layouts = segmented('图片布局', LAYOUTS, layout => adjust({ layout, zoom: 100 }));
  const editImage = button('ringside-image-preview', null, () => showImageEditor(true));
  const imageSummary = element('', null, 'span');
  imageSummary.setAttribute('aria-hidden', 'true');
  const editLabel = element('ringside-edit-label', '编辑图片', 'span');
  editLabel.prepend(symbol('edit'));
  editImage.append(imageSummary, editLabel);

  const frame = element('ringside-frame');
  const framePicture = element('ringside-frame-image');
  const cropBox = element('ringside-crop');
  cropBox.hidden = true;
  cropBox.dataset.handle = 'move';
  cropBox.append(...CORNERS.map(corner => {
    const handle = element(`ringside-crop-handle ringside-crop-${corner}`);
    handle.dataset.handle = corner;
    return handle;
  }));
  frame.append(framePicture, cropBox);

  const editActions = element('ringside-actions');
  const replaceButton = button('ringside-action', '更换图片', () => fileInput.click());
  const cropButton = button('ringside-action', '裁剪', startCrop);
  const resetButton = button('ringside-action', '重置', () => adjust(IMAGE_EDITS));
  editActions.append(replaceButton, cropButton, resetButton);
  const cropActions = element('ringside-actions');
  cropActions.hidden = true;
  cropActions.append(
    button('ringside-action ringside-action-primary', '应用', () => finishCrop(cropDraft)),
    button('ringside-action', '匹配窗口', matchWindow),
    button('ringside-action', '不裁剪', () => finishCrop(null)),
    button('ringside-action', '取消', () => setCropping(false))
  );

  const zoomField = field('缩放', 'zoom', ZOOM_RANGE[0], ZOOM_RANGE[1], '%');
  const xField = field('水平', 'x', 0, 100, '%');
  const yField = field('垂直', 'y', 0, 100, '%');

  const transparencyField = field('透明度', 'transparency', 0, 100, '%');
  const blurField = field('模糊', 'blur', 0, 60, 'px');

  const toneFields = [field('亮度', 'brightness', 0, 200, '%'), field('对比度', 'contrast', 0, 200, '%'), field('饱和度', 'saturation', 0, 200, '%')];
  const tone = element('ringside-tone', null, 'details');
  tone.append(element('ringside-tone-title', '调色', 'summary'), ...toneFields.map(item => item.wrapper));
  tone.addEventListener('toggle', () => {
    positionPanel();
    if (tone.open) tone.scrollIntoView({ block: 'nearest' });
  });

  const fields = [zoomField, xField, yField, transparencyField, blurField, ...toneFields];
  const imageControls = element('ringside-group');
  imageControls.append(frame, editActions, cropActions, layouts.group, zoomField.wrapper, xField.wrapper, yField.wrapper);
  const effectControls = element('ringside-group');
  effectControls.append(transparencyField.wrapper, blurField.wrapper);

  const taskModes = segmented('底部任务栏的项目分组', [
    ['active', '仅有任务时'], ['always', '项目常显'], ['off', '关闭标签栏']
  ], mode => setTaskTabs({ ...config.taskTabs, mode }));
  const taskSettings = optionRow('底部任务栏', 'tabs', taskModes.group);

  const forecastSection = element('ringside-section');
  const forecastSwitch = settingSwitch('全站重置预测提醒', 'radar', () => {
    adjust({ resetForecast: config.resetForecast === false });
    flush();
  });
  const forecastOptions = element('ringside-group');
  const forecastThresholdField = field('高概率提醒阈值', 'resetForecastThreshold', 20, 80, '%', '提醒阈值');
  forecastThresholdField.input.step = '5';
  const forecastHint = element('ringside-sr',
    '每 5 分钟读取公开预测，不发送账号或本机数据。有官方预告、重置迹象、概率达标或已重置时，侧栏圆环显示角标。');
  forecastHint.id = 'ringside-forecast-hint';
  forecastSwitch.title = forecastHint.textContent;
  forecastSwitch.setAttribute('aria-describedby', forecastHint.id);
  forecastThresholdField.input.setAttribute('aria-describedby', forecastHint.id);
  forecastOptions.append(forecastThresholdField.wrapper, forecastHint);
  forecastSection.append(forecastSwitch, forecastOptions);

  function resetOptions(select, ...options) {
    if (CUSTOM_SELECT) {
      // Clip long model names in the closed control only. The option keeps the full name.
      const trigger = element('', null, 'button');
      trigger.type = 'button';
      trigger.append(document.createElement('selectedcontent'));
      options.unshift(trigger);
    }
    select.replaceChildren(...options);
  }

  function effortField(label, onChange, choices = []) {
    const wrapper = element('ringside-choice', null, 'label');
    const picker = element('ringside-picker', null, 'span');
    const select = element('', null, 'select');
    select.setAttribute('aria-label', label);
    resetOptions(select, ...choices.map(([value, name]) => new Option(name, value)));
    select.addEventListener('change', () => {
      adjust(onChange(select.value));
      flush();
    });
    picker.append(select, symbol('down'));
    wrapper.append(element('ringside-caption', label, 'span'), picker);
    return { wrapper, select };
  }

  function settingSwitch(label, icon, onClick) {
    const node = button('ringside-switch', label, onClick);
    if (icon) node.prepend(symbol(icon));
    node.append(element('ringside-knob', null, 'span'));
    node.setAttribute('role', 'switch');
    return node;
  }

  const quickSettings = element('ringside-preferences ringside-shortcuts');
  const quickSwitch = settingSwitch('模型与强度快捷栏', 'models', () => {
    adjust({ quickPicker: config.quickPicker === false });
    flush();
  });
  const compactOptions = element('ringside-group');
  const quickLayouts = segmented('快捷栏布局', [
    ['effort', '强度优先'], ['scale', '刻度'], ['minimal', '极简'], ['model', '模型优先']
  ], quickPickerLayout => {
    adjust({ quickPickerLayout });
    flush();
  });
  const layoutHelp = {
    effort: '左侧点选强度，右侧切换模型。悬停在模型名上可同时选择两项。',
    scale: '悬停预览强度，点击刻度或拖动后松开即可选定。',
    minimal: '只显示当前强度和模型。悬停或点击可展开选项。',
    model: '从左到右依次显示模型、思考强度和速度。'
  };
  // The blocks show the order of the effort controls and the model name.
  const diagrams = {
    effort: 'M3 7h2m5 0h2m5 0h2m5 0h2m9 0h15',
    scale: 'M3 9V7m6 2V5m6 4V3m6 6V5m6 4V7m8 0h15',
    minimal: 'M13 7h6m9 0h12',
    model: 'M3 7h15m9 0h2m5 0h2m5 0h2m5 0h2'
  };
  quickLayouts.group.classList.add('ringside-layouts');
  for (const [layout, node] of quickLayouts.buttons) {
    node.title = layoutHelp[layout];
    node.prepend(lineIcon(diagrams[layout], '0 0 53 14'));
  }
  const quickModels = element('ringside-group');
  const quickModelPair = element('ringside-pair');
  const quickModelHint = element('ringside-effort-hint');
  quickModelHint.id = 'ringside-quick-model-hint';
  const getQuickPickerModels = () => config.quickPickerModels ?? ['', ''];
  const quickModelFields = ['左侧常显模型', '右侧常显模型'].map((label, index) => {
    const { wrapper, select } = effortField(label, id => {
      const pair = [...getQuickPickerModels()];
      // Picking the other slot's model swaps them in one settings update.
      if (id && id === pair[1 - index]) pair[1 - index] = pair[index];
      pair[index] = id;
      return { quickPickerModels: pair };
    }, [['', '自动']]);
    select.title = '选择模型固定到快捷栏，「自动」优先显示本窗口的常用模型。';
    select.setAttribute('aria-describedby', quickModelHint.id);
    quickModelPair.append(wrapper);
    return select;
  });
  quickModels.append(quickModelPair, quickModelHint);
  const compactSwitch = settingSwitch('精简原生模型按钮', null, () => {
    adjust({ compactModelButton: config.compactModelButton === false });
    flush();
  });
  compactSwitch.title = '开启后原生按钮只显示「…」，关闭后恢复模型名、强度和加速图标。';
  const showThroughput = () => config.quickPicker !== false && config.throughput === true;
  const throughputSwitch = settingSwitch('显示生成速率', null, () => {
    adjust({ throughput: config.throughput !== true });
    flush();
  });
  throughputSwitch.title = '在输入框旁显示每秒生成的 Token 数，悬停查看耗时详情。';
  const shortcutExtras = element('ringside-shortcut-extras');
  shortcutExtras.append(compactSwitch, throughputSwitch);
  compactOptions.append(quickLayouts.group, quickModels, shortcutExtras);
  quickSettings.append(quickSwitch, compactOptions);

  function effortToggle(label, key, icon) {
    const node = settingSwitch(label, icon, () => {
      adjust({ [key]: config[key] !== true });
      flush();
      if (config[key]) {
        const section = node.parentElement;
        const bottom = Math.min(section.getBoundingClientRect().bottom,
          node.getBoundingClientRect().top + effortSettings.clientHeight - 12);
        effortSettings.scrollTop += Math.max(0, bottom - effortSettings.getBoundingClientRect().bottom + 4);
      }
    });
    return node;
  }

  const effortSection = element('ringside-section');
  const effortHint = element('ringside-effort-hint');
  effortHint.id = 'ringside-effort-hint';
  const effortSwitch = effortToggle('自动选择思考强度', 'autoEffort', 'effort');
  const effortBounds = element('ringside-bounds');
  const limits = element('ringside-pair');
  const minimum = effortField('最低强度', effortMin => {
    const crossed = minimum.select.selectedIndex > maximum.select.selectedIndex;
    return crossed ? { effortMin, effortMax: effortMin } : { effortMin };
  }, EFFORTS);
  const maximum = effortField('最高强度', effortMax => {
    const crossed = maximum.select.selectedIndex < minimum.select.selectedIndex;
    return crossed ? { effortMax, effortMin: effortMax } : { effortMax };
  }, EFFORTS);
  limits.append(minimum.wrapper, maximum.wrapper);

  // The two native pickers are also the keyboard controls for the scale.
  const scale = element('ringside-scale');
  let scaleDrag = null;
  const levelNotes = ['简单修改', '日常开发', '复杂调试', '多阶段推理', '集中推导单个难题', '可交给多个子代理并行处理'];
  const steps = EFFORTS.map(([value, label], index) => {
    const step = button('ringside-step', label, () => {
      const field = closestLimit(index);
      if (field.value === value) return;
      field.value = value;
      field.dispatchEvent(new Event('change'));
    });
    step.tabIndex = -1;
    scale.append(step);
    return step;
  });

  function closestLimit(index) {
    const low = minimum.select.selectedIndex, high = maximum.select.selectedIndex;
    return index < (low + high) / 2 ? minimum.select : maximum.select;
  }

  function renderScale(enabled) {
    const low = minimum.select.selectedIndex, high = maximum.select.selectedIndex;
    for (const [index, step] of steps.entries()) {
      step.disabled = !enabled;
      step.toggleAttribute('data-in-range', index >= low && index <= high);
      step.toggleAttribute('data-endpoint', index === low || index === high);
      step.toggleAttribute('data-connected', index >= low && index < high);
      const endpoint = closestLimit(index) === minimum.select ? '最低' : '最高';
      step.title = levelNotes[index] + (enabled ? ' · 设为' + endpoint + '强度' : '');
      step.setAttribute('aria-label', '将' + endpoint + '强度设为 ' + EFFORTS[index][1]);
    }
  }

  // Preview drags locally. Save the entire interval only on release, even
  // when the handles meet or one crosses the other.
  scale.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || !config.autoEffort ||
        !event.target.hasAttribute('data-endpoint')) return;
    const fixed = steps.indexOf(event.target) === minimum.select.selectedIndex
      ? maximum.select.selectedIndex : minimum.select.selectedIndex;
    scale.setPointerCapture(event.pointerId);
    scaleDrag = { id: event.pointerId, fixed };
  });
  scale.addEventListener('pointermove', event => {
    if (scaleDrag?.id !== event.pointerId || !config.autoEffort) return;
    const { left, width } = scale.getBoundingClientRect();
    const index = clamp(Math.floor((event.clientX - left) / width * steps.length), 0, steps.length - 1);
    minimum.select.selectedIndex = Math.min(index, scaleDrag.fixed);
    maximum.select.selectedIndex = Math.max(index, scaleDrag.fixed);
    renderScale(true);
  });
  scale.addEventListener('pointerup', event => {
    if (scaleDrag?.id !== event.pointerId) return;
    scaleDrag = null;
    const { effortMin, effortMax } = getEffortSettings();
    if (!config.autoEffort || (effortMin === minimum.select.value && effortMax === maximum.select.value)) return;
    adjust({ effortMin: minimum.select.value, effortMax: maximum.select.value });
    flush();
  });
  scale.addEventListener('lostpointercapture', event => {
    if (scaleDrag?.id !== event.pointerId) return;
    scaleDrag = null;
    renderEffortSettings();
  });

  effortBounds.append(limits, scale);
  const effortWarning = element('ringside-effort-hint');
  effortWarning.id = 'ringside-effort-warning';
  effortWarning.title = '使用当前 Codex 登录。提前发送或判断失败时使用本机规则。';
  const judge = effortField('判断模型', effortJudge => ({ effortJudge }), [['', '本机规则']]);
  judge.select.setAttribute('aria-describedby', effortWarning.id);
  const effortStatus = element('ringside-effort-hint ringside-status');
  effortStatus.setAttribute('role', 'status');
  effortSection.append(effortSwitch, effortHint, effortBounds, judge.wrapper, effortWarning, effortStatus);

  const modelSection = element('ringside-section');
  const modelSwitch = effortToggle('跨模型自动选择', 'autoModel', 'models');
  const modelOptions = element('ringside-group');
  const modelFloor = effortField('最低模型', modelMin => {
    const upper = modelOrder.indexOf(config.modelMax);
    return upper >= 0 && modelOrder.indexOf(modelMin) > upper ? { modelMin, modelMax: modelMin } : { modelMin };
  }, [['', '不限']]);
  const modelCeiling = effortField('最高模型', modelMax => {
    const upper = modelOrder.indexOf(modelMax);
    return upper >= 0 && modelOrder.indexOf(config.modelMin) > upper ? { modelMax, modelMin: modelMax } : { modelMax };
  }, [['', '不限']]);
  const modelHint = element('ringside-sr',
    '超出范围时，按 Ringside 顺序选择最接近的可用模型，保留原偏好。范围内没有可用模型时保留原设置。');
  modelHint.id = 'ringside-model-hint';
  for (const { select } of [modelFloor, modelCeiling]) select.setAttribute('aria-describedby', modelHint.id);
  const modelFields = [
    ['simpleModel', '简单任务', 'gpt-6-luna'],
    ['regularModel', '常规任务', 'gpt-6.2-sol'],
    ['complexModel', '复杂任务', 'gpt-6.3-astra']
  ].map(([key, label, fallback]) => ({ key, label, fallback, ...effortField(label, id => ({ [key]: id })) }));
  const modelPreview = element('ringside-effort-hint ringside-status');
  modelPreview.setAttribute('aria-live', 'polite');
  const modelBounds = element('ringside-pair');
  modelBounds.append(modelFloor.wrapper, modelCeiling.wrapper);
  const routes = element('ringside-routes');
  for (const field of modelFields) {
    const bars = element('ringside-bars', null, 'span');
    bars.append(element('', null, 'i'), element('', null, 'i'), element('', null, 'i'));
    field.wrapper.prepend(bars);
    routes.append(field.wrapper);
  }
  modelOptions.append(modelBounds, modelHint, routes, modelPreview);
  modelSection.append(modelSwitch, modelOptions);

  const speedSection = element('ringside-section');
  const speedSwitch = effortToggle('自动选择速度', 'autoSpeed', 'speed');
  const speedOptions = element('ringside-group');
  const speedHint = element('ringside-effort-hint', '简单任务使用标准速度。加速可能消耗更多额度。');
  speedHint.title = '常规任务优先 Fast，复杂任务优先 Ultra Fast。仅使用已允许的速度，不可用时逐级回退。';
  speedHint.id = 'ringside-speed-hint';
  const speedChoices = element('ringside-pair');
  const speedChecks = [['allowFast', 'Fast', '常规任务优先'], ['allowUltrafast', 'Ultra Fast', '复杂任务优先']].map(([key, label, detail]) => {
    const wrapper = element('ringside-check', null, 'label');
    const input = element('', null, 'input');
    input.type = 'checkbox';
    input.setAttribute('aria-describedby', speedHint.id);
    input.addEventListener('change', () => {
      adjust({ [key]: input.checked });
      flush();
    });
    input.setAttribute('aria-label', '允许 ' + label);
    const caption = element('', label, 'span');
    caption.append(element('', detail, 'small'));
    wrapper.append(symbol(key === 'allowFast' ? 'fast' : 'ultrafast'), caption, input);
    speedChoices.append(wrapper);
    return { input, key };
  });
  speedOptions.append(speedHint, speedChoices);
  speedSection.append(speedSwitch, speedOptions);
  effortSettings.append(effortSection, modelSection, speedSection);

  const hint = element('ringside-hint');
  const fileInput = element('', null, 'input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.hidden = true;
  const pickMissingImage = button('ringside-action', '选择图片', () => fileInput.click());
  const visualOptions = element('ringside-visual-options');
  visualOptions.append(themeControls, optionRow('背景来源', 'image', sources.group), pickMissingImage, editImage);
  const backgrounds = element('ringside-preferences ringside-backgrounds');
  backgrounds.append(visualOptions, imageControls, effectControls, tone, hint);
  const sidebarSettings = element('ringside-preferences');
  sidebarSettings.append(taskSettings, forecastSection);
  appearance.append(backgrounds, quickSettings, sidebarSettings, fileInput);

  const style = element('', null, 'style');
  style.id = 'codex-ringside-background-style';
  style.textContent = `
    html[${ATTRIBUTE}], html[${ATTRIBUTE}] body { background: transparent !important; }
    html[${ATTRIBUTE}] [data-app-shell-page-surface] { background-image: none !important; }
    /* The app can append its opaque layer after our picture. Keep it underneath. */
    html[${ATTRIBUTE}] ${MAC_BACKDROP} { z-index: -2 !important; }
    html[${ATTRIBUTE}] [data-app-shell-page-surface],
    /* Recent macOS builds paint the main pane's fill on ::before. */
    html[${ATTRIBUTE}] [data-app-shell-surface-backing],
    html[${ATTRIBUTE}] [data-app-shell-surface-backing]::before,
    html[${ATTRIBUTE}] [data-app-shell-main-surface],
    html[${ATTRIBUTE}] [data-app-shell-main-titlebar],
    html[${ATTRIBUTE}] [data-sidebar-navigation-root],
    /* Named here as well as marked by the sweep, so a new page is clear on its very first frame. */
    html[${ATTRIBUTE}] [data-app-shell-main-surface] [class~="electron:bg-surface"],
    html[${ATTRIBUTE}] [${PAGE_LAYER}] {
      background-color: transparent !important;
      --color-background-panel: color-mix(in srgb, var(--color-surface, #fff) 72%, transparent);
    }
    html[${ATTRIBUTE}] [data-app-shell-main-surface] [style*="--color-background-panel"] { backdrop-filter: blur(20px); }
    html[${ATTRIBUTE}] [${BROWSER_REGION}],
    html[${ATTRIBUTE}] [data-app-shell-main-surface] [${BROWSER_REGION}],
    html[${ATTRIBUTE}] [data-app-shell-main-surface] [${BROWSER_REGION}] [class~="electron:bg-surface"] {
      background-color: var(--color-surface, #fff) !important;
      --color-background-panel: var(--color-surface, #fff);
      --app-shell-panel-background: var(--color-surface, #fff);
    }
    html[${ATTRIBUTE}] [data-app-shell-main-surface] [${BROWSER_REGION}] [style*="--color-background-panel"] { backdrop-filter: none; }
    /* A clip-path stops backdrop-filter at this element, and the picture sits behind it. */
    html[${ATTRIBUTE}] [data-app-shell-main-surface] { clip-path: none !important; }
    html[${ATTRIBUTE}] [class*="_MainContentTopFade_"],
    html[${ATTRIBUTE}] [class*="_background_"][class*="_fade_"],
    html[${ATTRIBUTE}] [class*="_background_"][class*="_surface_"] { background: none !important; }
    #codex-ringside-backdrop { position: fixed; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; contain: strict; }
    #codex-ringside-backdrop[hidden], #codex-ringside-panel[hidden], #codex-ringside-panel [hidden] { display: none !important; }
    #codex-ringside-backdrop .ringside-backdrop-base { position: absolute; inset: 0; background: var(--color-surface, #fff); }
    #codex-ringside-backdrop[${OPAQUE}] .ringside-backdrop-base { opacity: 1 !important; }
    #codex-ringside-backdrop .ringside-backdrop-image { position: absolute; }
    #codex-ringside-backdrop .ringside-backdrop-shields { position: absolute; inset: 0; }
    #codex-ringside-backdrop .ringside-backdrop-shield { position: absolute; background: var(--color-surface, #fff); }
    html[${ATTRIBUTE}="glass"] #codex-ringside-backdrop:not([${OPAQUE}]) .ringside-backdrop-image { display: none; }
    ${ringsidePanelStyle()}
    #codex-ringside-panel .ringside-frame {
      position: relative; flex: 0 0 auto; align-self: center; overflow: hidden; border-radius: 8px; cursor: grab; touch-action: none;
      background: color-mix(in srgb, currentColor 8%, transparent);
    }
    #codex-ringside-panel .ringside-frame:active { cursor: grabbing; }
    #codex-ringside-panel .ringside-frame-image { position: absolute; }
    #codex-ringside-panel .ringside-crop { position: absolute; box-sizing: border-box; border: 1px solid #fff; box-shadow: 0 0 0 999px #0009; cursor: move; }
    #codex-ringside-panel .ringside-crop-handle { position: absolute; width: 10px; height: 10px; border-radius: 2px; background: #fff; box-shadow: 0 0 2px #0008; }
    #codex-ringside-panel .ringside-crop-nw { left: -5px; top: -5px; cursor: nwse-resize; }
    #codex-ringside-panel .ringside-crop-ne { right: -5px; top: -5px; cursor: nesw-resize; }
    #codex-ringside-panel .ringside-crop-sw { left: -5px; bottom: -5px; cursor: nesw-resize; }
    #codex-ringside-panel .ringside-crop-se { right: -5px; bottom: -5px; cursor: nwse-resize; }
  `;

  let config = { source: 'default', image: null, transparency: 45, blur: 0, ...IMAGE_EDITS };
  let effortModels = new Map();
  let judgeModels = new Set();
  let effortMessage = '';
  let activeJudge = '';
  let payload = null;
  let notice = null;
  let unreadNotice = false;
  let loading = false;
  let uploadSerial = 0;
  let pending = null;
  let sendTimer = null;
  let trackTimer = null;
  let layout = null;
  let anchor = null;
  let cropping = false;
  let cropDraft = null;
  let cropped = null;
  let cropJob = null;
  let drag = null;
  let sweepTimer = null;
  let lastSweep = 0;
  let browserSyncFrame = null;
  let browserRegions = new Set();
  let browserObserved = new Set();
  let browserStyleTargets = new Set();
  let themeAccess = null;
  let theme = null;
  let nativeBackdrop;
  let disposed = false;
  const images = new Map();

  const hasImage = () => config.source === 'image' && images.has(payload?.image);
  const hasNativeGlass = () => !root.classList.contains('electron-opaque') && nativeBackdrop?.style.opacity !== '1';
  const windowBox = (margin = 0) => ({ width: innerWidth + margin * 2, height: innerHeight + margin * 2 });

  function currentScreen() {
    const screens = payload?.screens ?? [];
    if (!SCREEN_SOURCES.has(config.source)) return null;
    const x = screenX + innerWidth / 2;
    const y = screenY + innerHeight / 2;
    return screens.find(s => x >= s.x && x < s.x + s.width && y >= s.y && y < s.y + s.height) ?? screens[0] ?? null;
  }

  // Cropping happens once on a canvas, so every layout below only ever sees a plain picture.
  function editedImage() {
    const original = images.get(payload?.image);
    const { crop } = config;
    if (!original || !crop) return original ?? null;
    const key = `${payload.image}:${crop.x},${crop.y},${crop.w},${crop.h}`;
    if (cropped?.key === key) return cropped;
    if (cropJob !== key) {
      cropJob = key;
      makeCrop(original, crop, key).catch(() => notify('裁剪失败'));
    }
    return cropped?.id === payload.image ? cropped : original;
  }

  async function makeCrop(original, crop, key) {
    const width = Math.max(1, Math.round(crop.w * original.width));
    const height = Math.max(1, Math.round(crop.h * original.height));
    const left = Math.round(crop.x * original.width);
    const top = Math.round(crop.y * original.height);
    const bitmap = await createImageBitmap(original.blob, left, top, width, height);
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    if (cropJob !== key || disposed) return;
    if (cropped) URL.revokeObjectURL(cropped.url);
    cropped = { key, id: payload.image, url: URL.createObjectURL(blob), width, height };
    render();
  }

  function clearCropped() {
    if (cropped) URL.revokeObjectURL(cropped.url);
    cropped = null;
    cropJob = null;
  }

  function placement(natural, box) {
    const zoom = config.zoom / 100;
    const scale = {
      cover: Math.max(box.width / natural.width, box.height / natural.height),
      contain: Math.min(box.width / natural.width, box.height / natural.height),
      center: 1 / devicePixelRatio,
      tile: 1 / devicePixelRatio
    }[config.layout];
    return {
      width: (scale ? natural.width * scale : box.width) * zoom,
      height: (scale ? natural.height * scale : box.height) * zoom,
      repeat: config.layout === 'tile' ? 'repeat' : 'no-repeat'
    };
  }

  function filters(blur) {
    const steps = blur ? [`blur(${blur}px)`] : [];
    if (config.source === 'image') {
      steps.push(`brightness(${config.brightness}%)`, `contrast(${config.contrast}%)`, `saturate(${config.saturation}%)`);
    }
    return steps.join(' ') || 'none';
  }

  const backgroundOf = (source, spot) => `background-image: url("${source.url}");`
    + ` background-size: ${spot.width}px ${spot.height}px;`
    + ` background-position: ${config.x}% ${config.y}%; background-repeat: ${spot.repeat};`;

  function layoutPicture() {
    const screen = currentScreen();
    const blur = config.source === 'glass' ? FALLBACK_BLUR : config.blur;
    // A blurred edge fades out, so keep it outside the window.
    const margin = blur * 2;
    const opacity = `opacity: ${1 - config.transparency / 100};`;
    let next;
    if (hasImage()) {
      const source = editedImage();
      next = `inset: ${-margin}px; ${backgroundOf(source, placement(source, windowBox(margin)))} ${opacity}`;
    } else {
      const source = images.get(screen?.image);
      const box = screen
        ? `left: 0; top: 0; width: ${screen.width + margin * 2}px; height: ${screen.height + margin * 2}px;`
          + ` transform: translate(${screen.x - screenX - margin}px, ${screen.y - screenY - margin}px);`
        : 'inset: 0;';
      const image = source ? `url("${source.url}")` : 'none';
      next = `${box} background: center / cover no-repeat ${image}; ${opacity}`;
    }
    next += ` filter: ${filters(blur)};`;
    if (next === layout) return;
    layout = next;
    picture.style.cssText = next;
  }

  function syncTracking() {
    const tracking = SCREEN_SOURCES.has(config.source) && (payload?.screens?.length ?? 0) > 0;
    if (tracking && trackTimer === null) {
      trackTimer = setInterval(() => {
        if (!document.hidden) layoutPicture();
      }, TRACK_MS);
    } else if (!tracking && trackTimer !== null) {
      clearInterval(trackTimer);
      trackTimer = null;
    }
  }

  const mainSurface = () => [...document.querySelectorAll('[data-app-shell-main-surface]')]
    .find(node => node.getBoundingClientRect().width > 0) ?? null;

  function visibleRect(node) {
    if (!node?.isConnected || node.closest('[hidden], [inert], [aria-hidden="true"]')) return null;
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= innerWidth || rect.top >= innerHeight) return null;
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
    for (let current = node; current && current !== document.body; current = current.parentElement) {
      if (Number.parseFloat(getComputedStyle(current).opacity) <= 0.01) return null;
    }
    return rect;
  }

  function intersectRect(a, b) {
    const left = Math.max(a.left, b.left);
    const top = Math.max(a.top, b.top);
    const right = Math.min(a.right, b.right);
    const bottom = Math.min(a.bottom, b.bottom);
    if (right <= left || bottom <= top) return null;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function pruneNestedRects(rects) {
    const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const clipped = rects.map(rect => intersectRect(rect, viewport)).filter(Boolean);
    return clipped.filter((rect, index) => !clipped.some((other, otherIndex) =>
      otherIndex !== index
      && other.left <= rect.left + 0.5
      && other.top <= rect.top + 0.5
      && other.right >= rect.right - 0.5
      && other.bottom >= rect.bottom - 0.5
      && (otherIndex < index
        || other.left < rect.left - 0.5
        || other.top < rect.top - 0.5
        || other.right > rect.right + 0.5
        || other.bottom > rect.bottom + 0.5)
    ));
  }

  function shieldRadius(rect, surface, surfaceRect) {
    if (!surface || !surfaceRect) return '0px';
    const surfaceStyle = getComputedStyle(surface);
    const top = Math.abs(rect.top - surfaceRect.top) < 2;
    const right = Math.abs(rect.right - surfaceRect.right) < 2;
    const bottom = Math.abs(rect.bottom - surfaceRect.bottom) < 2;
    const left = Math.abs(rect.left - surfaceRect.left) < 2;
    return [
      top && left ? surfaceStyle.borderTopLeftRadius : '0px',
      top && right ? surfaceStyle.borderTopRightRadius : '0px',
      bottom && right ? surfaceStyle.borderBottomRightRadius : '0px',
      bottom && left ? surfaceStyle.borderBottomLeftRadius : '0px'
    ].join(' ');
  }

  function clearBrowserRegions() {
    for (const node of browserRegions) node.removeAttribute(BROWSER_REGION);
    browserRegions.clear();
    shields.replaceChildren();
    if (browserObserved.size) {
      browserResizeObserver.disconnect();
      browserObserved.clear();
    }
    if (browserStyleTargets.size) {
      browserStyleObserver.disconnect();
      browserStyleTargets.clear();
    }
  }

  // Browser panels and embedded webviews must stay on the native solid surface, even when dimmed or animated.
  function syncBrowserRegions() {
    if (disposed || !root.hasAttribute(ATTRIBUTE)) {
      clearBrowserRegions();
      return;
    }
    const surface = mainSurface();
    const surfaceRect = surface?.getBoundingClientRect() ?? null;
    const nextRegions = new Set();
    const nextObserved = new Set();
    const nextStyleTargets = new Set();
    const rects = [];
    if (surface) nextObserved.add(surface);
    for (const host of document.querySelectorAll(BROWSER_HOST_ROOT)) nextStyleTargets.add(host);

    const addRegion = node => {
      const rect = visibleRect(node);
      if (!rect) return null;
      nextRegions.add(node);
      nextObserved.add(node);
      rects.push(rect);
      return rect;
    };

    let hasRightPanelBrowser = false;
    let hasMainPanelBrowser = false;
    let rightPanelRect = null;
    for (const node of document.querySelectorAll(BROWSER_CONTENT)) {
      const rect = visibleRect(node);
      if (!rect) continue;
      const rightPanel = node.closest('aside[data-app-shell-focus-area="right-panel"]');
      if (rightPanel) {
        const panelRect = addRegion(rightPanel);
        if (!panelRect) continue;
        hasRightPanelBrowser = true;
        rightPanelRect = panelRect;
        nextStyleTargets.add(rightPanel);
      } else {
        rects.push(rect);
        if (node.closest('[data-app-shell-focus-area="main"]')) hasMainPanelBrowser = true;
      }
      nextRegions.add(node);
      nextObserved.add(node);
      const panelNode = node.closest('[role="tabpanel"][data-app-shell-tab-panel-controller]');
      if (panelNode && visibleRect(panelNode)) {
        nextRegions.add(panelNode);
        nextObserved.add(panelNode);
      }
    }

    for (const node of document.querySelectorAll(BROWSER_WEBVIEW)) {
      if (node.tagName === 'WEBVIEW' && node.closest('[data-browser-sidebar-webview]')) continue;
      const rect = visibleRect(node);
      if (!rect) continue;
      nextObserved.add(node);
      const focusArea = node.getAttribute('data-app-shell-focus-area');
      const isRightPanelWebview = focusArea === 'right-panel';
      if (isRightPanelWebview) hasRightPanelBrowser = true;
      else if (focusArea === 'main') hasMainPanelBrowser = true;
      const clipBox = (isRightPanelWebview && rightPanelRect)
        || (node.closest('[data-browser-host-root]') ? surfaceRect : null);
      const box = clipBox ? intersectRect(rect, clipBox) : rect;
      if (box) rects.push(box);
    }

    if (hasRightPanelBrowser) {
      const scope = surface ?? document;
      for (const node of scope.querySelectorAll('[data-app-shell-focus-area="right-panel"]')) {
        if (addRegion(node) && node.tagName === 'ASIDE') nextStyleTargets.add(node);
      }
    }
    if (hasMainPanelBrowser) {
      const scope = surface ?? document;
      for (const node of scope.querySelectorAll('[data-app-shell-main-titlebar] [data-app-shell-focus-area="main"]')) {
        addRegion(node);
      }
    }

    let removedRegion = false;
    for (const node of browserRegions) {
      if (!nextRegions.has(node)) {
        node.removeAttribute(BROWSER_REGION);
        removedRegion = true;
      }
    }
    for (const node of nextRegions) {
      if (!node.hasAttribute(BROWSER_REGION)) node.setAttribute(BROWSER_REGION, '');
    }
    browserRegions = nextRegions;

    if (browserRegions.size) {
      for (const node of document.querySelectorAll(`[${PAGE_LAYER}]`)) {
        if (node.closest(`[${BROWSER_REGION}]`) || node.querySelector(`[${BROWSER_REGION}]`)) {
          node.removeAttribute(PAGE_LAYER);
        }
      }
    }

    const boxes = pruneNestedRects(rects);
    while (shields.children.length > boxes.length) shields.lastChild.remove();
    while (shields.children.length < boxes.length) shields.append(element('ringside-backdrop-shield'));
    for (const [index, box] of boxes.entries()) {
      const node = shields.children[index];
      const nextStyle = `left: ${box.left}px; top: ${box.top}px; width: ${box.width}px; height: ${box.height}px;`
        + ` border-radius: ${shieldRadius(box, surface, surfaceRect)};`;
      if (node.style.cssText !== nextStyle) node.style.cssText = nextStyle;
    }

    const sameSet = (a, b) => a.size === b.size && [...a].every(item => b.has(item));
    if (!sameSet(browserObserved, nextObserved)) {
      browserResizeObserver.disconnect();
      browserObserved = nextObserved;
      for (const node of browserObserved) browserResizeObserver.observe(node);
    }
    if (!sameSet(browserStyleTargets, nextStyleTargets)) {
      browserStyleObserver.disconnect();
      browserStyleTargets = nextStyleTargets;
      for (const node of browserStyleTargets) {
        const isHostRoot = node.matches(BROWSER_HOST_ROOT);
        browserStyleObserver.observe(node, {
          subtree: isHostRoot,
          childList: isHostRoot,
          attributes: true,
          attributeFilter: ['style', 'class', 'data-app-shell-focus-area']
        });
      }
    }
    if (removedRegion) scheduleSweep();
  }

  function scheduleBrowserSync() {
    if (disposed || browserSyncFrame !== null) return;
    browserSyncFrame = requestAnimationFrame(() => {
      browserSyncFrame = null;
      syncBrowserRegions();
    });
  }

  // Every page paints its own full-size layer. Square corners and no border tell it from a card.
  function isPageLayer(node, area) {
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    return style.backgroundColor !== 'rgba(0, 0, 0, 0)'
      && style.borderRadius === '0px'
      && style.borderTopWidth === '0px'
      && rect.width >= area.width * 0.4
      && rect.height >= area.height * 0.6
      && !node.closest(UNTOUCHED)
      && !node.querySelector(`[${BROWSER_REGION}]`);
  }

  function sweepPageLayers() {
    sweepTimer = null;
    lastSweep = performance.now();
    if (disposed || !root.hasAttribute(ATTRIBUTE)) return;
    syncBrowserRegions();
    const surface = mainSurface();
    if (!surface) return;
    const area = surface.getBoundingClientRect();
    for (const share of SWEEP_POINTS) {
      for (const node of document.elementsFromPoint(area.x + area.width * share, area.y + area.height / 2)) {
        if (node !== surface && surface.contains(node) && !node.hasAttribute(PAGE_LAYER) && isPageLayer(node, area)) {
          node.setAttribute(PAGE_LAYER, '');
        }
      }
    }
  }

  // Observer callbacks run before the next paint, so sweeping at once beats the first frame.
  function scheduleSweep() {
    if (disposed || sweepTimer !== null) return;
    const wait = lastSweep + SWEEP_MS - performance.now();
    if (wait <= 0) sweepPageLayers();
    else sweepTimer = setTimeout(sweepPageLayers, wait);
  }

  function renderBackdrop() {
    const { source } = config;
    const screen = currentScreen();
    const active = source === 'glass' || hasImage() || (source === 'wallpaper' && images.has(screen?.image));
    if (active) root.setAttribute(ATTRIBUTE, source);
    else root.removeAttribute(ATTRIBUTE);
    backdrop.hidden = !active;
    // Over live glass the base is only a light veil; once Codex drops the glass the CSS makes it solid.
    base.style.opacity = String(source === 'glass' ? 1 - config.transparency / 100 : GLASS_FLOOR);
    layoutPicture();
    syncTracking();
    syncBrowserRegions();
    scheduleSweep();
  }

  function hintText() {
    if (loading) return '正在切换图片…';
    if (payload?.error) return payload.error;
    if (config.source !== 'glass' && config.source !== 'default' && config.transparency >= INVISIBLE_TRANSPARENCY) {
      return `透明度 ${config.transparency}%，图片几乎看不见，把滑块往回拉`;
    }
    if (config.source === 'glass') {
      return hasNativeGlass()
        ? '实时透出桌面和其他窗口'
        : '窗口失焦或过大，系统毛玻璃已暂停，暂用模糊壁纸代替';
    }
    if (config.source === 'wallpaper') return '显示桌面壁纸，看不到其他窗口';
    if (cropping) return '拖动方框选择保留的区域';
    return editingImage ? '拖动预览调整位置，滚轮缩放' : '';
  }

  function showImageEditor(open) {
    if (open) overviewScroll = appearance.scrollTop;
    else {
      flush();
      cropping = false;
      cropDraft = null;
    }
    editingImage = open;
    renderPanel();
    appearance.scrollTop = open ? 0 : overviewScroll;
    (open ? back : editImage).focus({ preventScroll: true });
  }

  function renderFrame() {
    const width = Math.min(imageControls.clientWidth, FRAME_MAX[0], FRAME_MAX[1] * innerWidth / innerHeight);
    const height = width * innerHeight / innerWidth;
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    cropBox.hidden = !cropping;
    if (cropping) {
      const original = images.get(payload.image);
      const area = cropArea(original, width, height);
      framePicture.style.cssText = `left: ${area.left}px; top: ${area.top}px; width: ${area.width}px; height: ${area.height}px;`
        + ` background: center / 100% 100% no-repeat url("${original.url}");`;
      Object.assign(cropBox.style, {
        left: `${area.left + cropDraft.x * area.width}px`,
        top: `${area.top + cropDraft.y * area.height}px`,
        width: `${cropDraft.w * area.width}px`,
        height: `${cropDraft.h * area.height}px`
      });
      return;
    }
    const source = editedImage();
    const ratio = width / innerWidth;
    const spot = placement(source, windowBox());
    framePicture.style.cssText = `inset: 0; ${backgroundOf(source, { ...spot, width: spot.width * ratio, height: spot.height * ratio })}`
      + ` filter: ${filters(config.blur * ratio)};`;
  }

  function getEffortSettings() {
    const { effortMin = 'low', effortMax = 'xhigh', effortJudge = '', modelMin = '', modelMax = '' } = config;
    const prefs = { effortMin, effortMax, effortJudge, modelMin, modelMax,
      autoModel: config.autoModel === true, autoSpeed: config.autoSpeed === true };
    for (const { key, fallback } of modelFields) prefs[key] = config[key] ?? fallback;
    for (const { key } of speedChecks) prefs[key] = config[key] === true;
    return prefs;
  }

  function renderJudgeOptions() {
    resetOptions(judge.select, new Option('本机规则', ''));
    if (!judgeModels.size) return;

    const group = document.createElement('optgroup');
    group.label = '提交前发送草稿，消耗额外额度';
    if (CUSTOM_SELECT) group.append(element('', group.label, 'legend'));
    const recommended = 'gpt-6-luna';
    if (judgeModels.has(recommended)) {
      const option = new Option(CUSTOM_SELECT ? 'GPT-6 Luna' : 'GPT-6 Luna（推荐）', recommended);
      option.dataset.recommended = '';
      option.setAttribute('aria-label', 'GPT-6 Luna（推荐）');
      group.append(option);
    }
    for (const id of judgeModels) {
      if (id !== recommended) group.append(new Option(effortModels.get(id), id));
    }
    judge.select.append(group);
  }

  function setEffortModels(models) {
    const next = new Map();
    const judges = new Set();
    for (const item of Array.isArray(models) ? models : []) {
      if (!isRingsideModelId(item?.id)) continue;
      const name = typeof item.label === 'string' ? item.label.trim() : '';
      next.set(item.id, name || item.id);
      if (item.canJudge !== false) judges.add(item.id);
      else judges.delete(item.id);
    }
    if (next.size === effortModels.size && [...next].every(([id, label]) =>
      effortModels.get(id) === label && judgeModels.has(id) === judges.has(id))) return;
    if (judges.has(activeJudge) !== judgeModels.has(activeJudge)) {
      // Discard draft work on logout, even if the next account offers the same model.
      if (!judges.has(activeJudge)) window.__ringsideAutoEffort?.resetJudgments();
      effortMessage = '';
    }
    effortModels = next;
    judgeModels = judges;
    renderJudgeOptions();
    for (const { select } of [modelFloor, modelCeiling]) {
      resetOptions(select, new Option('不限', ''));
      for (const id of modelOrder) {
        if (next.has(id)) select.add(new Option(next.get(id), id));
      }
    }
    for (const { select } of modelFields) {
      resetOptions(select);
      for (const [id, label] of next) select.add(new Option(label, id));
    }
    if (!panel.hidden) renderPanel();
  }

  // Use the live composer's own choices, even with automatic effort off.
  let quickPickerOptions = new Map();
  function setQuickPickerOptions(rows) {
    const next = new Map(rows.filter(row => isRingsideModelId(row.model)).map(row => [row.model, row.label]));
    if (next.size === quickPickerOptions.size && [...next].every(([id, name]) => quickPickerOptions.get(id) === name)) return;
    quickPickerOptions = next;
    for (const select of quickModelFields) {
      resetOptions(select, new Option('自动', ''), ...[...next].map(([id, name]) => new Option(name, id)));
    }
    if (!panel.hidden) renderQuickModels();
  }

  function renderQuickModels() {
    const pair = getQuickPickerModels();
    quickModels.hidden = config.quickPickerLayout === 'minimal';
    let missing = false;
    for (const [index, select] of quickModelFields.entries()) {
      if (showModel(select, pair[index], quickPickerOptions)) missing = true;
      select.disabled = !quickPickerOptions.size && !pair[index];
    }
    const hint = missing ? '固定模型暂不可用，恢复后会自动回到原位。'
      : !quickPickerOptions.size ? '进入对话后可固定常用模型。' : '';
    quickModelHint.hidden = !hint;
    if (quickModelHint.textContent !== hint) quickModelHint.textContent = hint;
  }

  function showModel(select, id, available = effortModels) {
    const missing = id && !available.has(id);
    const placeholder = select.querySelector('option:disabled');
    if (placeholder && placeholder.value !== id) placeholder.remove();
    if (missing && placeholder?.value !== id) {
      const option = new Option(id + '（暂不可用）', id);
      option.disabled = true;
      option.hidden = true;
      select.add(option);
    }
    select.value = id;
    return missing;
  }

  function renderModelOptions(prefs) {
    const { modelMin, modelMax } = prefs;
    showModel(modelFloor.select, modelMin);
    showModel(modelCeiling.select, modelMax);
    // Mirror the same ordered candidates as the picker without rewriting any preference.
    const changes = new Map();
    for (const { key, label, select } of modelFields) {
      const preferred = prefs[key];
      showModel(select, preferred);
      const candidates = typeof ringsideModelCandidates === 'function'
        ? ringsideModelCandidates(preferred, modelMin, modelMax) : [preferred];
      const target = candidates.find(id => effortModels.has(id));
      if (target === preferred) continue;
      if (!changes.has(target)) changes.set(target, []);
      changes.get(target).push(label);
    }
    const preview = [...changes].map(([id, labels]) =>
      labels.join('、') + (id ? '预计使用 ' + effortModels.get(id) : '保留当前模型') + '。').join('');
    modelPreview.hidden = !preview;
    if (modelPreview.textContent !== preview) modelPreview.textContent = preview;
  }

  function renderEffortSettings() {
    const enabled = config.autoEffort === true;
    const prefs = getEffortSettings();
    const { effortMin, effortMax, effortJudge, autoModel, autoSpeed } = prefs;
    effortSwitch.setAttribute('aria-checked', String(enabled));
    minimum.select.disabled = maximum.select.disabled = !enabled;
    judge.wrapper.hidden = !enabled;
    let hint = '只判断首次提问，手动选择优先。';
    if (enabled) {
      if (effortMax === 'ultra') hint += 'Ultra 可调用子代理并行处理。';
      else if (effortMax === 'max') hint += 'Max 适合深入解决单个难题。';
    } else if (autoSpeed && (prefs.allowFast || prefs.allowUltrafast)) {
      hint += '重新开启会恢复' + (autoModel ? '跨模型选择和' : '') + '加速，可能消耗更多额度。';
    } else if (autoModel) hint += '重新开启会恢复跨模型选择。';
    else hint += '开启后还可按难度选择模型和速度。';
    if (effortHint.textContent !== hint) effortHint.textContent = hint;
    // Remind users about a saved model before they re-enable the switch.
    effortWarning.hidden = !enabled && !effortJudge;
    const savedModel = !enabled && effortJudge;
    effortSwitch.setAttribute('aria-describedby', savedModel ? effortHint.id + ' ' + effortWarning.id : effortHint.id);
    const warning = savedModel
      ? '开启后，提交前会将草稿发给 ' + (effortModels.get(effortJudge) || effortJudge) + '，消耗额外额度。'
      : effortJudge ? '提交前会向判断模型发送首条草稿，消耗额外额度。'
        : '选用模型会在提交前发送首条草稿，消耗额外额度。';
    if (effortWarning.textContent !== warning) effortWarning.textContent = warning;
    if (!enabled) scaleDrag = null;
    if (!scaleDrag) {
      minimum.select.value = effortMin;
      maximum.select.value = effortMax;
    }
    renderScale(enabled);
    const missing = showModel(judge.select, effortJudge, judgeModels);
    const fallback = missing ? '所选模型暂不可用，使用本机规则。' : !judgeModels.size ? '暂未获取到可用的判断模型。' : '';
    const message = (effortJudge && effortMessage) || fallback;
    effortStatus.hidden = !enabled || !message;
    if (effortStatus.textContent !== message) effortStatus.textContent = message;

    modelSection.hidden = speedSection.hidden = !enabled;
    modelSwitch.setAttribute('aria-checked', String(autoModel));
    speedSwitch.setAttribute('aria-checked', String(autoSpeed));
    modelOptions.hidden = !enabled || !autoModel;
    speedOptions.hidden = !enabled || !autoSpeed;
    if (!modelOptions.hidden) renderModelOptions(prefs);
    for (const { input, key } of speedChecks) input.checked = prefs[key];
  }

  function renderPanel() {
    const { source } = config;
    const imageReady = hasImage();
    if (!imageReady) {
      editingImage = cropping = false;
      cropDraft = null;
    }
    back.hidden = !editingImage && !returnToUsage;
    brand.hidden = !back.hidden;
    back.title = editingImage ? '返回外观与布局' : '返回用量面板';
    back.setAttribute('aria-label', back.title);
    tabs.hidden = editingImage;
    editorTitle.hidden = !editingImage;
    visualOptions.hidden = quickSettings.hidden = sidebarSettings.hidden = editingImage;
    appearance.toggleAttribute('data-editing-image', editingImage);
    panelNotice.hidden = !notice;
    if (panelNotice.textContent !== (notice ?? '')) panelNotice.textContent = notice ?? '';
    themeControls.hidden = theme === null;
    quickSwitch.setAttribute('aria-checked', String(config.quickPicker !== false));
    compactOptions.hidden = config.quickPicker === false;
    const layout = config.quickPickerLayout ?? 'effort';
    for (const [name, node] of quickLayouts.buttons) node.setAttribute('aria-checked', String(name === layout));
    renderQuickModels();
    throughputSwitch.setAttribute('aria-checked', String(config.throughput === true));
    compactSwitch.setAttribute('aria-checked', String(config.compactModelButton !== false));
    for (const [name, node] of themes.buttons) node.setAttribute('aria-checked', String(name === theme));
    for (const [name, node] of sources.buttons) node.setAttribute('aria-checked', String(name === source));
    for (const [mode, node] of taskModes.buttons) {
      node.setAttribute('aria-checked', String(mode === (config.taskTabs?.mode ?? 'active')));
    }
    const forecastOn = config.resetForecast !== false;
    forecastSwitch.setAttribute('aria-checked', String(forecastOn));
    forecastOptions.hidden = !forecastOn;
    forecastThresholdField.update(config.resetForecastThreshold ?? 40);
    renderEffortSettings();
    pickMissingImage.hidden = source !== 'image' || imageReady;
    editImage.hidden = !imageReady;
    if (imageReady && !editingImage) {
      editImage.style.backgroundImage = `url("${editedImage().url}")`;
      const summary = `${layouts.buttons.get(config.layout)?.textContent ?? ''} · ${config.zoom}%`;
      if (imageSummary.textContent !== summary) imageSummary.textContent = summary;
    }
    imageControls.hidden = !editingImage;
    effectControls.hidden = cropping || (!editingImage && !SCREEN_SOURCES.has(source));
    for (const [name, node] of layouts.buttons) node.setAttribute('aria-checked', String(name === config.layout));
    for (const item of fields) item.update(config[item.name]);
    editActions.hidden = cropping;
    cropActions.hidden = !cropping;
    layouts.group.hidden = cropping;
    zoomField.wrapper.hidden = cropping;
    xField.wrapper.hidden = cropping;
    yField.wrapper.hidden = cropping;
    tone.hidden = !editingImage || cropping;
    blurField.wrapper.hidden = source === 'glass';
    hint.textContent = hintText();
    hint.hidden = !hint.textContent;
    if (editingImage) renderFrame();
    positionPanel();
  }

  function setTaskTabs(taskTabs) {
    adjust({ taskTabs });
    flush();
  }

  function render() {
    window.__codexRingsideCard?.configureForecast?.(config.resetForecast !== false, config.resetForecastThreshold ?? 40);
    window.__ringsideTaskTabs?.configure(config.taskTabs);
    window.__ringsideQuickPicker?.configure(config.quickPicker !== false, config.compactModelButton !== false,
      config.quickPickerLayout ?? 'effort', getQuickPickerModels());
    window.__ringsideMeter?.configure(showThroughput());
    const nextJudge = config.autoEffort === true ? config.effortJudge ?? '' : '';
    if (activeJudge !== nextJudge) effortMessage = '';
    activeJudge = nextJudge;
    window.__ringsideAutoEffort?.configure(config.autoEffort === true, getEffortSettings());
    renderBackdrop();
    if (!panel.hidden) renderPanel();
  }

  function positionPanel() {
    if (panel.hidden || !anchor?.isConnected) return;
    const rect = anchor.getBoundingClientRect();
    panel.style.left = `${Math.max(8, Math.min(rect.right + 12, innerWidth - panel.offsetWidth - 8))}px`;
    panel.style.top = `${Math.max(8, Math.min(rect.bottom - panel.offsetHeight, innerHeight - panel.offsetHeight - 8))}px`;
  }

  function notify(message) {
    loading = false;
    notice = message;
    unreadNotice = panel.hidden && Boolean(message);
    if (!panel.hidden) renderPanel();
  }

  function post(changes) {
    notice = null;
    panelNotice.hidden = true;
    unreadNotice = false;
    if (typeof window.__codexRingsideSend !== 'function') {
      notify('后台任务未连接');
      return;
    }
    window.__codexRingsideSend(JSON.stringify(changes));
  }

  function cancelPending() {
    clearTimeout(sendTimer);
    sendTimer = null;
    pending = null;
  }

  function flush() {
    const changes = pending;
    cancelPending();
    if (changes) post(changes);
  }

  // Edits preview at once. A new source waits for the agent, which has to load its image first.
  function adjust(changes) {
    config = { ...config, ...changes };
    pending = { ...pending, ...changes };
    render();
    clearTimeout(sendTimer);
    sendTimer = setTimeout(flush, SEND_DELAY_MS);
  }

  // Codex's own settings helpers, taken from the module it already loaded. A new connect-app-host
  // port would replace the one the app runs on. Export names change per build, so match on content,
  // and a build where the match is not exact simply shows no control.
  async function loadThemeAccess() {
    const script = document.querySelector('script[src*="/app-shared-"], link[href*="/app-shared-"]');
    if (!script) return null;
    const shared = await import(script.src || script.href);
    const source = helper => {
      try {
        return Function.prototype.toString.call(helper);
      } catch {
        return '';
      }
    };
    const helpers = call => Object.values(shared).filter(helper => typeof helper === 'function'
      && source(helper).includes('Settings are unavailable') && source(helper).includes(call));
    const reads = helpers('.read(');
    const writes = helpers('.write(');
    if (reads.length !== 1 || writes.length !== 1) return null;
    return { read: () => reads[0](THEME_SETTING), write: mode => writes[0](THEME_SETTING, mode) };
  }

  async function refreshTheme() {
    themeAccess ??= loadThemeAccess().catch(() => null);
    const access = await themeAccess;
    const mode = await access?.read().catch(() => null);
    theme = THEMES.some(([name]) => name === mode) ? mode : null;
    if (!panel.hidden) renderPanel();
  }

  async function chooseTheme(mode) {
    const previous = theme;
    theme = mode;
    notice = null;
    renderPanel();
    try {
      await (await themeAccess).write(mode);
    } catch {
      theme = previous;
      notify('无法切换外观模式');
    }
  }

  function chooseSource(source) {
    setCropping(false);
    if (source === 'image' && !config.image) {
      fileInput.click();
      return;
    }
    uploadSerial++;
    loading = false;
    flush();
    post({ source });
  }

  function bytesToBase64(bytes) {
    const step = 0x8000;
    const parts = [];
    for (let i = 0; i < bytes.length; i += step) {
      parts.push(String.fromCharCode(...bytes.subarray(i, i + step)));
    }
    return btoa(parts.join(''));
  }

  async function prepareUploadFile(file) {
    if (file.size <= MAX_RAW_UPLOAD) {
      return { name: file.name || 'image', bytes: new Uint8Array(await file.arrayBuffer()) };
    }
    try {
      const bitmap = await createImageBitmap(file);
      const longest = Math.max(bitmap.width, bitmap.height);
      const scale = longest > MAX_EDGE ? MAX_EDGE / longest : 1;
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = new OffscreenCanvas(width, height);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
      const base = (file.name || 'image').replace(/\.[^.]+$/, '');
      return { name: `${base}.jpg`, bytes: new Uint8Array(await blob.arrayBuffer()) };
    } catch (error) {
      if (file.size <= MAX_UPLOAD_BYTES) {
        return { name: file.name || 'image', bytes: new Uint8Array(await file.arrayBuffer()) };
      }
      throw error;
    }
  }

  // Reads the chosen File inside the renderer, which holds the macOS NSOpenPanel
  // sandbox grant, and streams chunks to the agent so TCC never blocks the file.
  async function onFileChosen() {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    if (typeof window.__codexRingsideSend !== 'function') {
      notify('后台任务未连接');
      return;
    }
    const serial = ++uploadSerial;
    setCropping(false);
    flush();
    loading = true;
    notice = null;
    unreadNotice = false;
    if (!panel.hidden) renderPanel();
    let prepared;
    try {
      prepared = await prepareUploadFile(file);
    } catch {
      if (serial === uploadSerial) {
        notify(file.size > MAX_UPLOAD_BYTES ? '图片文件过大，请选择 64 MB 以内的图片' : '无法读取所选图片');
      }
      return;
    }
    if (disposed || serial !== uploadSerial) return;
    if (prepared.bytes.length === 0) {
      notify('无法读取所选图片');
      return;
    }
    const id = `${Date.now()}-${serial}`;
    const total = Math.ceil(prepared.bytes.length / UPLOAD_CHUNK_BYTES);
    for (let index = 0; index < total; index++) {
      const slice = prepared.bytes.subarray(index * UPLOAD_CHUNK_BYTES, (index + 1) * UPLOAD_CHUNK_BYTES);
      window.__codexRingsideSend(JSON.stringify({
        upload: {
          id,
          name: prepared.name,
          index,
          chunk: bytesToBase64(slice),
          done: index === total - 1
        }
      }));
    }
  }

  function cropArea(original, width, height) {
    // Leave room for the handles when the selection reaches the image edges.
    const inset = Math.min(7, width / 4, height / 4);
    const scale = Math.min((width - 2 * inset) / original.width, (height - 2 * inset) / original.height);
    const shownWidth = original.width * scale;
    const shownHeight = original.height * scale;
    return { left: (width - shownWidth) / 2, top: (height - shownHeight) / 2, width: shownWidth, height: shownHeight };
  }

  function setCropping(next) {
    const restoreFocus = cropping && !next && editingImage;
    cropping = next;
    cropDraft = next ? (config.crop ?? { x: 0, y: 0, w: 1, h: 1 }) : null;
    if (!panel.hidden) renderPanel();
    if (restoreFocus) cropButton.focus({ preventScroll: true });
  }

  function startCrop() {
    if (hasImage()) setCropping(true);
  }

  function finishCrop(crop) {
    setCropping(false);
    adjust({ crop });
  }

  // The largest window-shaped area, so 铺满 shows exactly what was framed.
  function matchWindow() {
    const original = images.get(payload.image);
    const pictureRatio = original.width / original.height;
    const windowRatio = innerWidth / innerHeight;
    const w = windowRatio < pictureRatio ? windowRatio / pictureRatio : 1;
    const h = windowRatio < pictureRatio ? 1 : pictureRatio / windowRatio;
    cropDraft = { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
    renderPanel();
  }

  function dragCrop(dx, dy) {
    const { handle, start, area } = drag;
    const moveX = dx / area.width;
    const moveY = dy / area.height;
    if (handle === 'move') {
      cropDraft = { ...start, x: clamp(start.x + moveX, 0, 1 - start.w), y: clamp(start.y + moveY, 0, 1 - start.h) };
      return;
    }
    const right = start.x + start.w;
    const bottom = start.y + start.h;
    const left = handle.includes('w') ? clamp(start.x + moveX, 0, right - MIN_CROP) : start.x;
    const top = handle.includes('n') ? clamp(start.y + moveY, 0, bottom - MIN_CROP) : start.y;
    const nextRight = handle.includes('e') ? clamp(right + moveX, left + MIN_CROP, 1) : right;
    const nextBottom = handle.includes('s') ? clamp(bottom + moveY, top + MIN_CROP, 1) : bottom;
    cropDraft = { x: left, y: top, w: nextRight - left, h: nextBottom - top };
  }

  // background-position is a share of the free space, so the pixels dragged are divided by that space.
  function dragPan(dx, dy) {
    const { start, spot, ratio } = drag;
    const freeX = (innerWidth - spot.width) * ratio;
    const freeY = (innerHeight - spot.height) * ratio;
    adjust({
      x: Math.abs(freeX) < 1 ? start.x : Math.round(clamp(start.x + dx / freeX * 100, 0, 100)),
      y: Math.abs(freeY) < 1 ? start.y : Math.round(clamp(start.y + dy / freeY * 100, 0, 100))
    });
  }

  function onFramePointerDown(event) {
    if (!hasImage()) return;
    const origin = { pointerX: event.clientX, pointerY: event.clientY };
    if (cropping) {
      const handle = event.target.dataset?.handle;
      if (!handle) return;
      drag = { ...origin, handle, start: cropDraft, area: cropArea(images.get(payload.image), frame.clientWidth, frame.clientHeight) };
    } else {
      drag = { ...origin, start: { x: config.x, y: config.y }, spot: placement(editedImage(), windowBox()), ratio: frame.clientWidth / innerWidth };
    }
    frame.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function onFramePointerMove(event) {
    if (!drag) return;
    const dx = event.clientX - drag.pointerX;
    const dy = event.clientY - drag.pointerY;
    if (!cropping) {
      dragPan(dx, dy);
      return;
    }
    dragCrop(dx, dy);
    renderFrame();
  }

  function onFrameWheel(event) {
    if (cropping || !hasImage()) return;
    event.preventDefault();
    adjust({ zoom: Math.round(clamp(config.zoom * (1 - event.deltaY / 500), ZOOM_RANGE[0], ZOOM_RANGE[1])) });
  }

  function closePanel({ returnFocus = false } = {}) {
    if (panel.hidden) return;
    editingImage = false;
    returnToUsage = null;
    scaleDrag = null;
    flush();
    setCropping(false);
    if (returnFocus) anchor?.focus();
    panel.hidden = true;
  }

  function openPanel(target, section = lastPage ?? (config.autoEffort ? 'new' : 'appearance'), onBack) {
    panel.toggleAttribute('data-task-settings', section === 'tasks');
    returnToUsage = onBack;
    anchor = target;
    if (!unreadNotice) notice = null;
    unreadNotice = false;
    const page = pages.has(section) ? section : 'appearance';
    selectPage(page, false);
    panel.hidden = false;
    pages.get(page).body.scrollTop = 0;
    renderPanel();
    refreshTheme();
    const first = page === 'new' ? effortSwitch : sources.buttons.get(config.source);
    first?.focus({ preventScroll: true });
  }

  function place() {
    if (disposed || !document.body) return;
    if (!style.isConnected) (document.head ?? root).appendChild(style);
    if (!backdrop.isConnected) document.body.appendChild(backdrop);
    if (!panel.isConnected) document.body.appendChild(panel);
    watchNativeBackdrop();
    render();
  }

  const onPointerDown = event => {
    if (!panel.contains(event.target) && !event.composedPath().includes(anchor)) closePanel();
  };
  const onKeyDown = event => {
    if (event.key !== 'Escape' || panel.hidden) return;
    // The open native picker handles the first Escape and restores focus.
    if (CUSTOM_SELECT && panel.querySelector('select:open')) return;
    if (cropping && !appearance.hidden) setCropping(false);
    else if (editingImage) showImageEditor(false);
    else closePanel({ returnFocus: true });
  };
  const onResize = () => {
    layoutPicture();
    scheduleBrowserSync();
    scheduleSweep();
    if (!panel.hidden) renderPanel();
  };
  const endDrag = () => {
    drag = null;
  };
  // Recent macOS builds change the native backdrop's inline opacity instead of the root class.
  function renderNativeGlass() {
    backdrop.toggleAttribute(OPAQUE, !hasNativeGlass());
    if (!panel.hidden) renderPanel();
  }
  const opaqueObserver = new MutationObserver(renderNativeGlass);
  const browserResizeObserver = new ResizeObserver(scheduleBrowserSync);
  const browserStyleObserver = new MutationObserver(scheduleBrowserSync);
  function watchNativeBackdrop() {
    const next = document.querySelector(MAC_BACKDROP);
    if (next === nativeBackdrop) return;
    nativeBackdrop = next;
    opaqueObserver.disconnect();
    opaqueObserver.observe(root, { attributes: true, attributeFilter: ['class'] });
    if (nativeBackdrop) opaqueObserver.observe(nativeBackdrop, { attributes: true, attributeFilter: ['style'] });
    renderNativeGlass();
  }
  const pageObserver = new MutationObserver(records => {
    const external = records.filter(({ target }) => !backdrop.contains(target) && !panel.contains(target));
    if (!external.length) return;
    if (external.some(({ target }) => target === document.body || target === root)) watchNativeBackdrop();
    scheduleBrowserSync();
    scheduleSweep();
  });

  fileInput.addEventListener('change', onFileChosen);
  frame.addEventListener('pointerdown', onFramePointerDown);
  frame.addEventListener('pointermove', onFramePointerMove);
  frame.addEventListener('pointerup', endDrag);
  frame.addEventListener('pointercancel', endDrag);
  frame.addEventListener('wheel', onFrameWheel, { passive: false });
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);
  pageObserver.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden', 'inert', 'hidden'] });

  window[KEY] = {
    version: VERSION,
    place,
    notify,
    getTaskTabs: () => config.taskTabs,
    getResetForecast: () => config.resetForecast !== false,
    getResetForecastThreshold: () => config.resetForecastThreshold ?? 40,
    getThroughput: showThroughput,
    getQuickPicker: () => config.quickPicker !== false,
    getQuickPickerLayout: () => config.quickPickerLayout ?? 'effort',
    getQuickPickerModels,
    setQuickPickerOptions,
    getCompactModelButton: () => config.compactModelButton !== false,
    setTaskTabs,
    getAutoEffort: () => config.autoEffort === true,
    getEffortSettings,
    setEffortModels,
    hasEffortModel: id => judgeModels.has(id),
    setEffortStatus(text) {
      effortMessage = activeJudge && typeof text === 'string' ? text : '';
      if (!panel.hidden) renderPanel();
    },
    togglePanel(target, section, onBack) {
      if (!panel.hidden) return closePanel({ returnFocus: true });
      openPanel(target, section, onBack);
      if (section === 'tasks') taskModes.buttons.get(config.taskTabs?.mode ?? 'active')?.focus();
      if (section === 'forecast') {
        forecastSwitch.scrollIntoView?.({ block: 'nearest' });
        forecastSwitch.focus();
      }
    },
    state() {
      return { key: payload?.key ?? null, images: [...images.keys()] };
    },
    async addImage(id, base64) {
      if (images.has(id)) return;
      const blob = new Blob([Uint8Array.from(atob(base64), character => character.charCodeAt(0))], { type: 'image/jpeg' });
      const bitmap = await createImageBitmap(blob);
      images.set(id, { blob, url: URL.createObjectURL(blob), width: bitmap.width, height: bitmap.height });
      bitmap.close();
    },
    apply(next) {
      loading = false;
      payload = next;
      // Keep unsent slider edits without losing a setting changed in another window.
      config = pending ? { ...next.config, ...pending } : next.config;
      const used = new Set([next.image, ...next.screens.map(screen => screen.image)]);
      for (const [id, { url }] of images) {
        if (used.has(id)) continue;
        URL.revokeObjectURL(url);
        images.delete(id);
        if (cropped?.id === id) clearCropped();
      }
      render();
    },
    status() {
      return {
        version: VERSION,
        source: config.source,
        applied: root.hasAttribute(ATTRIBUTE),
        nativeGlass: hasNativeGlass(),
        tracking: trackTimer !== null,
        error: payload?.error ?? null
      };
    },
    destroy() {
      disposed = true;
      cancelPending();
      clearInterval(trackTimer);
      clearTimeout(sweepTimer);
      if (browserSyncFrame !== null) cancelAnimationFrame(browserSyncFrame);
      opaqueObserver.disconnect();
      browserResizeObserver.disconnect();
      browserStyleObserver.disconnect();
      pageObserver.disconnect();
      for (const node of document.querySelectorAll(`[${PAGE_LAYER}]`)) node.removeAttribute(PAGE_LAYER);
      for (const node of document.querySelectorAll(`[${BROWSER_REGION}]`)) node.removeAttribute(BROWSER_REGION);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      for (const { url } of images.values()) URL.revokeObjectURL(url);
      clearCropped();
      root.removeAttribute(ATTRIBUTE);
      backdrop.remove();
      panel.remove();
      style.remove();
      delete window[KEY];
    }
  };
  place();
}
