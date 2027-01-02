(function () {
    // Update this URL with the deployed Cloud Run / Firebase Function URL after running `firebase deploy --only functions:feedbackApi`
    const FEEDBACK_API_URL = window.FEEDBACK_API_URL || 'https://us-central1-holy-hymns.cloudfunctions.net/feedbackApi';
    const STORAGE_KEY = 'holyHymnsFeedbackTickets';

    let currentSource = 'Holy Hymns Website';
    let initialized = false;

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function getSavedTickets() {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
            return Array.isArray(raw) ? raw : [];
        } catch (e) {
            return [];
        }
    }

    function saveTicket(ticket) {
        if (!ticket || !ticket.ticketNumber) return;
        const list = getSavedTickets().filter(t => t.ticketNumber !== ticket.ticketNumber);
        list.unshift({
            ticketNumber: ticket.ticketNumber,
            title: ticket.title || '',
            status: ticket.status || 'open',
            createdAt: ticket.createdAt || new Date().toISOString()
        });
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 15)));
        } catch (e) {}
    }

    function formatDate(iso) {
        if (!iso) return '';
        try {
            return new Date(iso).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
        } catch (e) {
            return '';
        }
    }

    function statusBadgeHtml(status) {
        if (status === 'closed') {
            return '<span class="fb-badge fb-badge-closed">Closed</span>';
        }
        if (status === 'in-progress') {
            return '<span class="fb-badge fb-badge-progress">In Progress</span>';
        }
        return '<span class="fb-badge fb-badge-open">Open</span>';
    }

    function injectStyles() {
        if (document.getElementById('fbWidgetStyles')) return;
        const style = document.createElement('style');
        style.id = 'fbWidgetStyles';
        style.textContent = `
            .fb-overlay {
                display: none;
                position: fixed;
                inset: 0;
                background: rgba(2, 6, 23, 0.72);
                backdrop-filter: blur(8px);
                z-index: 2000;
                padding: 16px;
                overflow-y: auto;
                align-items: center;
                justify-content: center;
            }
            .fb-overlay.open { display: flex; }
            .fb-modal {
                width: 100%;
                max-width: 520px;
                background: var(--card-bg, #111827);
                color: var(--text-primary, #f8fafc);
                border: 1px solid var(--card-border, rgba(255,255,255,0.12));
                border-radius: 20px;
                padding: 22px;
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
                font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
            }
            .fb-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 14px;
            }
            .fb-header h2 {
                font-size: 1.2rem;
                font-weight: 800;
                margin: 0;
            }
            .fb-close {
                background: transparent;
                border: none;
                color: var(--text-secondary, #94a3b8);
                font-size: 1.6rem;
                cursor: pointer;
                line-height: 1;
                padding: 2px 6px;
            }
            .fb-close:hover { color: var(--text-primary, #f8fafc); }
            .fb-tabs {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 8px;
                margin-bottom: 16px;
                background: rgba(148, 163, 184, 0.12);
                padding: 4px;
                border-radius: 12px;
            }
            .fb-tab {
                border: none;
                background: transparent;
                color: var(--text-secondary, #94a3b8);
                padding: 9px 10px;
                border-radius: 9px;
                font-size: 0.88rem;
                font-weight: 700;
                cursor: pointer;
                font-family: inherit;
                transition: all 0.2s ease;
            }
            .fb-tab.active {
                background: var(--accent-primary, #38bdf8);
                color: #0b1120;
            }
            .fb-field { margin-bottom: 12px; }
            .fb-field label {
                display: block;
                font-size: 0.82rem;
                font-weight: 700;
                margin-bottom: 5px;
                color: var(--text-secondary, #94a3b8);
            }
            .fb-input, .fb-select, .fb-textarea {
                width: 100%;
                padding: 10px 12px;
                border-radius: 10px;
                border: 1.5px solid var(--card-border, rgba(255,255,255,0.16));
                background: rgba(15, 23, 42, 0.55);
                color: var(--text-primary, #f8fafc);
                font-size: 0.92rem;
                font-family: inherit;
                outline: none;
                box-sizing: border-box;
            }
            body.light-mode .fb-input,
            body.light-mode .fb-select,
            body.light-mode .fb-textarea {
                background: #ffffff;
                color: #0f172a;
                border-color: #cbd5e1;
            }
            .fb-input:focus, .fb-select:focus, .fb-textarea:focus {
                border-color: var(--accent-primary, #38bdf8);
            }
            .fb-textarea { min-height: 110px; resize: vertical; }
            .fb-note {
                font-size: 0.78rem;
                color: var(--text-secondary, #94a3b8);
                margin-bottom: 12px;
                line-height: 1.4;
            }
            .fb-submit-btn {
                width: 100%;
                padding: 11px 16px;
                border: none;
                border-radius: 11px;
                background: var(--accent-primary, #38bdf8);
                color: #0b1120;
                font-size: 0.92rem;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
            }
            .fb-submit-btn:disabled { opacity: 0.55; cursor: not-allowed; }
            .fb-lookup-row { display: flex; gap: 8px; margin-bottom: 14px; }
            .fb-lookup-row .fb-input { flex: 1; }
            .fb-lookup-btn {
                padding: 0 16px;
                border: none;
                border-radius: 10px;
                background: var(--accent-primary, #38bdf8);
                color: #0b1120;
                font-weight: 800;
                font-size: 0.88rem;
                cursor: pointer;
                font-family: inherit;
                white-space: nowrap;
            }
            .fb-alert {
                padding: 12px;
                border-radius: 12px;
                font-size: 0.86rem;
                line-height: 1.45;
                margin-top: 12px;
            }
            .fb-alert-success {
                background: rgba(16, 185, 129, 0.14);
                border: 1px solid rgba(16, 185, 129, 0.35);
                color: #10b981;
            }
            .fb-alert-error {
                background: rgba(239, 68, 68, 0.14);
                border: 1px solid rgba(239, 68, 68, 0.35);
                color: #f87171;
            }
            .fb-ticket-card {
                border: 1px solid var(--card-border, rgba(255,255,255,0.14));
                background: rgba(148, 163, 184, 0.08);
                border-radius: 14px;
                padding: 14px;
                margin-top: 10px;
            }
            .fb-ticket-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 6px;
            }
            .fb-ticket-num { font-weight: 800; color: var(--accent-primary, #38bdf8); }
            .fb-badge {
                font-size: 0.72rem;
                font-weight: 800;
                padding: 3px 9px;
                border-radius: 999px;
                text-transform: uppercase;
                letter-spacing: 0.04em;
            }
            .fb-badge-open { background: rgba(16, 185, 129, 0.18); color: #10b981; }
            .fb-badge-progress { background: rgba(245, 158, 11, 0.2); color: #f59e0b; }
            .fb-badge-closed { background: rgba(168, 85, 247, 0.2); color: #c084fc; }
            .fb-update-box {
                margin-top: 10px;
                padding: 10px 12px;
                border-radius: 10px;
                background: rgba(56, 189, 248, 0.1);
                border-left: 3px solid var(--accent-primary, #38bdf8);
                font-size: 0.85rem;
                line-height: 1.45;
                white-space: pre-wrap;
                word-break: break-word;
            }
            .fb-recent-list { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
            .fb-recent-pill {
                border: 1px solid var(--card-border, rgba(255,255,255,0.16));
                background: transparent;
                color: var(--text-primary, #f8fafc);
                padding: 4px 10px;
                border-radius: 999px;
                font-size: 0.78rem;
                font-weight: 700;
                cursor: pointer;
                font-family: inherit;
            }
            .fb-recent-pill:hover { border-color: var(--accent-primary, #38bdf8); color: var(--accent-primary, #38bdf8); }
            .fb-hp { position: absolute; left: -9999px; opacity: 0; height: 0; width: 0; }
        `;
        document.head.appendChild(style);
    }

    function ensureModal() {
        if (initialized) return;
        initialized = true;
        injectStyles();

        const overlay = document.createElement('div');
        overlay.id = 'fbOverlay';
        overlay.className = 'fb-overlay';
        overlay.innerHTML = `
            <div class="fb-modal" role="dialog" aria-modal="true" aria-labelledby="fbModalTitle">
                <div class="fb-header">
                    <h2 id="fbModalTitle">Feedback &amp; Report Issue</h2>
                    <button type="button" class="fb-close" id="fbCloseBtn" aria-label="Close">&times;</button>
                </div>

                <div class="fb-tabs">
                    <button type="button" class="fb-tab active" data-tab="submit">Submit Feedback</button>
                    <button type="button" class="fb-tab" data-tab="track">Track Ticket</button>
                </div>

                <div id="fbPanelSubmit">
                    <form id="fbForm">
                        <div class="fb-field">
                            <label for="fbType">Category</label>
                            <select id="fbType" class="fb-select">
                                <option value="bug">Bug Report</option>
                                <option value="lyrics">Lyrics / Song Issue</option>
                                <option value="feature">Feature Request</option>
                                <option value="feedback">General Feedback</option>
                                <option value="admin">Admin Portal Issue</option>
                            </select>
                        </div>
                        <div class="fb-field">
                            <label for="fbTitle">Short Summary</label>
                            <input type="text" id="fbTitle" class="fb-input" maxlength="150" placeholder="e.g., Video not playing on song #81" required />
                        </div>
                        <div class="fb-field">
                            <label for="fbContext">Song # / Collection (Optional)</label>
                            <input type="text" id="fbContext" class="fb-input" maxlength="200" placeholder="e.g., Maramon 2026 #81 or Worship Planner" />
                        </div>
                        <div class="fb-field">
                            <label for="fbDetails">Details</label>
                            <textarea id="fbDetails" class="fb-textarea" maxlength="3000" placeholder="Describe the issue or suggestion..." required></textarea>
                        </div>
                        <input type="text" id="fbHoneypot" class="fb-hp" tabindex="-1" autocomplete="off" aria-hidden="true" />
                        <p class="fb-note">Reports are posted publicly as tickets without your email. For private inquiries, please use the Contact email link.</p>
                        <button type="submit" class="fb-submit-btn" id="fbSubmitBtn">Submit Ticket</button>
                    </form>
                    <div id="fbSubmitResult"></div>
                </div>

                <div id="fbPanelTrack" style="display:none;">
                    <div id="fbRecentTicketsWrap"></div>
                    <div class="fb-lookup-row">
                        <input type="text" id="fbTicketInput" class="fb-input" placeholder="Enter ticket # (e.g., 237)" inputmode="numeric" />
                        <button type="button" class="fb-lookup-btn" id="fbLookupBtn">Check Status</button>
                    </div>
                    <div id="fbTrackResult"></div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeFeedbackModal();
        });
        document.getElementById('fbCloseBtn').addEventListener('click', closeFeedbackModal);

        overlay.querySelectorAll('.fb-tab').forEach(btn => {
            btn.addEventListener('click', () => switchTab(btn.dataset.tab));
        });

        document.getElementById('fbForm').addEventListener('submit', handleSubmit);
        document.getElementById('fbLookupBtn').addEventListener('click', () => {
            const val = document.getElementById('fbTicketInput').value;
            lookupTicket(val);
        });
        document.getElementById('fbTicketInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                lookupTicket(e.target.value);
            }
        });
    }

    function switchTab(tab) {
        document.querySelectorAll('#fbOverlay .fb-tab').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        document.getElementById('fbPanelSubmit').style.display = tab === 'submit' ? 'block' : 'none';
        document.getElementById('fbPanelTrack').style.display = tab === 'track' ? 'block' : 'none';
        if (tab === 'track') renderRecentTickets();
    }

    function renderRecentTickets() {
        const wrap = document.getElementById('fbRecentTicketsWrap');
        if (!wrap) return;
        const tickets = getSavedTickets();
        if (tickets.length === 0) {
            wrap.innerHTML = '<p class="fb-note">Enter your ticket number below to check its latest status and developer update.</p>';
            return;
        }
        const pills = tickets
            .map(t => `<button type="button" class="fb-recent-pill" data-ticket="${escapeHtml(t.ticketNumber)}">#${escapeHtml(t.ticketNumber)}</button>`)
            .join('');
        wrap.innerHTML = `<div class="fb-note" style="margin-bottom:6px;"><strong>Your recent tickets:</strong></div><div class="fb-recent-list">${pills}</div>`;
        wrap.querySelectorAll('.fb-recent-pill').forEach(btn => {
            btn.addEventListener('click', () => {
                document.getElementById('fbTicketInput').value = btn.dataset.ticket;
                lookupTicket(btn.dataset.ticket);
            });
        });
    }

    async function handleSubmit(e) {
        e.preventDefault();
        const btn = document.getElementById('fbSubmitBtn');
        const resultEl = document.getElementById('fbSubmitResult');
        resultEl.innerHTML = '';

        const payload = {
            type: document.getElementById('fbType').value,
            title: document.getElementById('fbTitle').value.trim(),
            context: document.getElementById('fbContext').value.trim(),
            details: document.getElementById('fbDetails').value.trim(),
            source: currentSource,
            honeypot: document.getElementById('fbHoneypot').value
        };

        btn.disabled = true;
        btn.textContent = 'Submitting...';

        try {
            const res = await fetch(FEEDBACK_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                resultEl.innerHTML = `<div class="fb-alert fb-alert-error">${escapeHtml(data.error || 'Could not submit feedback. Please try again.')}</div>`;
                return;
            }
            if (data.ticketNumber) {
                saveTicket(data);
                document.getElementById('fbForm').reset();
                resultEl.innerHTML = `
                    <div class="fb-alert fb-alert-success">
                        <strong>Ticket #${escapeHtml(data.ticketNumber)} created!</strong><br>
                        Please save ticket number <strong>#${escapeHtml(data.ticketNumber)}</strong>. You can check its status and resolution update anytime under the <strong>Track Ticket</strong> tab.
                    </div>
                `;
            } else {
                resultEl.innerHTML = '<div class="fb-alert fb-alert-success">Thank you for your feedback!</div>';
            }
        } catch (err) {
            resultEl.innerHTML = '<div class="fb-alert fb-alert-error">Unable to reach the feedback service right now. Please try again later.</div>';
        } finally {
            btn.disabled = false;
            btn.textContent = 'Submit Ticket';
        }
    }

    async function lookupTicket(raw) {
        const resultEl = document.getElementById('fbTrackResult');
        const cleaned = String(raw || '').replace('#', '').trim();
        if (!/^\d+$/.test(cleaned)) {
            resultEl.innerHTML = '<div class="fb-alert fb-alert-error">Please enter a numeric ticket number (e.g., 237).</div>';
            return;
        }

        resultEl.innerHTML = '<p class="fb-note">Checking ticket status...</p>';
        try {
            const res = await fetch(`${FEEDBACK_API_URL}?ticket=${encodeURIComponent(cleaned)}`);
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                resultEl.innerHTML = `<div class="fb-alert fb-alert-error">${escapeHtml(data.error || 'Ticket not found.')}</div>`;
                return;
            }

            saveTicket(data);
            const updateHtml = data.latestUpdate
                ? `<div class="fb-update-box"><strong>Latest Update (${escapeHtml(formatDate(data.latestUpdate.createdAt))}):</strong><br>${escapeHtml(data.latestUpdate.body)}</div>`
                : (data.status === 'closed'
                    ? '<div class="fb-update-box">This ticket has been closed as resolved.</div>'
                    : '<p class="fb-note" style="margin-top:8px; margin-bottom:0;">No developer update yet. Please check back later.</p>');

            resultEl.innerHTML = `
                <div class="fb-ticket-card">
                    <div class="fb-ticket-top">
                        <span class="fb-ticket-num">Ticket #${escapeHtml(data.ticketNumber)}</span>
                        ${statusBadgeHtml(data.status)}
                    </div>
                    <div style="font-weight:700; margin-bottom:4px;">${escapeHtml(data.title)}</div>
                    <div class="fb-note" style="margin-bottom:0;">
                        Submitted ${escapeHtml(formatDate(data.createdAt))}${data.closedAt ? ` • Closed ${escapeHtml(formatDate(data.closedAt))}` : ''}
                    </div>
                    ${updateHtml}
                </div>
            `;
        } catch (err) {
            resultEl.innerHTML = '<div class="fb-alert fb-alert-error">Unable to check ticket status right now. Please try again later.</div>';
        }
    }

    window.openFeedbackModal = function (opts = {}) {
        ensureModal();
        currentSource = opts.source || 'Holy Hymns Website';
        if (opts.defaultType) {
            document.getElementById('fbType').value = opts.defaultType;
        }
        if (opts.context !== undefined) {
            document.getElementById('fbContext').value = opts.context;
        }
        document.getElementById('fbSubmitResult').innerHTML = '';
        switchTab(opts.tab || 'submit');
        document.getElementById('fbOverlay').classList.add('open');
    };

    window.closeFeedbackModal = function () {
        const overlay = document.getElementById('fbOverlay');
        if (overlay) overlay.classList.remove('open');
    };
})();
