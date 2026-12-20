/**
 * Orion App - Single consolidated class
 */
(function (window, document) {
    'use strict';

    class OrionApp {
        constructor() {
            this.isInitialized = false;
            this.overviewObserver = null;
            this.firewallObserver = null;
            this.logsObserver = null;
            this.logsPollTimer = null;
            this.tableObserver = null;
        }

        init() {
            if (this.isInitialized) return;
            this.onReady(() => {
                this.handleOverview();
                this.handlePackageList();
                this.handleLogsPage();
                this.handleEmptyTables();
            });
            this.onLoad(() => {
                this.handleFirewallPage();
                this.handleLogsPage();
                this.handleEmptyTables();
                console.log('📱 Orion App loaded!');
            });
            this.isInitialized = true;
            console.log('🚀 Orion App initialized');
        }

        onReady(cb) {
            if (document.readyState === 'loading') {
                const handler = () => {
                    cb();
                    document.removeEventListener('DOMContentLoaded', handler);
                };
                document.addEventListener('DOMContentLoaded', handler, { once: true });
            } else {
                cb();
            }
        }

        onLoad(cb) {
            const handler = () => {
                cb();
                window.removeEventListener('load', handler);
            };
            window.addEventListener('load', handler, { once: true });
        }

        handleOverview() {
            const main = document.querySelector('#maincontent');
            const page = document.body.dataset.page || '';
            const isOverview = ['', 'admin', 'admin-status', 'admin-status-overview'].includes(page);
            const isDhcp = page === 'admin-network-dhcp';
            if (!main || (!isOverview && !isDhcp)) return;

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
                if (isOverview) for (const [index, box] of main.querySelectorAll('.network-status-table > .ifacebox').entries()) {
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

                for (const table of main.querySelectorAll('#status_leases, #status_leases6, #lease_status_table, #lease6_status_table')) {
                    const headings = [...table.querySelectorAll('th')].map(th => th.textContent.trim());
                    const host = headings.indexOf(_('Hostname'));
                    const ip = headings.indexOf(_((table.id === 'status_leases6' || table.id === 'lease6_status_table') ? 'IPv6 address' : 'IPv4 address'));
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

        handleFirewallPage() {
            if (!window.location.pathname.includes("/cgi-bin/luci/admin/status/firewall")) {
                return;
            }

            // Helper function to remove elements
            const processElements = () => {
                try {
                    const styleElement = document.querySelector("#view > div > style");
                    if (styleElement) {
                        styleElement.remove();
                    }
                } catch (error) {
                    console.warn('Failed to remove style element on firewall page:', error);
                }

                try {
                    const nftSetItems = document.querySelectorAll(".nft-set-items");
                    nftSetItems.forEach((element) => {
                        if (element && element.parentNode) {
                            element.remove();
                        }
                    });
                } catch (error) {
                    console.warn('Failed to remove .nft-set-items on firewall page:', error);
                }

                try {
                    const nftSets = document.querySelectorAll(".nft-set.cbi-tooltip-container");
                    const textNodesToRemove = [];
                    for (const container of nftSets) {
                        for (const childNode of container.childNodes) {
                            if (childNode.nodeName === "#text") {
                                textNodesToRemove.push(childNode);
                            }
                        }
                    }
                    textNodesToRemove.forEach((node) => {
                        if (node && node.parentNode) {
                            node.remove();
                        }
                    });
                } catch (error) {
                    console.warn('Failed to remove text nodes on firewall page:', error);
                }

                // Process .ifacebadge elements
                try {
                    const ifacebadges = document.querySelectorAll(".ifacebadge");
                    ifacebadges.forEach((badge) => {
                        const strongElement = badge.querySelector('strong');
                        if (!strongElement) return;

                        const strongValue = strongElement.textContent.trim();
                        // Only process if strong contains 'xt' or 'vmap'
                        if (strongValue !== 'xt' && strongValue !== 'vmap') {
                            return;
                        }

                        // Remove { and } text nodes
                        const textNodesToRemove = [];
                        for (const childNode of badge.childNodes) {
                            if (childNode.nodeName === "#text") {
                                const text = childNode.textContent.trim();
                                if (text === '{' || text === '}') {
                                    textNodesToRemove.push(childNode);
                                }
                            }
                        }
                        textNodesToRemove.forEach((node) => {
                            if (node && node.parentNode) {
                                node.remove();
                            }
                        });

                        // Extract data-tooltip and replace strong content
                        const tooltip = badge.getAttribute('data-tooltip');
                        if (tooltip) {
                            try {
                                // Decode HTML entities
                                const decoded = tooltip.replace(/&quot;/g, '"')
                                    .replace(/&apos;/g, "'")
                                    .replace(/&lt;/g, '<')
                                    .replace(/&gt;/g, '>')
                                    .replace(/&amp;/g, '&');

                                // Try to parse and format as JSON
                                try {
                                    const jsonObj = JSON.parse(decoded);
                                    // Format with indentation for better readability
                                    const formatted = JSON.stringify(jsonObj, null, 2);

                                    // Replace strong with pre/code for better formatting
                                    const codeElement = document.createElement('code');
                                    codeElement.className = 'text-xs whitespace-pre-wrap break-all';
                                    codeElement.textContent = formatted;

                                    strongElement.replaceWith(codeElement);
                                } catch (jsonError) {
                                    // If not valid JSON, just use decoded string
                                    strongElement.textContent = decoded;
                                }
                            } catch (e) {
                                console.warn('Failed to process tooltip for ifacebadge:', e);
                            }
                        }
                    });
                } catch (error) {
                    console.warn('Failed to process .ifacebadge elements on firewall page:', error);
                }
                this.enhanceFirewallView();
            };

            // Remove existing elements immediately
            processElements();

            // Watch for dynamically added elements using MutationObserver
            const targetNode = document.querySelector("#view") || document.body;
            const observer = new MutationObserver((mutations) => {
                let shouldProcess = false;
                for (const mutation of mutations) {
                    if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                        for (const node of mutation.addedNodes) {
                            if (node.nodeType === Node.ELEMENT_NODE) {
                                if (node.classList && (node.classList.contains('nft-set-items') ||
                                    node.classList.contains('nft-set') ||
                                    node.classList.contains('nft-table') ||
                                    node.classList.contains('nft-chain') ||
                                    node.classList.contains('ifacebadge'))) {
                                    shouldProcess = true;
                                    break;
                                }
                                if (node.querySelector && (node.querySelector('.nft-set-items') ||
                                    node.querySelector('.nft-set.cbi-tooltip-container') ||
                                    node.querySelector('.nft-table') ||
                                    node.querySelector('.nft-chain') ||
                                    node.querySelector('.ifacebadge'))) {
                                    shouldProcess = true;
                                    break;
                                }
                            }
                        }
                    }
                    if (shouldProcess) break;
                }
                if (shouldProcess) {
                    processElements();
                }
            });

            observer.observe(targetNode, {
                childList: true,
                subtree: true
            });

            if (!this.firewallObserver) {
                this.firewallObserver = observer;
            }
        }

        enhanceFirewallView() {
            const view = document.querySelector('#view');
            if (!view) return;
            const tables = view.querySelectorAll('.nft-table');
            if (!tables.length) return;

            tables.forEach((tableEl) => {
                if (tableEl.dataset.orionFwEnhanced !== '1') {
                    tableEl.dataset.orionFwEnhanced = '1';
                    const h3 = tableEl.querySelector(':scope > h3');
                    if (h3) {
                        const rawTitle = h3.textContent.trim();
                        const m = rawTitle.match(/"([^"]+)"/);
                        const tableName = m ? m[1] : 'fw4';
                        const chains = tableEl.querySelectorAll('.nft-chain');
                        const rules = tableEl.querySelectorAll('table.nft-rules tr.tr:not(.table-titles)');
                        const realRules = Array.from(rules).filter((r) => !r.querySelector('td[colspan]'));

                        const bar = document.createElement('div');
                        bar.className = 'orion-fw-topbar';

                        const left = document.createElement('div');
                        left.className = 'orion-fw-title-group';

                        const titleSpan = document.createElement('span');
                        titleSpan.className = 'orion-fw-title';
                        titleSpan.textContent = rawTitle.replace(/\s*"[^"]+"\s*/, '').trim() || rawTitle;

                        const tag = document.createElement('span');
                        tag.className = 'orion-fw-table-tag';
                        tag.innerHTML = '<span class="orion-fw-tag-muted">nft</span><span></span>';
                        tag.lastElementChild.textContent = tableName;

                        const stats = document.createElement('span');
                        stats.className = 'orion-fw-stats';
                        stats.textContent = `${chains.length} 条链 · ${realRules.length} 条规则`;

                        left.append(titleSpan, tag, stats);

                        const searchWrap = document.createElement('div');
                        searchWrap.className = 'orion-fw-search';
                        searchWrap.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="M20 20L16.2 16.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
                        const searchInput = document.createElement('input');
                        searchInput.type = 'text';
                        searchInput.placeholder = '筛选链名、接口、端口或注释...';
                        searchInput.addEventListener('input', () => {
                            const q = searchInput.value.trim().toLowerCase();
                            tableEl.querySelectorAll('.nft-chain').forEach((chainEl) => {
                                const chainName = (chainEl.dataset.orionChainName || '').toLowerCase();
                                const chainMatch = q && chainName.includes(q);
                                let visibleRows = 0;
                                chainEl.querySelectorAll('table.nft-rules tr.tr:not(.table-titles)').forEach((row) => {
                                    if (!q || chainMatch || row.textContent.toLowerCase().includes(q)) {
                                        row.style.display = '';
                                        visibleRows++;
                                    } else {
                                        row.style.display = 'none';
                                    }
                                });
                                chainEl.style.display = (!q || chainMatch || visibleRows > 0) ? '' : 'none';
                            });
                        });
                        searchWrap.appendChild(searchInput);

                        bar.append(left, searchWrap);
                        h3.replaceWith(bar);
                    }
                }

                tableEl.querySelectorAll('.nft-chain').forEach((chainEl, chainIdx) => {
                    if (chainEl.dataset.orionChainEnhanced === '1') return;
                    chainEl.dataset.orionChainEnhanced = '1';
                    if (chainIdx === 0) chainEl.classList.add('orion-card-featured');

                    const h4 = chainEl.querySelector(':scope > h4');
                    const hookEl = chainEl.querySelector(':scope > .nft-chain-hook');
                    if (h4) {
                        const raw = h4.textContent.trim();
                        const nameMatch = raw.match(/"([^"]+)"/);
                        const chainName = nameMatch ? nameMatch[1] : raw;
                        const chainDesc = raw.replace(/\s*"[^"]+"\s*/, '').trim();
                        chainEl.dataset.orionChainName = chainName;

                        const header = document.createElement('div');
                        header.className = 'orion-chain-header';
                        header.id = h4.id || '';

                        const idGroup = document.createElement('div');
                        idGroup.className = 'orion-chain-id';
                        const nameEl = document.createElement('span');
                        nameEl.className = 'orion-chain-name';
                        nameEl.textContent = chainName;
                        idGroup.appendChild(nameEl);

                        if (chainDesc && chainDesc !== chainName) {
                            const descEl = document.createElement('span');
                            descEl.className = 'orion-chain-desc';
                            descEl.textContent = chainDesc;
                            idGroup.appendChild(descEl);
                        }

                        const metaGroup = document.createElement('div');
                        metaGroup.className = 'orion-chain-meta';

                        if (hookEl) {
                            const items = hookEl.querySelectorAll('li');
                            if (items[0]) {
                                const strongs = items[0].querySelectorAll('strong');
                                if (strongs[0]) {
                                    const chip = document.createElement('span');
                                    chip.className = 'orion-meta-chip';
                                    chip.innerHTML = '<span class="orion-meta-k">HOOK</span><span class="orion-meta-v"></span>';
                                    chip.lastElementChild.textContent = strongs[0].textContent.trim();
                                    metaGroup.appendChild(chip);
                                }
                                if (strongs[1]) {
                                    const chip = document.createElement('span');
                                    chip.className = 'orion-meta-chip';
                                    chip.innerHTML = '<span class="orion-meta-k">PRIO</span><span class="orion-meta-v"></span>';
                                    chip.lastElementChild.textContent = strongs[1].textContent.trim();
                                    metaGroup.appendChild(chip);
                                }
                            }
                            if (items[1]) {
                                const pStrong = items[1].querySelector('strong');
                                if (pStrong) {
                                    const pVal = pStrong.textContent.trim().toLowerCase();
                                    const isDrop = pVal === 'drop' || pVal === 'reject';
                                    const chip = document.createElement('span');
                                    chip.className = 'orion-meta-chip';
                                    chip.dataset.policy = isDrop ? 'drop' : 'accept';
                                    chip.innerHTML = '<span class="orion-meta-k">POLICY</span><span class="orion-meta-dot"></span><span class="orion-meta-v"></span>';
                                    chip.lastElementChild.textContent = pStrong.textContent.trim();
                                    metaGroup.appendChild(chip);
                                }
                            }
                            hookEl.remove();
                        }

                        header.append(idGroup, metaGroup);
                        h4.replaceWith(header);
                    }

                    const rows = chainEl.querySelectorAll('table.nft-rules tr.tr:not(.table-titles)');
                    let idx = 0;
                    rows.forEach((row) => {
                        const cells = row.querySelectorAll(':scope > td');
                        if (cells.length < 2) return;
                        idx++;
                        const matchTd = cells[0];
                        const actionTd = cells[1];

                        const matchWrap = document.createElement('div');
                        matchWrap.className = 'orion-rule-match-cell';

                        const numEl = document.createElement('span');
                        numEl.className = 'orion-rule-num';
                        numEl.textContent = String(idx).padStart(2, '0');

                        const chipsWrap = document.createElement('div');
                        chipsWrap.className = 'orion-rule-chips';

                        let counterNode = null;
                        Array.from(matchTd.childNodes).forEach((child) => {
                            if (child.nodeType === Node.ELEMENT_NODE && child.classList.contains('nft-counter')) {
                                const tip = child.querySelector('.cbi-tooltip');
                                const varEl = child.querySelector('var');
                                const counterSpan = document.createElement('span');
                                counterSpan.className = 'orion-rule-counter';
                                const tipText = tip ? tip.textContent.trim() : '';
                                const bytesText = varEl ? varEl.textContent.trim() : '';
                                const pktsMatch = tipText.match(/([\d.]+\s*[kMGT]?)\s*(?:Packets|packets|数据包)/i);
                                counterSpan.textContent = pktsMatch ? `${pktsMatch[1]} pkts · ${bytesText}` : (bytesText || tipText);
                                if (tipText) counterSpan.title = tipText;
                                counterNode = counterSpan;
                                child.remove();
                                return;
                            }
                            if (child.nodeType === Node.ELEMENT_NODE && child.classList.contains('nft-comment')) {
                                const tip = child.querySelector('.cbi-tooltip');
                                const rawComment = tip ? tip.textContent.replace(/^[^:：]+[:：]\s*/, '').trim() : '';
                                if (rawComment) {
                                    const varEl = child.querySelector('var');
                                    if (varEl) varEl.textContent = `# ${rawComment}`;
                                    child.title = rawComment;
                                }
                                chipsWrap.appendChild(child);
                                return;
                            }
                            if (child.nodeType === Node.ELEMENT_NODE && child.classList.contains('ifacebadge')) {
                                if (child.querySelector('var') && child.querySelector('strong')) {
                                    child.classList.add('orion-kv-chip');
                                }
                                chipsWrap.appendChild(child);
                            } else if (child.nodeType === Node.ELEMENT_NODE) {
                                chipsWrap.appendChild(child);
                            }
                        });

                        matchWrap.append(numEl, chipsWrap);
                        if (counterNode) matchWrap.appendChild(counterNode);
                        matchTd.innerHTML = '';
                        matchTd.appendChild(matchWrap);

                        const actWrap = document.createElement('div');
                        actWrap.className = 'orion-rule-actions-cell';
                        Array.from(actionTd.querySelectorAll(':scope > .ifacebadge')).forEach((badge) => {
                            const txt = badge.textContent.trim().toLowerCase();
                            const hasJump = Boolean(badge.querySelector('a[href^="#"]'));
                            if (hasJump || txt.includes('jump') || txt.includes('goto') || txt.includes('继续') || txt.includes('跳转')) {
                                badge.dataset.verdict = 'jump';
                            } else if (txt.includes('drop') || txt.includes('丢弃')) {
                                badge.dataset.verdict = 'drop';
                            } else if (txt.includes('reject') || txt.includes('拒绝')) {
                                badge.dataset.verdict = 'reject';
                            } else if (txt.includes('accept') || txt.includes('接受') || txt.includes('放行')) {
                                badge.dataset.verdict = 'accept';
                            } else {
                                badge.dataset.verdict = 'other';
                            }
                            actWrap.appendChild(badge);
                        });
                        if (actWrap.children.length > 0) {
                            actionTd.innerHTML = '';
                            actionTd.appendChild(actWrap);
                        }
                    });
                });
            });
        }

        handleLogsPage() {
            if (!window.location.pathname.includes('/cgi-bin/luci/admin/status/logs')) {
                return;
            }

            const enhance = () => {
                const content = document.getElementById('content_syslog');
                const textarea = document.getElementById('syslog');
                if (!content || !textarea || content.dataset.orionLogsEnhanced === '1') return;

                const facInv = document.getElementById('invertLogFacilitySearch');
                const facSel = document.getElementById('logFacilitySelect');
                const sevInv = document.getElementById('invertLogSeveritySearch') || document.getElementById('invertSeverity');
                const sevSel = document.getElementById('logSeveritySelect');
                const txtInv = document.getElementById('invertLogTextSearch');
                const txtInp = document.getElementById('logTextFilter');
                const maxRows = document.getElementById('logMaxRows');
                const rangeInv = document.getElementById('invertLogRangeTime');
                const fromTime = document.getElementById('logFromTime');
                const toTime = document.getElementById('logToTime');
                const sortInv = document.getElementById('invertAscendingSort');
                const isDmesg = Boolean(fromTime && toTime && !facSel && !maxRows);
                if (!sevSel || !txtInp || (!isDmesg && (!facSel || !maxRows))) return;

                content.dataset.orionLogsEnhanced = '1';

                const view = document.getElementById('view');
                const h2 = view ? view.querySelector(':scope > h2') : null;
                const descr = content.querySelector('.cbi-section-descr');
                const descrText = descr ? descr.textContent.trim() : '';

                const topbar = document.createElement('div');
                topbar.className = 'orion-logs-topbar';

                const titleGroup = document.createElement('div');
                titleGroup.className = 'orion-logs-title-group';
                if (h2) titleGroup.appendChild(h2);

                const streamBadge = document.createElement('span');
                streamBadge.className = 'orion-logs-stream-badge';
                streamBadge.innerHTML = `<span class="orion-logs-live-dot"></span><span id="orionLogsCount">${isDmesg ? 'dmesg' : 'syslog'}</span>`;
                titleGroup.appendChild(streamBadge);

                const headerActions = document.createElement('div');
                headerActions.className = 'orion-logs-header-actions';

                const copyBtn = document.createElement('button');
                copyBtn.type = 'button';
                copyBtn.className = 'btn orion-logs-tool-btn';
                copyBtn.textContent = '复制';
                copyBtn.addEventListener('click', async () => {
                    try {
                        await navigator.clipboard.writeText(textarea.value || '');
                        copyBtn.textContent = '已复制';
                        setTimeout(() => { copyBtn.textContent = '复制'; }, 1400);
                    } catch {}
                });

                const dlBtn = document.createElement('button');
                dlBtn.type = 'button';
                dlBtn.className = 'btn orion-logs-tool-btn';
                dlBtn.textContent = '下载 .log';
                dlBtn.addEventListener('click', () => {
                    const blob = new Blob([textarea.value || ''], { type: 'text/plain;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `orion-${isDmesg ? 'dmesg' : 'syslog'}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.log`;
                    a.click();
                    URL.revokeObjectURL(url);
                });

                headerActions.append(copyBtn, dlBtn);
                topbar.append(titleGroup, headerActions);

                const panel = document.createElement('div');
                panel.className = 'orion-logs-panel orion-card-featured';

                const row1 = document.createElement('div');
                row1.className = 'orion-logs-row1';

                const kwWrap = document.createElement('div');
                kwWrap.className = 'orion-logs-compound orion-logs-kw';

                const modeSeg = document.createElement('div');
                modeSeg.className = 'orion-logs-seg';
                const incBtn = document.createElement('button');
                incBtn.type = 'button';
                incBtn.className = 'orion-logs-seg-btn active';
                incBtn.textContent = '包含';
                const excBtn = document.createElement('button');
                excBtn.type = 'button';
                excBtn.className = 'orion-logs-seg-btn';
                excBtn.textContent = '排除';

                const syncTxtInv = () => {
                    const excluded = Boolean(txtInv && txtInv.checked);
                    incBtn.classList.toggle('active', !excluded);
                    excBtn.classList.toggle('active', excluded);
                    kwWrap.classList.toggle('is-excluded', excluded);
                };
                incBtn.addEventListener('click', () => {
                    if (txtInv && txtInv.checked) {
                        txtInv.checked = false;
                        txtInv.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    syncTxtInv();
                });
                excBtn.addEventListener('click', () => {
                    if (txtInv && !txtInv.checked) {
                        txtInv.checked = true;
                        txtInv.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    syncTxtInv();
                });
                modeSeg.append(incBtn, excBtn);

                txtInp.placeholder = isDmesg
                    ? '过滤关键字、驱动或子系统（如 eth / usb / nvme）...'
                    : '过滤关键字、进程名（如 netifd / dnsmasq）...';
                if (txtInv) txtInv.classList.add('orion-sr-checkbox');
                kwWrap.append(modeSeg, txtInp);
                if (txtInv) kwWrap.appendChild(txtInv);
                syncTxtInv();

                const makeSelectCompound = (labelText, invCheckbox, selectEl) => {
                    const box = document.createElement('div');
                    box.className = 'orion-logs-compound orion-logs-select-box';
                    const exBtn = document.createElement('button');
                    exBtn.type = 'button';
                    exBtn.className = 'orion-logs-ex-btn';
                    exBtn.textContent = '!';
                    exBtn.title = `排除所选${labelText}`;
                    const sync = () => {
                        const on = Boolean(invCheckbox && invCheckbox.checked);
                        exBtn.classList.toggle('active', on);
                        box.classList.toggle('is-excluded', on);
                    };
                    exBtn.addEventListener('click', () => {
                        if (invCheckbox) {
                            invCheckbox.checked = !invCheckbox.checked;
                            invCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                        sync();
                    });
                    const lbl = document.createElement('span');
                    lbl.className = 'orion-logs-prefix';
                    lbl.textContent = labelText;
                    selectEl.style.marginBottom = '0';
                    if (invCheckbox) invCheckbox.classList.add('orion-sr-checkbox');
                    box.append(exBtn, lbl, selectEl);
                    if (invCheckbox) box.appendChild(invCheckbox);
                    sync();
                    return { box, sync };
                };

                const sevComp = makeSelectCompound('级别', sevInv, sevSel);
                let facComp = null;
                let rangeSync = null;
                let sortSync = null;

                if (isDmesg) {
                    const rangeBox = document.createElement('div');
                    rangeBox.className = 'orion-logs-compound orion-logs-range-box';
                    const exBtn = document.createElement('button');
                    exBtn.type = 'button';
                    exBtn.className = 'orion-logs-ex-btn';
                    exBtn.textContent = '!';
                    exBtn.title = '排除所选时间区间';
                    rangeSync = () => {
                        const on = Boolean(rangeInv && rangeInv.checked);
                        exBtn.classList.toggle('active', on);
                        rangeBox.classList.toggle('is-excluded', on);
                    };
                    exBtn.addEventListener('click', () => {
                        if (rangeInv) {
                            rangeInv.checked = !rangeInv.checked;
                            rangeInv.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                        rangeSync();
                    });
                    const lbl = document.createElement('span');
                    lbl.className = 'orion-logs-prefix';
                    lbl.textContent = '时间';
                    const sep = document.createElement('span');
                    sep.className = 'orion-logs-range-sep';
                    sep.textContent = '–';
                    fromTime.style.marginBottom = '0';
                    toTime.style.marginBottom = '0';
                    if (rangeInv) rangeInv.classList.add('orion-sr-checkbox');
                    rangeBox.append(exBtn, lbl, fromTime, sep, toTime);
                    if (rangeInv) rangeBox.appendChild(rangeInv);
                    rangeSync();
                    row1.append(kwWrap, sevComp.box, rangeBox);
                } else {
                    facComp = makeSelectCompound('类型', facInv, facSel);
                    const rowsBox = document.createElement('div');
                    rowsBox.className = 'orion-logs-compound orion-logs-rows-box';
                    const rowsLbl = document.createElement('span');
                    rowsLbl.className = 'orion-logs-prefix';
                    rowsLbl.textContent = '行数';
                    maxRows.placeholder = '1000';
                    rowsBox.append(rowsLbl, maxRows);
                    row1.append(kwWrap, facComp.box, sevComp.box, rowsBox);
                }

                const row2 = document.createElement('div');
                row2.className = 'orion-logs-row2';

                const leftBar = document.createElement('div');
                leftBar.className = 'orion-logs-sev-chips';
                let syncSevChips = () => {};

                if (isDmesg) {
                    const sortBtn = document.createElement('button');
                    sortBtn.type = 'button';
                    sortBtn.className = 'orion-logs-sev-chip';
                    if (sortInv) sortInv.classList.add('orion-sr-checkbox');
                    sortSync = () => {
                        const desc = Boolean(sortInv && sortInv.checked);
                        sortBtn.classList.toggle('active', desc);
                        sortBtn.textContent = desc ? '↓ 倒序显示（最新在前）' : '↑ 正序显示（启动在前）';
                    };
                    sortBtn.addEventListener('click', () => {
                        if (sortInv) {
                            sortInv.checked = !sortInv.checked;
                            sortInv.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                        sortSync();
                    });
                    sortSync();
                    leftBar.append(sortBtn);
                    if (sortInv) leftBar.appendChild(sortInv);
                } else {
                    const sevDefs = [
                        { val: 'any', label: '全部', dot: '' },
                        { val: 'err', label: 'err', dot: 'danger' },
                        { val: 'warn', label: 'warn', dot: 'warning' },
                        { val: 'notice', label: 'notice', dot: 'accent' },
                        { val: 'info', label: 'info', dot: 'info' },
                    ];
                    const chipMap = new Map();
                    syncSevChips = () => {
                        const cur = (sevInv && sevInv.checked) ? '' : sevSel.value;
                        chipMap.forEach((btn, val) => btn.classList.toggle('active', val === cur));
                    };
                    sevDefs.forEach((def) => {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = 'orion-logs-sev-chip';
                        btn.innerHTML = `${def.dot ? `<span class="orion-dot orion-dot-${def.dot}"></span>` : ''}<span>${def.label}</span><span class="orion-chip-cnt" data-sev="${def.val}">0</span>`;
                        btn.addEventListener('click', () => {
                            if (sevInv && sevInv.checked) {
                                sevInv.checked = false;
                                sevComp.sync();
                            }
                            sevSel.value = def.val;
                            sevSel.dispatchEvent(new Event('change', { bubbles: true }));
                            syncSevChips();
                        });
                        chipMap.set(def.val, btn);
                        leftBar.appendChild(btn);
                    });
                    sevSel.addEventListener('change', syncSevChips);
                    if (sevInv) sevInv.addEventListener('change', syncSevChips);
                    syncSevChips();
                }

                const navBtns = document.createElement('div');
                navBtns.className = 'orion-logs-nav-btns';
                const goBottomBtn = document.createElement('button');
                goBottomBtn.type = 'button';
                goBottomBtn.className = 'orion-logs-ghost-btn';
                goBottomBtn.textContent = '↓ 跳到底部';
                const goTopBtn = document.createElement('button');
                goTopBtn.type = 'button';
                goTopBtn.className = 'orion-logs-ghost-btn';
                goTopBtn.textContent = '↑ 回到顶部';
                const resetBtn = document.createElement('button');
                resetBtn.type = 'button';
                resetBtn.className = 'orion-logs-ghost-btn';
                resetBtn.textContent = '↻ 重置';
                resetBtn.addEventListener('click', () => {
                    txtInp.value = '';
                    if (txtInv) txtInv.checked = false;
                    if (sevInv) sevInv.checked = false;
                    if (isDmesg) {
                        sevSel.value = '';
                        fromTime.value = '';
                        toTime.value = '';
                        if (rangeInv) rangeInv.checked = false;
                        if (sortInv) sortInv.checked = false;
                        rangeSync();
                        sortSync();
                        sevComp.sync();
                        syncTxtInv();
                        for (const el of [txtInp, fromTime, toTime, sevSel]) {
                            el.dispatchEvent(new Event('input', { bubbles: true }));
                            el.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                    } else {
                        facSel.value = 'any';
                        sevSel.value = 'any';
                        maxRows.value = '';
                        if (facInv) facInv.checked = false;
                        facComp.sync();
                        sevComp.sync();
                        syncTxtInv();
                        syncSevChips();
                        for (const el of [txtInp, maxRows, facSel]) {
                            el.dispatchEvent(new Event('input', { bubbles: true }));
                            el.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                    }
                });
                navBtns.append(goBottomBtn, goTopBtn, resetBtn);

                row2.append(leftBar, navBtns);
                panel.append(row1, row2);

                const termCard = document.createElement('div');
                termCard.className = 'orion-logs-terminal';

                const termHead = document.createElement('div');
                termHead.className = 'orion-logs-term-head';
                termHead.innerHTML = `<span>${isDmesg ? 'DMESG STREAM' : 'SYSLOG STREAM'}</span>`;

                const wrapBtn = document.createElement('button');
                wrapBtn.type = 'button';
                wrapBtn.className = 'orion-logs-wrap-btn';
                wrapBtn.textContent = '自动换行：关';
                wrapBtn.addEventListener('click', () => {
                    const wrapped = textarea.classList.toggle('is-wrapped');
                    textarea.setAttribute('wrap', wrapped ? 'soft' : 'off');
                    wrapBtn.textContent = wrapped ? '自动换行：开' : '自动换行：关';
                });
                termHead.appendChild(wrapBtn);

                const termFoot = document.createElement('div');
                termFoot.className = 'orion-logs-term-foot';
                termFoot.innerHTML = '<span id="orionLogsFootInfo">点击筛选框左侧 [!] 可反选排除该条件</span>';
                const footTopBtn = document.createElement('button');
                footTopBtn.type = 'button';
                footTopBtn.className = 'orion-logs-foot-top';
                footTopBtn.textContent = '↑ 回到顶部';
                footTopBtn.addEventListener('click', () => {
                    textarea.scrollTop = 0;
                });
                termFoot.appendChild(footTopBtn);

                goBottomBtn.addEventListener('click', () => {
                    textarea.scrollTop = textarea.scrollHeight;
                });
                goTopBtn.addEventListener('click', () => {
                    textarea.scrollTop = 0;
                });

                textarea.classList.add('orion-syslog-textarea');
                termCard.append(termHead, textarea, termFoot);

                content.innerHTML = '';
                content.appendChild(topbar);
                if (descrText) {
                    const d = document.createElement('div');
                    d.className = 'orion-logs-descr';
                    d.textContent = descrText;
                    content.appendChild(d);
                }
                content.append(panel, termCard);

                const updateCounts = () => {
                    const raw = textarea.value || '';
                    const lines = raw ? raw.split('\n').filter(Boolean) : [];
                    const countEl = document.getElementById('orionLogsCount');
                    if (countEl) {
                        if (isDmesg) {
                            countEl.textContent = `dmesg · ${lines.length} 行`;
                        } else {
                            const maxVal = maxRows.value || '1000';
                            countEl.textContent = `syslog · ${lines.length} / ${maxVal} 行`;
                        }
                    }
                    if (!isDmesg) {
                        const counts = { any: lines.length, err: 0, warn: 0, notice: 0, info: 0 };
                        for (const line of lines) {
                            if (line.includes('.err') || line.includes('.crit') || line.includes('.alert') || line.includes('.emerg')) counts.err++;
                            else if (line.includes('.warn')) counts.warn++;
                            else if (line.includes('.notice')) counts.notice++;
                            else if (line.includes('.info') || line.includes('.debug')) counts.info++;
                        }
                        panel.querySelectorAll('.orion-chip-cnt').forEach((el) => {
                            const k = el.getAttribute('data-sev');
                            if (k && k in counts) el.textContent = String(counts[k]);
                        });
                    }
                };

                updateCounts();
                if (!this.logsPollTimer) {
                    this.logsPollTimer = window.setInterval(updateCounts, 2000);
                }
            };

            enhance();
            const targetNode = document.querySelector('#view') || document.body;
            if (!this.logsObserver) {
                this.logsObserver = new MutationObserver(() => enhance());
                this.logsObserver.observe(targetNode, { childList: true, subtree: true });
            }
        }

        handleEmptyTables() {
            const main = document.getElementById('maincontent');
            if (!main) return;
            const sync = () => {
                for (const td of main.querySelectorAll('table tr.placeholder > td:only-child')) {
                    const table = td.closest('table');
                    if (!table) continue;
                    const refRow = table.querySelector('tr.table-titles, tr.cbi-section-table-titles, thead tr');
                    const cols = refRow ? refRow.children.length : 0;
                    if (cols > 1 && td.colSpan !== cols) td.colSpan = cols;
                }
            };
            sync();
            if (!this.tableObserver) {
                this.tableObserver = new MutationObserver(sync);
                this.tableObserver.observe(main, { childList: true, subtree: true });
            }
        }

        destroy() {
            this.overviewObserver?.disconnect();
            this.packageObserver?.disconnect();
            this.packageSizeObserver?.disconnect();
            this.tableObserver?.disconnect();
            if (this.updatePackageJumps) window.removeEventListener('resize', this.updatePackageJumps);
            if (this.firewallObserver) {
                this.firewallObserver.disconnect();
                this.firewallObserver = null;
            }
            if (this.logsObserver) {
                this.logsObserver.disconnect();
                this.logsObserver = null;
            }
            if (this.logsPollTimer) {
                clearInterval(this.logsPollTimer);
                this.logsPollTimer = null;
            }
        }
    }

    let orionapp = new OrionApp();
    orionapp.init();
    window.OrionApp = orionapp;
    window.orionapp = orionapp;
    const cleanup = () => {
        if (orionapp && orionapp.destroy) {
            orionapp.destroy();
            orionapp = null;
            console.log('🧹 Orion App destroyed on unload');
        }
    };
    window.addEventListener('beforeunload', cleanup);
})(window, document);
