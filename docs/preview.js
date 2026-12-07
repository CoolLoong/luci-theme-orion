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
            log.scrollTop = log.scrollHeight;
        } else if (button.textContent.includes('顶部')) {
            log.scrollTop = 0;
        }
        applyLogFilters();
    });
    document.querySelector('.orion-logs-foot-top')?.addEventListener('click', () => { log.scrollTop = 0; });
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

const _ = key => ({Address:'地址',Protocol:'协议',Hostname:'主机名','IPv4 address':'IPv4 地址','IPv6 address':'IPv6 地址','Remaining time':'剩余时间',Details:'详情','DHCPv6 Statistics':'DHCPv6 统计信息'})[key] || key;
class PreviewLayout {
        handleOverview() {
            const main = document.querySelector('#maincontent');
            if (!main || !['', 'admin', 'admin-status', 'admin-status-overview'].includes(document.body.dataset.page)) return;

            const expanded = new Set();
            const makeToggle = (container, key, label) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'orion-disclosure';
                button.textContent = label;
                const setOpen = open => {
                    container.toggleAttribute('data-orion-expanded', open);
                    button.setAttribute('aria-expanded', String(open));
                };
                setOpen(expanded.has(key));
                button.addEventListener('click', () => {
                    if (expanded.has(key)) expanded.delete(key);
                    else expanded.add(key);
                    setOpen(expanded.has(key));
                });
                return button;
            };

            const enhance = () => {
                this.overviewObserver.disconnect();
                for (const [index, box] of main.querySelectorAll('.network-status-table > .ifacebox').entries()) {
                    const head = box.querySelector('.ifacebox-head');
                    const body = box.querySelector('.ifacebox-body');
                    if (!head || !body || head.querySelector('.orion-disclosure')) continue;
                    const fields = [...body.querySelectorAll(':scope > span > .nowrap')];
                    const fieldValue = label => {
                        const field = fields.find(el => el.firstElementChild?.textContent.trim() === label + ':');
                        return field ? field.textContent.slice(field.firstElementChild.textContent.length).trim() : '';
                    };
                    const name = head.textContent.trim();
                    const address = fieldValue(_('Address'));
                    const device = body.querySelector('.ifacebadge')?.textContent.trim();
                    const key = JSON.stringify([name, device || address || index]);
                    const button = makeToggle(box, key, name);
                    const summary = document.createElement('span');
                    summary.className = 'orion-uplink-summary';
                    summary.textContent = address || fieldValue(_('Protocol'));
                    button.append(summary);
                    head.append(button);

                    const stats = fields.find(el => el.firstElementChild?.textContent.trim() === _('DHCPv6 Statistics') + ':');
                    const counters = stats?.querySelector('.cbi-tooltip');
                    if (counters) {
                        const details = document.createElement('details');
                        const caption = document.createElement('summary');
                        const statsKey = 'stats:' + key;
                        caption.textContent = _('DHCPv6 Statistics');
                        details.className = 'orion-dhcp-stats';
                        details.open = expanded.has(statsKey);
                        details.append(caption, ...counters.childNodes);
                        details.addEventListener('toggle', () => {
                            if (!details.isConnected) return;
                            if (details.open) expanded.add(statsKey);
                            else expanded.delete(statsKey);
                        });
                        stats.replaceWith(details);
                    }
                }

                for (const table of main.querySelectorAll('#status_leases, #status_leases6')) {
                    const headings = [...table.querySelectorAll('th')].map(th => th.textContent.trim());
                    const host = headings.indexOf(_('Hostname'));
                    const ip = headings.indexOf(_(table.id === 'status_leases6' ? 'IPv6 address' : 'IPv4 address'));
                    const time = headings.indexOf(_('Remaining time'));
                    if ([host, ip, time].includes(-1)) continue;
                    table.classList.add('orion-lease-list');
                    for (const row of table.rows) {
                        if (row.querySelector('th, .orion-disclosure') || row.classList.contains('placeholder') || !row.cells[time]) continue;
                        const name = row.cells[host].textContent.trim();
                        const key = JSON.stringify([table.id, row.cells[ip].textContent, name]);
                        row.cells[host].classList.add('orion-lease-host');
                        row.cells[ip].classList.add('orion-lease-ip');
                        row.cells[time].classList.add('orion-lease-time');
                        const button = makeToggle(row, key, _('Details'));
                        button.setAttribute('aria-label', name + ' · ' + _('Details'));
                        row.cells[host].append(button);
                    }
                }
                this.overviewObserver.observe(main, {childList: true, subtree: true});
            };
            this.overviewObserver = new MutationObserver(enhance);
            enhance();
        }

        handlePackageList() {
            if (document.body.dataset.page !== 'admin-system-package-manager') return;

            const mount = () => {
                const table = document.getElementById('packages');
                const top = table?.previousElementSibling?.querySelector('.pager');
                const bottom = table?.nextElementSibling?.querySelector('.pager');
                if (!top || !bottom) return;
                this.packageObserver.disconnect();

                const down = document.createElement('button');
                const up = document.createElement('button');
                for (const button of [down, up]) {
                    button.type = 'button';
                    button.className = 'btn orion-list-jump';
                    button.setAttribute('aria-controls', table.id);
                }
                down.textContent = '↓ 到底部';
                up.textContent = '↑ 回到顶部';
                top.append(down);
                bottom.append(up);

                const jump = (target, block) => {
                    target.focus({ preventScroll: true });
                    target.scrollIntoView({ behavior: 'instant', block });
                };
                down.addEventListener('click', () => jump(up, 'end'));
                up.addEventListener('click', () => jump(down, 'start'));

                this.updatePackageJumps = () => {
                    const available = window.innerHeight - document.querySelector('header').offsetHeight -
                        document.getElementById('mobileNavbar').offsetHeight - top.offsetHeight;
                    down.hidden = up.hidden = table.offsetHeight <= available;
                };
                this.packageSizeObserver = new ResizeObserver(this.updatePackageJumps);
                this.packageSizeObserver.observe(table);
                window.addEventListener('resize', this.updatePackageJumps);
                this.updatePackageJumps();
            };

            this.packageObserver = new MutationObserver(mount);
            this.packageObserver.observe(document.getElementById('maincontent'), { childList: true, subtree: true });
            mount();
        }

}
const previewLayout = new PreviewLayout();
previewLayout.handleOverview();
previewLayout.handlePackageList();
window.matchMedia('(min-width: 64rem)').addEventListener('change', event => {if(event.matches) toggleDrawer(false)});

