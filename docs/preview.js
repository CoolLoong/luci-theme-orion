document.querySelectorAll('[data-theme-version]').forEach(node => {
    node.textContent = 'v' + orionVersion;
});

function toggleDrawer(open) {
    const sidebar = document.querySelector('#sidebar');
    const overlay = document.querySelector('#sidebarOverlay');
    if (!sidebar || !overlay) return;
    sidebar.classList.toggle('translate-x-0', open);
    sidebar.classList.toggle('-translate-x-full', !open);
    overlay.classList.toggle('opacity-0', !open);
    overlay.classList.toggle('invisible', !open);
    overlay.classList.toggle('opacity-100', open);
    overlay.classList.toggle('visible', open);
    document.body.classList.toggle('overflow-hidden', open);
}

document.addEventListener('submit', event => {
    event.preventDefault();
    if (event.target.id === 'loginForm') location.href = 'status-overview.html';
});

document.addEventListener('click', event => {
    const control = event.target.closest('button, a, #sidebarOverlay, input[type=button]');
    if (!control) return;
    const help = document.querySelector('#helpModal');
    if (control.dataset.action === 'showHelp' || control.dataset.action === 'hideHelp') {
        event.preventDefault();
        const open = control.dataset.action === 'showHelp';
        help.classList.toggle('hidden', !open);
        help.classList.toggle('flex', open);
    } else if (control.dataset.action === 'togglePassword') {
        const field = document.querySelector('#luci_password');
        field.type = field.type === 'password' ? 'text' : 'password';
    } else if (control.matches('#mainmenu a.menu')) {
        event.preventDefault();
        const item = control.closest('li');
        const open = !item.classList.contains('active');
        for (const entry of document.querySelectorAll('#mainmenu .nav > .slide')) {
            for (const node of [entry, ...entry.children]) node.classList.toggle('active', open && entry === item);
        }
    } else if (control.matches('#mobileNavbar button')) {
        toggleDrawer(document.querySelector('#sidebar').classList.contains('-translate-x-full'));
    } else if (control.id === 'sidebarOverlay') {
        toggleDrawer(false);
    } else if (control.matches('.cbi-button-edit') && document.body.dataset.page === 'admin-network-network') {
        location.href = 'network-interface-edit.html';
    } else if (control.closest('.modal') && ['关闭', '取消', '保存'].includes(control.textContent.trim())) {
        location.href = 'network-interfaces.html';
    } else if (control.getAttribute('href') === '#') {
        event.preventDefault();
    }
});

document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    toggleDrawer(false);
    document.querySelector('#helpModal')?.classList.replace('flex', 'hidden');
});

const mobileBar = document.querySelector('#mobileNavbar');
if (mobileBar) {
    let previousY = window.scrollY;
    window.addEventListener('scroll', () => {
        mobileBar.style.transform = scrollY > previousY && scrollY > 100 ? 'translateY(100%)' : '';
        previousY = scrollY;
    }, {passive: true});
}

document.addEventListener('click', event => {
    const tab = event.target.closest('.cbi-tabmenu li');
    if (tab) {
        const menu = tab.parentElement;
        const container = menu.nextElementSibling;
        const panels = container ? [...container.children] : [];
        const tabs = [...menu.children];
        if (panels.length === tabs.length) {
            tabs.forEach((item, index) => {
                item.className = item === tab ? 'cbi-tab' : 'cbi-tab-disabled';
                panels[index].dataset.tabActive = String(item === tab);
            });
        }
    }
    const toggle = event.target.closest('.cbi-title [data-indicator="poll-status"]');
    if (toggle) {
        const section = toggle.closest('.cbi-section');
        const content = section.querySelector('.cbi-title + div');
        if (content) {
            content.hidden = !content.hidden;
            toggle.textContent = content.hidden ? '显示' : '隐藏';
        }
    }
    if (event.target.closest('.orion-logs-wrap-btn')) {
        const log = document.querySelector('#syslog');
        const active = log.classList.toggle('is-wrapped');
        log.wrap = active ? 'soft' : 'off';
        event.target.textContent = active ? '自动换行：开' : '自动换行：关';
    }
});

