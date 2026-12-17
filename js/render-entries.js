/* Renders and manages the all-entries subdivision modal. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const ui = Yitran.ui = Yitran.ui || {};
  const pageSize = 50;
  const statusLabels = { I: 'Done', N: 'Not Installed', D: 'Duplicate' };
  const statusClasses = { I: 'chip-green', N: 'chip-red', D: 'chip-amber' };
  const statusFilters = [
    { key: 'all', label: 'ALL', className: 'chip-cyan' },
    { key: 'I', label: 'INSTALLED', className: 'chip-green' },
    { key: 'N', label: 'NOT INSTALLED', className: 'chip-red' },
    { key: 'D', label: 'DUPLICATE', className: 'chip-amber' }
  ];
  let remembered = null;
  let active = null;
  let closeTimer = null;
  let pageScrollStyle = null;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', name === 'search'
      ? 'M10.8 4.5a6.3 6.3 0 1 0 0 12.6 6.3 6.3 0 0 0 0-12.6Zm4.7 11 4 4'
      : 'M5 5l14 14M19 5 5 19');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linecap', 'round');
    svg.appendChild(path);
    return svg;
  }

  function textValue(value) {
    return value == null ? '' : String(value).trim();
  }

  function statusKey(record) {
    if (record.status === 'I' || record.status === 'installed') return 'I';
    if (record.status === 'D' || record.status === 'duplicate') return 'D';
    return 'N';
  }

  function capacityKey(record) {
    return Number.isFinite(record.kva) ? String(record.kva) : 'N/A';
  }

  function validCoordinates(record) {
    return Number.isFinite(record.lat) && Number.isFinite(record.lon) &&
      record.lat >= -90 && record.lat <= 90 &&
      record.lon >= -180 && record.lon <= 180 &&
      !(record.lat === 0 && record.lon === 0);
  }

  function formatCapacity(record) {
    return Number.isFinite(record.kva)
      ? record.kva + ' kVA'
      : 'N/A';
  }

  function formatDate(value) {
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) return '—';
    return value.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function normalizedDate(value) {
    return value instanceof Date && Number.isFinite(value.getTime())
      ? value.getTime()
      : null;
  }

  function compareText(first, second) {
    return textValue(first).localeCompare(textValue(second), undefined, {
      numeric: true,
      sensitivity: 'base'
    });
  }

  function filterRows(rows, filters) {
    const query = textValue(filters.query).toLocaleLowerCase();
    return rows.filter(function (record) {
      if (filters.status !== 'all' && statusKey(record) !== filters.status) return false;
      if (filters.reason !== 'all' && textValue(record.reason) !== filters.reason) return false;
      if (filters.capacity !== 'all' && capacityKey(record) !== filters.capacity) return false;
      if (!query) return true;
      const searchable = [
        record.name,
        record.reason,
        record.remarks,
        formatCapacity(record),
        record.serial
      ].map(textValue).join(' ').toLocaleLowerCase();
      return searchable.indexOf(query) !== -1;
    });
  }

  function sortRows(rows, key, direction) {
    const sign = direction === 'desc' ? -1 : 1;
    return rows.slice().sort(function (first, second) {
      let firstValue;
      let secondValue;
      if (key === 'capacity') {
        firstValue = Number.isFinite(first.kva) ? first.kva : null;
        secondValue = Number.isFinite(second.kva) ? second.kva : null;
      } else if (key === 'serial') {
        firstValue = first.serial;
        secondValue = second.serial;
      } else if (key === 'status') {
        firstValue = statusLabels[statusKey(first)];
        secondValue = statusLabels[statusKey(second)];
      } else if (key === 'location') {
        const firstValid = validCoordinates(first);
        const secondValid = validCoordinates(second);
        if (firstValid !== secondValid) return firstValid ? -1 : 1;
        if (!firstValid) return 0;
        return (first.lat - second.lat || first.lon - second.lon) * sign;
      } else if (key === 'date') {
        firstValue = normalizedDate(first.dt);
        secondValue = normalizedDate(second.dt);
      } else {
        firstValue = first[key];
        secondValue = second[key];
      }

      const firstMissing = firstValue == null || textValue(firstValue) === '';
      const secondMissing = secondValue == null || textValue(secondValue) === '';
      if (firstMissing !== secondMissing) return firstMissing ? 1 : -1;
      if (firstMissing) return 0;
      if (key === 'capacity' || key === 'date' ||
          (key === 'serial' && Number.isFinite(Number(firstValue)) &&
            Number.isFinite(Number(secondValue)))) {
        return (Number(firstValue) - Number(secondValue)) * sign;
      }
      return compareText(firstValue, secondValue) * sign;
    });
  }

  function tokenMilliseconds(name) {
    const value = root.getComputedStyle(document.documentElement)
      .getPropertyValue(name).trim();
    const amount = Number.parseFloat(value);
    if (!Number.isFinite(amount)) throw new Error('Invalid motion duration token: ' + name);
    return value.slice(-2) === 'ms' ? amount : amount * 1000;
  }

  function motionEnabled() {
    return document.documentElement.dataset.motion !== 'off' &&
      !root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function defaultSort(hasDates) {
    return hasDates ? { key: 'date', dir: 'desc' } : { key: 'serial', dir: 'asc' };
  }

  function createPreference(metrics, meta) {
    const initialSort = defaultSort(Boolean(meta.hasDates || metrics.hasDateData));
    return {
      reportMeta: metrics.reportMeta || null,
      subdivision: metrics.subDivision,
      query: '',
      status: 'all',
      reason: 'all',
      capacity: 'all',
      sort: initialSort,
      cycleKey: null,
      cycleDir: null
    };
  }

  function addListener(context, target, type, listener, options) {
    target.addEventListener(type, listener, options);
    context.cleanups.push(function () {
      target.removeEventListener(type, listener, options);
    });
  }

  function cleanupContext(context) {
    if (context.debounceTimer) {
      root.clearTimeout(context.debounceTimer);
      context.debounceTimer = null;
    }
    if (context.observer) {
      context.observer.disconnect();
      context.observer = null;
    }
    if (context.scrollFallback) {
      context.scroll.removeEventListener('scroll', context.scrollFallback);
      context.scrollFallback = null;
    }
    context.cleanups.splice(0).forEach(function (cleanup) { cleanup(); });
    context.frames.forEach(function (frame) { root.cancelAnimationFrame(frame); });
    context.frames.clear();
  }

  function lockPageScroll() {
    if (pageScrollStyle) return;
    pageScrollStyle = {
      document: document.documentElement.style.overflow,
      body: document.body.style.overflow
    };
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  }

  function unlockPageScroll() {
    if (!pageScrollStyle) return;
    document.documentElement.style.overflow = pageScrollStyle.document;
    document.body.style.overflow = pageScrollStyle.body;
    pageScrollStyle = null;
  }

  function addFrame(context, callback) {
    const frame = root.requestAnimationFrame(function () {
      context.frames.delete(frame);
      if (active === context) callback();
    });
    context.frames.add(frame);
  }

  function makeSourceLine(rows, meta) {
    const fileName = textValue(meta.fileName);
    const sheetNames = Array.from(new Set(rows.map(function (row) {
      return textValue(row.sheet);
    }).filter(Boolean)));
    if (!fileName && !sheetNames.length) return '';
    const source = fileName ? fileName : '';
    const sheets = sheetNames.length
      ? (sheetNames.length === 1 ? 'sheet ' : 'sheets ') + sheetNames.join(', ')
      : '';
    return [source, sheets].filter(Boolean).join(' • ');
  }

  function createHeader(context, modal) {
    const header = element('header', 'modal-header entries-modal-header');
    const headingBlock = element('div', 'entries-heading');
    const titleRow = element('div', 'entries-title-row');
    const title = element('h2', 'card-title entries-title',
      'ALL ENTRIES (' + context.subdivision + ')');
    title.id = 'entries-modal-title';
    title.setAttribute('data-fit', '');
    const total = element('span', 'chip chip-cyan entries-total-chip',
      Yitran.config.formatNumber(context.rows.length) + ' RECORDS');
    titleRow.append(title, total);
    headingBlock.appendChild(titleRow);

    const sourceText = makeSourceLine(context.rows, context.meta);
    if (sourceText) {
      const source = element('p', 'entries-source', sourceText);
      source.title = sourceText;
      headingBlock.appendChild(source);
    }

    const close = element('button', 'btn btn-icon btn-ghost modal-close entries-close',
      '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close all entries');
    close.setAttribute('data-entries-action', 'close');
    close.setAttribute('data-motion-tooltip', 'Close all entries');
    header.append(headingBlock, close);
    modal.setAttribute('aria-labelledby', title.id);
    return header;
  }

  function addStatusChip(context, group, counts) {
    const button = element('button',
      'chip entries-filter-chip ' + group.className,
      '');
    button.type = 'button';
    button.dataset.filterStatus = group.key;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label',
      group.label + ', ' + Yitran.config.formatNumber(counts[group.key]) + ' entries');
    button.append(
      element('span', 'entries-filter-label', group.label),
      element('b', 'entries-filter-count', Yitran.config.formatNumber(counts[group.key]))
    );
    return button;
  }

  function statusCounts(rows) {
    return rows.reduce(function (counts, record) {
      counts[statusKey(record)]++;
      counts.all++;
      return counts;
    }, { all: 0, I: 0, N: 0, D: 0 });
  }

  function createSelect(label, className, id) {
    const wrapper = element('label', 'entries-select-wrap ' + className);
    wrapper.setAttribute('for', id);
    wrapper.appendChild(element('span', 'entries-select-label', label));
    const select = element('select', 'field entries-select');
    select.id = id;
    wrapper.appendChild(select);
    return { wrapper: wrapper, select: select };
  }

  function createToolbar(context, modal) {
    const toolbar = element('div', 'entries-toolbar');
    toolbar.setAttribute('aria-label', 'Entry filters');

    const search = element('div', 'entries-search');
    search.appendChild(icon('search'));
    context.searchInput = element('input', 'field entries-search-input');
    context.searchInput.type = 'text';
    context.searchInput.placeholder = 'Search name, reason or remarks';
    context.searchInput.setAttribute('aria-label', 'Search entries');
    context.searchInput.autocomplete = 'off';
    context.clearSearch = element('button', 'btn btn-icon btn-ghost entries-clear-search',
      '');
    context.clearSearch.type = 'button';
    context.clearSearch.setAttribute('aria-label', 'Clear search');
    context.clearSearch.title = 'Clear search';
    context.clearSearch.setAttribute('data-entries-action', 'clear-search');
    context.clearSearch.appendChild(icon('close'));
    search.append(context.searchInput, context.clearSearch);

    const counts = statusCounts(context.rows);
    const filters = element('div', 'entries-status-filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Filter by status');
    statusFilters.forEach(function (group) {
      filters.appendChild(addStatusChip(context, group, counts));
    });

    const reason = createSelect('REASON', 'entries-reason-wrap', 'entries-reason-filter');
    context.reasonSelect = reason.select;
    reason.select.dataset.filter = 'reason';
    context.reasonWrapper = reason.wrapper;

    const capacity = createSelect('CAPACITY', 'entries-capacity-wrap',
      'entries-capacity-filter');
    context.capacitySelect = capacity.select;
    capacity.select.dataset.filter = 'capacity';

    context.resetButton = element('button', 'btn btn-ghost entries-reset', 'RESET');
    context.resetButton.type = 'button';
    context.resetButton.hidden = true;
    context.resetButton.dataset.entriesAction = 'reset';

    const result = element('div', 'entries-result-counter');
    result.setAttribute('aria-live', 'polite');
    result.setAttribute('aria-atomic', 'true');
    result.append(
      document.createTextNode('Showing '),
      element('b', 'entries-result-visible', '0'),
      document.createTextNode(' of ' + Yitran.config.formatNumber(context.rows.length))
    );
    context.resultCount = result.querySelector('.entries-result-visible');
    context.resultTotal = context.rows.length;

    context.mobileSort = createSelect('SORT BY', 'entries-mobile-sort',
      'entries-mobile-sort-key');
    context.mobileSort.select.dataset.filter = 'sort';
    context.mobileSortDirection = element('button',
      'btn btn-ghost entries-mobile-sort-direction', '↑');
    context.mobileSortDirection.type = 'button';
    context.mobileSortDirection.setAttribute('aria-label', 'Sort descending');
    context.mobileSortDirection.dataset.entriesAction = 'sort-direction';
    context.mobileSort.wrapper.appendChild(context.mobileSortDirection);

    toolbar.append(
      search,
      filters,
      reason.wrapper,
      capacity.wrapper,
      context.resetButton,
      result,
      context.mobileSort.wrapper
    );
    modal.appendChild(toolbar);
    return toolbar;
  }

  function makeColumnDefinitions(context) {
    const columns = [
      { key: 'serial', label: 'Sl.No', weight: 8 },
      { key: 'name', label: 'DTR Name', weight: 22 },
      { key: 'capacity', label: 'Capacity', weight: 10 },
      { key: 'status', label: 'Status', weight: 12 }
    ];
    if (context.hasReason) columns.push({ key: 'reason', label: 'Reason', weight: 14 });
    if (context.hasRemarks) columns.push({ key: 'remarks', label: 'Remarks', weight: 14 });
    if (context.hasGps) columns.push({ key: 'location', label: 'Location (lat, lon)', weight: 12 });
    if (context.hasDates) columns.push({ key: 'date', label: 'Date', weight: 10 });
    columns.push({ key: 'details', label: 'Details', weight: 0, mobileOnly: true });
    const totalWeight = columns.reduce(function (total, column) {
      return total + column.weight;
    }, 0);
    columns.forEach(function (column) {
      column.width = column.mobileOnly
        ? '0%'
        : (column.weight / totalWeight * 100).toFixed(3) + '%';
    });
    return columns;
  }

  function makeEmptyState() {
    const empty = element('div', 'entries-empty');
    const emptyCard = element('div', 'entries-empty-content');
    const searchIcon = icon('search');
    searchIcon.classList.add('entries-empty-icon');
    const title = element('strong', '', 'No entries match your filters');
    const reset = element('button', 'btn btn-ghost entries-empty-reset',
      'Reset filters');
    reset.type = 'button';
    reset.dataset.entriesAction = 'reset';
    emptyCard.append(searchIcon, title, reset);
    empty.appendChild(emptyCard);
    return empty;
  }

  function createResults(context, modal) {
    context.results = element('div', 'entries-results');
    context.emptyState = makeEmptyState();
    context.emptyState.hidden = true;

    context.scroll = element('div', 'entries-table-scroll');
    context.scroll.setAttribute('role', 'region');
    context.scroll.setAttribute('aria-label', 'All entries table');
    context.table = element('table', 'entries-table');
    context.table.setAttribute('aria-label', 'All entries for ' + context.subdivision);
    context.columnGroup = element('colgroup');
    context.head = element('thead');
    context.headRow = element('tr');
    context.body = element('tbody', 'entries-table-body');
    context.table.append(context.columnGroup, context.head, context.body);
    context.sentinel = element('div', 'entries-sentinel');
    context.sentinel.setAttribute('aria-hidden', 'true');
    context.scroll.append(context.table, context.sentinel);
    context.results.append(context.emptyState, context.scroll);
    modal.appendChild(context.results);

    context.columns = makeColumnDefinitions(context);
    const headerCells = [];
    context.columns.forEach(function (column) {
      const col = element('col', column.mobileOnly ? 'entries-mobile-toggle-column' : '');
      col.style.width = column.width;
      context.columnGroup.appendChild(col);

      const cell = element('th', column.mobileOnly ? 'entries-mobile-toggle-heading' : '');
      cell.scope = 'col';
      cell.dataset.columnKey = column.key;
      cell.setAttribute('aria-sort', 'none');
      if (!column.mobileOnly) {
        const sortButton = element('button', 'entries-sort-button');
        sortButton.type = 'button';
        sortButton.dataset.sortKey = column.key;
        sortButton.setAttribute('aria-label', 'Sort by ' + column.label);
        sortButton.append(
          element('span', 'entries-column-label', column.label),
          element('span', 'entries-sort-indicator', '')
        );
        cell.appendChild(sortButton);
      } else {
        cell.setAttribute('aria-hidden', 'true');
      }
      headerCells.push(cell);
      context.headRow.appendChild(cell);
    });
    context.head.appendChild(context.headRow);

    context.columns.filter(function (column) {
      return !column.mobileOnly;
    }).forEach(function (column) {
      const option = element('option', '', column.label);
      option.value = column.key;
      context.mobileSort.select.appendChild(option);
    });
    context.mobileSort.select.value = context.preference.sort.key;
    renderSortIndicators(context);
  }

  function makeModal(context) {
    const overlay = document.getElementById('ov');
    if (!overlay) throw new Error('Modal overlay is missing.');
    context.overlay = overlay;
    const modal = element('section', 'modal card card-live entries-modal');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    const border = element('span', 'card-live-border');
    border.setAttribute('aria-hidden', 'true');
    modal.appendChild(border);
    context.dialog = modal;
    modal.appendChild(createHeader(context, modal));
    createToolbar(context, modal);
    createResults(context, modal);

    overlay.classList.remove('is-closing');
    overlay.classList.add('entries-overlay');
    overlay.replaceChildren(modal);
    overlay.hidden = false;
    return modal;
  }

  function countBy(items, keyGetter) {
    const counts = new Map();
    items.forEach(function (item) {
      const key = keyGetter(item);
      if (key == null || key === '') return;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }

  function rebuildReasonOptions(context) {
    const selectedStatus = context.preference.status;
    context.reasonWrapper.hidden = selectedStatus !== 'N' && selectedStatus !== 'D';
    if (context.reasonWrapper.hidden) context.preference.reason = 'all';
    const relevantRows = context.rows.filter(function (record) {
      return selectedStatus === 'N' || selectedStatus === 'D'
        ? statusKey(record) === selectedStatus
        : true;
    });
    const counts = countBy(relevantRows, function (record) {
      return textValue(record.reason);
    });
    const options = [element('option', '', 'All reasons')];
    options[0].value = 'all';
    Array.from(counts.entries()).sort(function (first, second) {
      return compareText(first[0], second[0]);
    }).forEach(function (entry) {
      const option = element('option', '',
        entry[0] + ' (' + Yitran.config.formatNumber(entry[1]) + ')');
      option.value = entry[0];
      options.push(option);
    });
    context.reasonSelect.replaceChildren.apply(context.reasonSelect, options);
    if (context.preference.reason !== 'all' &&
        !counts.has(context.preference.reason)) {
      context.preference.reason = 'all';
    }
    context.reasonSelect.value = context.preference.reason;
  }

  function buildCapacityOptions(context) {
    const counts = countBy(context.rows, capacityKey);
    const options = [element('option', '', 'All capacities')];
    options[0].value = 'all';
    Array.from(counts.entries()).sort(function (first, second) {
      if (first[0] === 'N/A') return 1;
      if (second[0] === 'N/A') return -1;
      return Number(first[0]) - Number(second[0]);
    }).forEach(function (entry) {
      const label = entry[0] === 'N/A'
        ? 'N/A (' + Yitran.config.formatNumber(entry[1]) + ')'
        : entry[0] + ' kVA (' + Yitran.config.formatNumber(entry[1]) + ')';
      const option = element('option', '', label);
      option.value = entry[0];
      options.push(option);
    });
    context.capacitySelect.replaceChildren.apply(context.capacitySelect, options);
    context.capacitySelect.value = context.preference.capacity;
  }

  function hasActiveFilters(context) {
    const preference = context.preference;
    return Boolean(textValue(preference.query)) ||
      preference.status !== 'all' ||
      preference.reason !== 'all' ||
      preference.capacity !== 'all';
  }

  function updateToolbar(context) {
    context.clearSearch.hidden = !context.preference.query;
    context.resetButton.hidden = !hasActiveFilters(context);
    context.dialog.querySelectorAll('[data-filter-status]').forEach(function (button) {
      const activeFilter = button.dataset.filterStatus === context.preference.status;
      button.classList.toggle('is-active', activeFilter);
      button.setAttribute('aria-pressed', activeFilter ? 'true' : 'false');
    });
    context.mobileSort.select.value = context.preference.sort.key;
    context.mobileSortDirection.textContent =
      context.preference.sort.dir === 'asc' ? '↑' : '↓';
    context.mobileSortDirection.setAttribute('aria-label',
      context.preference.sort.dir === 'asc' ? 'Sort descending' : 'Sort ascending');
    renderSortIndicators(context);
  }

  function renderSortIndicators(context) {
    context.dialog.querySelectorAll('.entries-sort-button').forEach(function (button) {
      const key = button.dataset.sortKey;
      const activeSort = key === context.preference.sort.key;
      const cell = button.closest('th');
      const indicator = button.querySelector('.entries-sort-indicator');
      cell.setAttribute('aria-sort', activeSort
        ? (context.preference.sort.dir === 'asc' ? 'ascending' : 'descending')
        : 'none');
      indicator.textContent = activeSort
        ? (context.preference.sort.dir === 'asc' ? '↑' : '↓')
        : '';
      button.setAttribute('aria-label', 'Sort by ' +
        context.columns.find(function (column) { return column.key === key; }).label +
        (activeSort
          ? ', ' + (context.preference.sort.dir === 'asc' ? 'ascending' : 'descending')
          : ''));
    });
  }

  function updateCounter(context, count) {
    const previous = context.lastCount || 0;
    context.lastCount = count;
    if (!document.hidden && Yitran.motion &&
        typeof Yitran.motion.countUp === 'function') {
      Yitran.motion.countUp(context.resultCount, previous, count, {
        duration: tokenMilliseconds('--d-count-up')
      });
    } else {
      context.resultCount.textContent = Yitran.config.formatNumber(count);
    }
  }

  function visibleSort(context) {
    return sortRows(
      filterRows(context.rows, context.preference),
      context.preference.sort.key,
      context.preference.sort.dir
    );
  }

  function rowId(context, record) {
    return context.rowIds.get(record);
  }

  function emptyValue(value) {
    const text = textValue(value);
    return text ? text : '—';
  }

  function createStatusPill(record) {
    const key = statusKey(record);
    return element('span', 'chip ' + statusClasses[key] + ' entries-status-chip',
      statusLabels[key]);
  }

  function createCell(column, record, index) {
    const cell = element('td', 'entries-' + column.key + '-cell');
    cell.dataset.columnKey = column.key;
    if (column.key === 'details') {
      const button = element('button', 'btn btn-ghost entries-mobile-toggle', 'Details');
      button.type = 'button';
      button.dataset.entriesAction = 'toggle-details';
      button.dataset.entryIndex = String(index);
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-label', 'Show details for ' +
        (textValue(record.name) || 'unnamed DTR'));
      cell.appendChild(button);
      return cell;
    }
    if (column.key === 'serial') {
      cell.textContent = emptyValue(record.serial);
    } else if (column.key === 'name') {
      const name = emptyValue(record.name);
      cell.textContent = name;
      cell.title = textValue(record.name);
    } else if (column.key === 'capacity') {
      cell.textContent = formatCapacity(record);
      if (!Number.isFinite(record.kva)) cell.classList.add('is-muted');
    } else if (column.key === 'status') {
      cell.appendChild(createStatusPill(record));
    } else if (column.key === 'location') {
      cell.textContent = validCoordinates(record)
        ? record.lat.toFixed(6) + ', ' + record.lon.toFixed(6)
        : '—';
    } else if (column.key === 'date') {
      cell.textContent = formatDate(record.dt);
      if (cell.textContent === '—') cell.classList.add('is-muted');
    } else {
      cell.textContent = emptyValue(record[column.key]);
      if (!textValue(record[column.key])) cell.classList.add('is-muted');
      cell.title = textValue(record[column.key]);
    }
    return cell;
  }

  function makeDataRow(context, record, position) {
    const index = rowId(context, record);
    const key = statusKey(record);
    const row = element('tr', 'entries-data-row' +
      (position % 2 ? ' is-zebra' : '') +
      (position < 12 ? ' is-entering' : ''));
    row.dataset.entryIndex = String(index);
    row.dataset.entryPosition = String(position);
    row.setAttribute('role', 'button');
    row.setAttribute('tabindex', '0');
    row.setAttribute('aria-expanded', context.expandedIndex === index ? 'true' : 'false');
    row.setAttribute('aria-label',
      (textValue(record.name) || 'Unnamed DTR') + ', ' + statusLabels[key] +
      '. Press Enter to toggle details.');
    if (position < 12) row.style.setProperty('--entry-stagger', position * 25 + 'ms');
    context.columns.forEach(function (column) {
      row.appendChild(createCell(column, record, index));
    });
    return row;
  }

  function makeDetailRow(context, record) {
    const index = rowId(context, record);
    const row = element('tr', 'entries-detail-row');
    row.dataset.entryIndex = String(index);
    row.setAttribute('aria-hidden', 'true');
    const cell = element('td');
    cell.colSpan = context.columns.length;
    const grid = element('div', 'entries-detail-grid');
    const clip = element('div', 'entries-detail-clip');
    clip.inert = true;
    clip.setAttribute('aria-hidden', 'true');
    grid.appendChild(clip);
    cell.appendChild(grid);
    row.appendChild(cell);
    return row;
  }

  function renderNextPage(context) {
    if (active !== context || context.renderedCount >= context.filteredRows.length) return;
    const end = Math.min(context.renderedCount + pageSize, context.filteredRows.length);
    const fragment = document.createDocumentFragment();
    for (let position = context.renderedCount; position < end; position++) {
      const record = context.filteredRows[position];
      fragment.append(
        makeDataRow(context, record, position),
        makeDetailRow(context, record)
      );
    }
    context.body.appendChild(fragment);
    context.renderedCount = end;
    context.sentinel.hidden = context.renderedCount >= context.filteredRows.length;
  }

  function renderRows(context, statusChanged) {
    context.expandedIndex = null;
    context.filteredRows = visibleSort(context);
    context.renderedCount = 0;
    context.body.replaceChildren();
    updateCounter(context, context.filteredRows.length);
    const isEmpty = context.filteredRows.length === 0;
    context.emptyState.hidden = !isEmpty;
    context.scroll.hidden = isEmpty;
    if (isEmpty) return;
    if (statusChanged) context.body.classList.add('is-filter-change');
    renderNextPage(context);
    if (statusChanged) {
      const duration = motionEnabled() ? tokenMilliseconds('--d-fast') : 0;
      if (duration) {
        const timer = root.setTimeout(function () {
          context.cleanups = context.cleanups.filter(function (cleanup) {
            if (cleanup.timerId === timer) {
              cleanup();
              return false;
            }
            return true;
          });
          context.body.classList.remove('is-filter-change');
        }, duration);
        const cleanup = function () { root.clearTimeout(timer); };
        cleanup.timerId = timer;
        context.cleanups.push(cleanup);
      } else {
        context.body.classList.remove('is-filter-change');
      }
    } else {
      context.body.classList.remove('is-filter-change');
    }
  }

  function updateFilters(context, statusChanged) {
    context.scroll.scrollTop = 0;
    updateToolbar(context);
    renderRows(context, statusChanged);
  }

  function expandRow(context, index) {
    const detailRows = Array.from(context.body.querySelectorAll('.entries-detail-row'));
    const dataRows = Array.from(context.body.querySelectorAll('.entries-data-row'));
    if (context.expandedIndex === index) {
      const activeDetail = detailRows.find(function (row) {
        return row.dataset.entryIndex === String(index);
      });
      if (activeDetail) collapseDetail(activeDetail);
      context.expandedIndex = null;
      setRowExpanded(dataRows, index, false);
      return;
    }

    if (context.expandedIndex !== null) {
      const previousIndex = context.expandedIndex;
      const previousDetail = detailRows.find(function (row) {
        return row.dataset.entryIndex === String(previousIndex);
      });
      if (previousDetail) collapseDetail(previousDetail);
      setRowExpanded(dataRows, previousIndex, false);
    }
    const detail = detailRows.find(function (row) {
      return row.dataset.entryIndex === String(index);
    });
    const dataRow = dataRows.find(function (row) {
      return row.dataset.entryIndex === String(index);
    });
    const record = context.rows[index];
    if (!detail || !dataRow || !record) return;
    const clip = detail.querySelector('.entries-detail-clip');
    if (!clip.dataset.built) {
      buildDetailContent(context, clip, record, index);
      clip.dataset.built = 'true';
    }
    clip.inert = false;
    clip.removeAttribute('aria-hidden');
    detail.setAttribute('aria-hidden', 'false');
    detail.classList.add('is-open');
    context.expandedIndex = index;
    setRowExpanded(dataRows, index, true);
    addFrame(context, function () {
      detail.querySelector('.entries-detail-grid').classList.add('is-expanded');
    });
  }

  function setRowExpanded(rows, index, expanded) {
    rows.filter(function (row) {
      return row.dataset.entryIndex === String(index);
    }).forEach(function (row) {
      row.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      const toggle = row.querySelector('.entries-mobile-toggle');
      if (toggle) toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    });
  }

  function collapseDetail(detailRow) {
    const grid = detailRow.querySelector('.entries-detail-grid');
    const clip = detailRow.querySelector('.entries-detail-clip');
    if (grid) grid.classList.remove('is-expanded');
    if (clip) {
      clip.inert = true;
      clip.setAttribute('aria-hidden', 'true');
    }
    detailRow.setAttribute('aria-hidden', 'true');
    detailRow.classList.remove('is-open');
  }

  function appendDetailPair(list, label, value, muted) {
    const term = element('dt', '', label);
    const definition = element('dd', muted ? 'is-muted' : '', value);
    list.append(term, definition);
  }

  function buildDetailContent(context, clip, record, index) {
    const card = element('section', 'card entries-detail-card');
    if (statusKey(record) === 'D') {
      const duplicateReason = textValue(record.reason) ||
        textValue(record.remarks) || textValue(record.rawStatus) || 'Duplicate entry';
      card.appendChild(element('div', 'entries-duplicate-reason',
        'DUPLICATE • ' + duplicateReason));
    }

    const values = element('dl', 'entries-detail-values');
    appendDetailPair(values, 'DTR name',
      emptyValue(record.name), !textValue(record.name));
    appendDetailPair(values, 'Sub-division',
      emptyValue(record.sd), !textValue(record.sd));
    appendDetailPair(values, 'Sheet',
      emptyValue(record.sheet), !textValue(record.sheet));
    appendDetailPair(values, 'Sl.No',
      emptyValue(record.serial), record.serial == null || textValue(record.serial) === '');
    appendDetailPair(values, 'Capacity', formatCapacity(record),
      !Number.isFinite(record.kva));
    appendDetailPair(values, 'Status', statusLabels[statusKey(record)], false);
    appendDetailPair(values, 'Reason',
      emptyValue(record.reason), !textValue(record.reason));
    appendDetailPair(values, 'Remarks',
      emptyValue(record.remarks), !textValue(record.remarks));
    const coordinates = validCoordinates(record);
    appendDetailPair(values, 'Latitude',
      coordinates ? record.lat.toFixed(6) : '—', !coordinates);
    appendDetailPair(values, 'Longitude',
      coordinates ? record.lon.toFixed(6) : '—', !coordinates);
    if (context.hasDates) {
      appendDetailPair(values, 'Installation date',
        formatDate(record.dt), formatDate(record.dt) === '—');
    }
    card.appendChild(values);

    const actions = element('div', 'entries-detail-actions');
    if (coordinates) {
      const coordinatesText = record.lat.toFixed(6) + ', ' + record.lon.toFixed(6);
      const copyButton = element('button', 'btn btn-ghost entries-copy-coordinates',
        'Copy coordinates');
      copyButton.type = 'button';
      copyButton.dataset.entriesAction = 'copy-coordinates';
      copyButton.dataset.entryIndex = String(index);
      copyButton.setAttribute('data-motion-tooltip', 'Copy coordinates');
      copyButton.title = 'Copy coordinates';
      const feedback = element('span', 'entries-copy-feedback', '');
      feedback.setAttribute('aria-live', 'polite');
      actions.append(copyButton, feedback);

      const mapButton = element('button', 'btn btn-ghost entries-show-map',
        'SHOW ON MAP');
      mapButton.type = 'button';
      mapButton.dataset.entriesAction = 'show-map';
      mapButton.dataset.entryIndex = String(index);
      mapButton.setAttribute('data-motion-tooltip', 'Show this DT on the map');
      mapButton.title = 'Show this DT on the map';
      mapButton.dataset.coordinates = coordinatesText;
      actions.appendChild(mapButton);
    }
    card.appendChild(actions);
    clip.appendChild(card);
  }

  function copyCoordinates(context, button) {
    const index = Number(button.dataset.entryIndex);
    const record = context.rows[index];
    const feedback = button.parentElement.querySelector('.entries-copy-feedback');
    if (!record || !validCoordinates(record)) return;
    if (!root.navigator.clipboard ||
        typeof root.navigator.clipboard.writeText !== 'function') {
      feedback.textContent = 'Clipboard access is unavailable.';
      return;
    }
    root.navigator.clipboard.writeText(
      record.lat.toFixed(6) + ', ' + record.lon.toFixed(6)
    ).then(function () {
      feedback.textContent = 'Coordinates copied.';
    }).catch(function (error) {
      feedback.textContent = 'Copy failed: ' + String(error.message || error);
    });
  }

  function closeEntries() {
    if (!active) return;
    const context = active;
    Yitran.motion.hideTooltip();
    active = null;
    cleanupContext(context);
    if (closeTimer) {
      root.clearTimeout(closeTimer);
      closeTimer = null;
    }

    const overlay = context.overlay;
    overlay.classList.add('is-closing');
    const duration = motionEnabled()
      ? tokenMilliseconds('--d-modal-exit')
      : 0;
    function finishClose() {
      closeTimer = null;
      if (overlay.firstElementChild === context.dialog) {
        overlay.hidden = true;
        overlay.replaceChildren();
        overlay.classList.remove('is-closing', 'entries-overlay');
      }
      if (!active) unlockPageScroll();
      if (context.trigger && context.trigger.isConnected) context.trigger.focus();
    }
    if (duration) closeTimer = root.setTimeout(finishClose, duration);
    else finishClose();
  }

  function cycleSort(context, key) {
    const preference = context.preference;
    if (preference.cycleKey !== key) {
      preference.cycleKey = key;
      preference.cycleDir = 'asc';
      preference.sort = { key: key, dir: 'asc' };
    } else if (preference.cycleDir === 'asc') {
      preference.cycleDir = 'desc';
      preference.sort = { key: key, dir: 'desc' };
    } else {
      preference.cycleKey = null;
      preference.cycleDir = null;
      preference.sort = defaultSort(context.hasDates);
    }
    renderSortIndicators(context);
    updateFilters(context, false);
  }

  function toggleMobileSortDirection(context) {
    const current = context.preference.sort;
    current.dir = current.dir === 'asc' ? 'desc' : 'asc';
    context.preference.cycleKey = current.key;
    context.preference.cycleDir = current.dir;
    updateFilters(context, false);
  }

  function resetFilters(context) {
    context.preference.query = '';
    context.preference.status = 'all';
    context.preference.reason = 'all';
    context.preference.capacity = 'all';
    context.searchInput.value = '';
    rebuildReasonOptions(context);
    updateFilters(context, true);
  }

  function handleClick(context, event) {
    const target = event.target instanceof Element
      ? event.target
      : event.target.parentElement;
    if (!target) return;

    const action = target.closest('[data-entries-action]');
    if (action) {
      const actionName = action.dataset.entriesAction;
      if (actionName === 'close') {
        closeEntries();
      } else if (actionName === 'reset') {
        resetFilters(context);
      } else if (actionName === 'clear-search') {
        context.preference.query = '';
        context.searchInput.value = '';
        updateFilters(context, true);
        context.searchInput.focus();
      } else if (actionName === 'toggle-details') {
        expandRow(context, Number(action.dataset.entryIndex));
      } else if (actionName === 'sort-direction') {
        toggleMobileSortDirection(context);
      } else if (actionName === 'copy-coordinates') {
        copyCoordinates(context, action);
      } else if (actionName === 'show-map') {
        const record = context.rows[Number(action.dataset.entryIndex)];
        if (record) {
          const serial = record.serial;
          closeEntries();
          if (Yitran.render.bottom &&
              typeof Yitran.render.bottom.highlight === 'function') {
            Yitran.render.bottom.highlight(serial);
          }
        }
      }
      return;
    }

    const statusButton = target.closest('[data-filter-status]');
    if (statusButton) {
      const nextStatus = statusButton.dataset.filterStatus;
      if (context.preference.status !== nextStatus) {
        context.preference.status = nextStatus;
        context.preference.reason = 'all';
        rebuildReasonOptions(context);
        updateFilters(context, true);
      }
      return;
    }

    const sortButton = target.closest('.entries-sort-button');
    if (sortButton) {
      cycleSort(context, sortButton.dataset.sortKey);
      return;
    }

    const row = target.closest('.entries-data-row');
    if (row && !target.closest('button, input, select, a')) {
      expandRow(context, Number(row.dataset.entryIndex));
    }
  }

  function handleInput(context, event) {
    if (event.target !== context.searchInput) return;
    context.preference.query = context.searchInput.value;
    updateToolbar(context);
    if (context.debounceTimer) root.clearTimeout(context.debounceTimer);
    context.debounceTimer = root.setTimeout(function () {
      context.debounceTimer = null;
      updateFilters(context, true);
    }, 150);
  }

  function handleChange(context, event) {
    const target = event.target;
    if (target === context.reasonSelect) {
      context.preference.reason = target.value;
      updateFilters(context, false);
    } else if (target === context.capacitySelect) {
      context.preference.capacity = target.value;
      updateFilters(context, false);
    } else if (target === context.mobileSort.select) {
      context.preference.cycleKey = target.value;
      context.preference.cycleDir = 'asc';
      context.preference.sort = { key: target.value, dir: 'asc' };
      updateFilters(context, false);
    }
  }

  function focusableElements(context) {
    return Array.from(context.dialog.querySelectorAll(
      'button:not([disabled]),input:not([disabled]),select:not([disabled]),' +
      '[tabindex]:not([tabindex="-1"])'
    )).filter(function (node) {
      return node.getClientRects().length > 0 &&
        !node.closest('[hidden],[inert],[aria-hidden="true"]');
    });
  }

  function focusRow(context, offset) {
    const rows = Array.from(context.body.querySelectorAll('.entries-data-row'));
    const target = document.activeElement.closest('.entries-data-row');
    const index = rows.indexOf(target);
    if (index < 0) return;
    let nextIndex = index + offset;
    if (nextIndex < 0) nextIndex = 0;
    if (nextIndex >= rows.length &&
        context.renderedCount < context.filteredRows.length) {
      renderNextPage(context);
    }
    const updatedRows = Array.from(context.body.querySelectorAll('.entries-data-row'));
    nextIndex = Math.max(0, Math.min(nextIndex, updatedRows.length - 1));
    if (updatedRows[nextIndex]) updatedRows[nextIndex].focus();
  }

  function handleModalKeydown(context, event) {
    if (event.key === 'Escape') {
      if (context.expandedIndex !== null) {
        const index = context.expandedIndex;
        expandRow(context, index);
        const row = Array.from(context.body.querySelectorAll('.entries-data-row'))
          .find(function (entry) { return entry.dataset.entryIndex === String(index); });
        if (row) row.focus();
      } else {
        closeEntries();
      }
      event.preventDefault();
      return;
    }

    if (event.key === 'Tab') {
      const focusable = focusableElements(context);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey &&
          (document.activeElement === first || !context.dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey &&
          (document.activeElement === last || !context.dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
      return;
    }

    const row = event.target.closest && event.target.closest('.entries-data-row');
    if (!row) return;
    if (event.target.closest('button,input,select,a')) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      focusRow(context, event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      expandRow(context, Number(row.dataset.entryIndex));
    }
  }

  function handleDocumentKeydown(context, event) {
    if (active !== context || event.key !== '/') return;
    const target = event.target;
    const editing = target && (
      target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
    );
    if (editing) return;
    event.preventDefault();
    context.searchInput.focus();
  }

  function bindEvents(context) {
    addListener(context, context.dialog, 'click', function (event) {
      handleClick(context, event);
    });
    addListener(context, context.dialog, 'input', function (event) {
      handleInput(context, event);
    });
    addListener(context, context.dialog, 'change', function (event) {
      handleChange(context, event);
    });
    addListener(context, context.dialog, 'keydown', function (event) {
      handleModalKeydown(context, event);
    });
    addListener(context, context.overlay, 'click', function (event) {
      if (event.target === context.overlay) closeEntries();
    });
    addListener(context, document, 'keydown', function (event) {
      if (event.key === 'Tab' && !context.dialog.contains(document.activeElement)) {
        handleModalKeydown(context, event);
        return;
      }
      handleDocumentKeydown(context, event);
    });

    if (root.IntersectionObserver) {
      context.observer = new root.IntersectionObserver(function (entries) {
        if (active !== context) return;
        if (entries.some(function (entry) { return entry.isIntersecting; })) {
          renderNextPage(context);
        }
      }, {
        root: context.scroll,
        rootMargin: (Number.parseFloat(
          root.getComputedStyle(document.documentElement).fontSize
        ) * 8) + 'px 0px'
      });
      context.observer.observe(context.sentinel);
    } else {
      context.scrollFallback = function () {
        if (context.scroll.scrollTop + context.scroll.clientHeight >=
            context.scroll.scrollHeight - 8) renderNextPage(context);
      };
      addListener(context, context.scroll, 'scroll', context.scrollFallback, {
        passive: true
      });
    }
  }

  function openEntries(metrics, trigger) {
    if (!metrics || !Array.isArray(metrics.rows)) {
      throw new Error('Entry rows are not available for the selected sub-division.');
    }
    if (active) return;
    if (closeTimer) {
      root.clearTimeout(closeTimer);
      closeTimer = null;
    }

    const meta = metrics.reportMeta || {};
    const subdivision = textValue(metrics.subDivision) ||
      textValue(metrics.shortSubDivision).replace(/\s+/, '-');
    if (!remembered || remembered.reportMeta !== (metrics.reportMeta || null) ||
        remembered.subdivision !== subdivision) {
      remembered = createPreference(metrics, meta);
    }

    const context = {
      metrics: metrics,
      rows: metrics.rows.slice(),
      rowIds: new Map(),
      meta: meta,
      subdivision: subdivision,
      preference: remembered,
      trigger: trigger || document.getElementById('recent-view-more'),
      hasDates: Boolean(meta.hasDates || metrics.hasDateData),
      hasGps: typeof meta.hasGps === 'boolean' ? meta.hasGps : Boolean(metrics.hasGps),
      hasReason: metrics.rows.some(function (row) { return Boolean(textValue(row.reason)); }),
      hasRemarks: metrics.rows.some(function (row) { return Boolean(textValue(row.remarks)); }),
      expandedIndex: null,
      filteredRows: [],
      renderedCount: 0,
      lastCount: 0,
      debounceTimer: null,
      observer: null,
      scrollFallback: null,
      cleanups: [],
      frames: new Set()
    };
    context.rows.forEach(function (row, index) { context.rowIds.set(row, index); });
    active = context;
    makeModal(context);
    lockPageScroll();
    rebuildReasonOptions(context);
    buildCapacityOptions(context);
    context.searchInput.value = context.preference.query;
    updateToolbar(context);
    bindEvents(context);
    updateFilters(context, false);
    context.searchInput.focus();
    Yitran.fit.run();
  }

  ui.openEntries = openEntries;
  ui.closeEntries = closeEntries;
})(window);