if (document.querySelector('#packages')) {
    const table = document.querySelector('#packages');
    const pager = [...document.querySelectorAll('.controls > .pager')];
    const filter = document.querySelector('input[name="filter"]');
    const labels = [...table.querySelectorAll('th')].map(cell => cell.textContent.trim());
    const modes = [...document.querySelectorAll('.mode [data-mode]')];
    const builtin = ['apk-openssl','base-files','busybox','dnsmasq','dropbear','firewall4','fstools','libc','libubox','luci-base','luci-theme-orion','netifd','procd','rpcd','ubus','uci','uhttpd'];
    const packages = [...builtin, ...Array.from({length:89}, (_, index) => 'sample-module-'+String(index+1).padStart(2,'0'))];
    let mode = 'available', offset = 0;
    function display() {
        const list = mode === 'installed' ? packages.filter(name => name.includes(filter.value.trim().toLowerCase())) : [];
        table.querySelectorAll('tr:not(.cbi-section-table-titles)').forEach(row => row.remove());
        if(!list.length){
            const row=table.insertRow();row.className='tr placeholder';
            const cell=row.insertCell();cell.className='td';cell.textContent='无可用信息';
        }
        for(const name of list.slice(offset,offset+100)){
            const row=table.insertRow();row.className='tr';
            [name, name==='luci-theme-orion'?orionVersion+'-r1':'1.0-r1','24 KiB',name.startsWith('sample-')?'示例扩展模块':'系统组件','移除…'].forEach((v,i)=>{
                const cell=row.insertCell();cell.className=['td col-2 left','td col-2 left version','td col-1 center size','td col-10 left','td right cbi-section-actions'][i];cell.dataset.title=labels[i];
                if(i===4){const b=document.createElement('button');b.className='btn cbi-button-negative';b.textContent=v;cell.append(b)}else cell.textContent=v;
            });
        }
        modes.forEach(t=>t.className=t.dataset.mode===mode?'cbi-tab':'cbi-tab-disabled');
        pager.forEach(p=>{p.querySelector('.text').textContent=list.length?'正在显示 '+(offset+1)+'–'+Math.min(offset+100,list.length)+'，共 '+list.length:'没有软件包';p.querySelector('.prev').disabled=offset===0;p.querySelector('.next').disabled=offset+100>=list.length});
    }
    modes.forEach(t=>t.addEventListener('click',e=>{e.preventDefault();mode=t.dataset.mode;offset=0;display()}));
    pager.forEach(p=>{p.querySelector('.prev').onclick=()=>{offset=Math.max(0,offset-100);display()};p.querySelector('.next').onclick=()=>{offset+=100;display()}});
    filter.addEventListener('input',()=>{offset=0;display()});
    document.querySelector('#filter-label + .control-group button').onclick=()=>{filter.value='';offset=0;display()};
    if(location.search.includes('installed'))mode='installed';
    display();
}

const state=document.body.dataset.previewState;
if(state==='devices')document.querySelector('#view .cbi-tabmenu [data-tab="device"] a')?.click();
if(state==='packages')document.querySelector('.mode [data-mode="installed"] a')?.click();
if(state==='leases')document.querySelector('#status_leases button.orion-disclosure')?.click();
if(state==='stats'){const detail=document.querySelector('.orion-dhcp-stats');if(detail){detail.closest('.ifacebox').querySelector('button').click();detail.open=true}}
const landmark={stats:'.network-status-table','wol-target':'#cbi-luci-wol-target',uplinks:'.network-status-table',leases:'#status_leases',ddns:'#cbi-ddns-service',packages:'#packages'};
if(landmark[state])window.addEventListener('load',()=>requestAnimationFrame(()=>{
    const target=document.querySelector(landmark[state]);
    if(target)window.scrollTo({top:Math.max(0,target.getBoundingClientRect().top+scrollY-(state==='packages'?128:80)),behavior:'instant'});
}));