const firewallFilter = document.querySelector('.orion-fw-search input');
firewallFilter?.addEventListener('input', () => {
    const query = firewallFilter.value.trim().toLowerCase();
    for (const row of document.querySelectorAll('.nft-rules tr:not(.table-titles)')) {
        row.hidden = !row.textContent.toLowerCase().includes(query);
    }
});

const log = document.querySelector('#syslog');
if (log) {
    const lines = log.value.split('\n');
    const filter = document.querySelector('#logTextFilter');
    const severity = document.querySelector('#logSeveritySelect');
    const facility = document.querySelector('#logFacilitySelect');
    const limit = document.querySelector('#logMaxRows');
    const panel = document.querySelector('.orion-logs-panel');
    const invert = {keyword: false, severity: false, facility: false};
    function applyLogFilters() {
        const query = filter.value.toLowerCase();
        const count = Math.max(1, Number(limit.value) || 1000);
        const visible = lines.filter(line =>
            (!query || (line.toLowerCase().includes(query) !== invert.keyword)) &&
            (severity.value === 'any' || (line.includes('.' + severity.value + ' ') !== invert.severity)) &&
            (facility.value === 'any' || (line.includes(' ' + facility.value + '.') !== invert.facility))
        ).slice(-count);
        log.value = visible.join('\n');
        log.rows = Math.max(2, visible.length);
        document.querySelector('#orionLogsCount').textContent = 'syslog · ' + visible.length + ' / ' + count + ' 行';
        for (const chip of panel.querySelectorAll('.orion-logs-sev-chip')) {
            const key = chip.querySelector('span:not(.orion-dot)').textContent;
            chip.classList.toggle('active', key === (severity.value === 'any' ? '全部' : severity.value));
        }
    }
    panel.addEventListener('input', applyLogFilters);
    panel.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.matches('.orion-logs-sev-chip')) {
            const key = button.querySelector('span:not(.orion-dot)').textContent;
            severity.value = key === '全部' ? 'any' : key;
        } else if (button.matches('.orion-logs-seg-btn')) {
            invert.keyword = button.textContent === '排除';
            for (const sibling of button.parentElement.children) sibling.classList.toggle('active', sibling === button);
        } else if (button.matches('.orion-logs-ex-btn')) {
            const key = button.parentElement.contains(severity) ? 'severity' : 'facility';
            invert[key] = !invert[key];
            button.classList.toggle('active', invert[key]);
        } else if (button.textContent.includes('重置')) {
            severity.value = facility.value = 'any';
            filter.value = limit.value = '';
            invert.keyword = invert.severity = invert.facility = false;
            panel.querySelectorAll('.orion-logs-ex-btn').forEach(node => node.classList.remove('active'));
            for (const node of panel.querySelectorAll('.orion-logs-seg-btn')) node.classList.toggle('active', node.textContent === '包含');
        } else if (button.textContent.includes('底部')) {
            document.querySelector('.orion-logs-term-foot').scrollIntoView();
        } else if (button.textContent.includes('顶部')) {
            panel.scrollIntoView();
        }
        applyLogFilters();
    });
    document.querySelector('.orion-logs-foot-top')?.addEventListener('click', () => panel.scrollIntoView());
    for (const button of document.querySelectorAll('.orion-logs-tool-btn')) {
        button.addEventListener('click', async () => {
            if (button.textContent === '下载 .log') {
                const url = URL.createObjectURL(new Blob([log.value], {type: 'text/plain'}));
                const link = document.createElement('a');
                link.href = url;
                link.download = 'orion-demo.log';
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            } else if (navigator.clipboard) {
                try {
                    await navigator.clipboard.writeText(log.value);
                    button.textContent = '已复制';
                    setTimeout(() => { button.textContent = '复制'; }, 1200);
                } catch {
                    log.select();
                }
            }
        });
    }
}
