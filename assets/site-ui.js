// Old links may still end in index.html: show the clean address instead.
if (/^https?:$/.test(window.location.protocol) && /\/index\.html$/i.test(window.location.pathname)) {
    window.history.replaceState(window.history.state, '',
        window.location.pathname.replace(/index\.html$/i, '') + window.location.search + window.location.hash);
}

(function () {
    'use strict';

    var script = document.currentScript || document.querySelector('script[src$="site-ui.js"]');
    var base = '/';
    if (script && script.src) {
        try {
            base = new URL('../', script.src).pathname;
        } catch (e) {
            base = '/';
        }
    }

    function make(tag, className, text) {
        var node = document.createElement(tag);
        if (className) { node.className = className; }
        if (text) { node.textContent = text; }
        return node;
    }

    function injectSearch() {
        var bar = document.querySelector('.site-bar');
        if (!bar || bar.querySelector('.bar-search')) { return; }

        var wrap = make('div', 'bar-search');
        var toggle = make('button', 'bar-search-toggle');
        toggle.type = 'button';
        toggle.setAttribute('aria-label', 'Search');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"></circle><path d="m16 16 4.5 4.5"></path></svg>';

        var form = make('form', 'bar-search-form');
        form.setAttribute('role', 'search');
        form.setAttribute('method', 'get');
        form.setAttribute('action', base + 'search/');
        form.innerHTML = '<label class="visually-hidden" for="site-search-input">Search deadmanifesto</label>' +
            '<input id="site-search-input" name="q" type="search" placeholder="Search" autocomplete="off">' +
            '<button type="submit" aria-label="Submit search"><svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"></circle><path d="m16 16 4.5 4.5"></path></svg></button>';

        wrap.appendChild(toggle);
        wrap.appendChild(form);
        var right = bar.querySelector('.bar-right');
        if (right) {
            bar.insertBefore(wrap, right);
        } else {
            bar.appendChild(wrap);
        }

        var input = form.querySelector('input');

        function open() {
            bar.classList.add('search-open');
            toggle.setAttribute('aria-expanded', 'true');
            window.requestAnimationFrame(function () { input.focus(); });
        }

        function close() {
            bar.classList.remove('search-open');
            toggle.setAttribute('aria-expanded', 'false');
            toggle.focus();
        }

        toggle.addEventListener('click', function () {
            if (bar.classList.contains('search-open')) {
                close();
            } else {
                open();
            }
        });

        form.addEventListener('submit', function (event) {
            if (!input.value.trim()) {
                event.preventDefault();
                input.focus();
            }
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && bar.classList.contains('search-open')) {
                close();
            }
        });
    }

    function mediaHostMarkup(host, kind, label, description) {
        return '<button class="media-settings-host" type="button" role="switch" aria-checked="false" data-player-host="' + host + '">' +
            '<span class="media-settings-host-copy">' +
            '<span class="media-settings-host-kicker">' + kind + '</span>' +
            '<strong>' + label + '</strong>' +
            '<span>' + description + '</span>' +
            '</span>' +
            '<span class="media-settings-host-state" data-player-host-state>Off</span>' +
            '</button>';
    }

    function injectMediaSettings() {
        var bar = document.querySelector('.site-bar');
        if (bar && !bar.querySelector('[data-media-settings-open]')) {
            var openButton = make('button', 'bar-btn bar-media-settings', 'Media');
            openButton.type = 'button';
            openButton.setAttribute('data-media-settings-open', '');
            openButton.setAttribute('aria-haspopup', 'dialog');
            openButton.setAttribute('aria-controls', 'media-settings-dialog');
            var right = bar.querySelector('.bar-right');
            if (right) {
                right.insertBefore(openButton, right.firstChild);
            } else {
                bar.appendChild(openButton);
            }
        }

        if (!document.querySelector('link[data-media-settings-css]')) {
            var styles = document.createElement('link');
            styles.rel = 'stylesheet';
            styles.href = base + 'assets/media-settings.css?v=2';
            styles.setAttribute('data-media-settings-css', '');
            document.head.appendChild(styles);
        }

        if (document.querySelector('[data-media-settings-dialog]')) {
            return;
        }

        var dialog = document.createElement('dialog');
        dialog.className = 'media-settings-dialog';
        dialog.id = 'media-settings-dialog';
        dialog.setAttribute('data-media-settings-dialog', '');
        dialog.setAttribute('aria-labelledby', 'media-settings-title');
        dialog.innerHTML = '<div class="media-settings-shell">' +
            '<div class="media-settings-head">' +
            '<div>' +
            '<p class="media-settings-kicker">Global permissions</p>' +
            '<h2 id="media-settings-title">Media settings</h2>' +
            '</div>' +
            '<button class="media-settings-close" type="button" data-media-settings-close aria-label="Close media settings">' +
            '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12"></path><path d="M18 6 6 18"></path></svg>' +
            '</button>' +
            '</div>' +
            '<p class="media-settings-lede">Choose which hosts this site may contact. Everything is off by default. Enabling a host does not load a player; you still press play on each track or video.</p>' +
            '<button class="bar-btn media-settings-accept" type="button" data-player-accept-all>Accept all</button>' +
            '<div class="media-settings-list">' +
            mediaHostMarkup('catbox', 'Audio', 'Catbox', 'Direct MP3 audio for the track player.') +
            mediaHostMarkup('soundcloud', 'Audio', 'SoundCloud', 'Click-to-load SoundCloud embeds.') +
            mediaHostMarkup('archive', 'Video', 'Internet Archive', 'Direct video files from archive.org.') +
            mediaHostMarkup('vimeo', 'Video', 'Vimeo', 'Click-to-load Vimeo embeds.') +
            mediaHostMarkup('youtube', 'Video', 'YouTube', 'Privacy-enhanced YouTube embeds.') +
            '</div>' +
            '<p class="media-settings-status" data-player-settings-status role="status" aria-live="polite">All media hosts are off. No third-party media will load.</p>' +
            '<div class="media-settings-actions">' +
            '<button class="bar-btn media-settings-reset" type="button" data-player-settings-reset>Turn all off</button>' +
            '</div>' +
            '<p class="media-settings-foot">The site sets no cookies. Third-party hosts may set their own after you enable them and press play.</p>' +
            '</div>';
        document.body.appendChild(dialog);

        var lastFocus = null;

        function open(host) {
            if (window.SitePlayerPrefs && typeof window.SitePlayerPrefs.refresh === 'function') {
                window.SitePlayerPrefs.refresh();
            }
            lastFocus = document.activeElement;
            if (typeof dialog.showModal === 'function') {
                if (!dialog.open) {
                    dialog.showModal();
                }
            } else {
                dialog.setAttribute('open', '');
                dialog.classList.add('is-fallback-open');
            }
            document.body.classList.add('media-settings-open');
            var target = host
                ? dialog.querySelector('[data-player-host="' + host + '"]')
                : dialog.querySelector('[data-media-settings-close]');
            window.requestAnimationFrame(function () {
                if (target) {
                    target.focus();
                }
            });
        }

        function close() {
            if (typeof dialog.close === 'function' && dialog.open) {
                dialog.close();
            } else {
                dialog.removeAttribute('open');
                dialog.classList.remove('is-fallback-open');
            }
            document.body.classList.remove('media-settings-open');
            if (lastFocus && typeof lastFocus.focus === 'function') {
                lastFocus.focus();
            }
        }

        dialog.addEventListener('click', function (event) {
            if (event.target === dialog) {
                close();
            }
        });

        dialog.querySelector('[data-media-settings-close]').addEventListener('click', close);

        document.addEventListener('click', function (event) {
            var trigger = event.target.closest('[data-media-settings-open]');
            if (!trigger) {
                return;
            }
            event.preventDefault();
            open();
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && dialog.open) {
                close();
            }
        });

        window.SiteUI = window.SiteUI || {};
        window.SiteUI.openMediaSettings = open;
        window.SiteUI.closeMediaSettings = close;
    }

    function updateAge() {
        var target = document.querySelector('[data-age]');
        if (!target) { return; }

        var birthday = { year: 1998, month: 2, day: 5 };
        var parts;
        try {
            var formatter = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/London',
                year: 'numeric',
                month: 'numeric',
                day: 'numeric'
            });
            var map = {};
            formatter.formatToParts(new Date()).forEach(function (part) {
                if (part.type !== 'literal') { map[part.type] = parseInt(part.value, 10); }
            });
            parts = { year: map.year, month: map.month, day: map.day };
        } catch (e) {
            var now = new Date();
            parts = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
        }

        var years = parts.year - birthday.year;
        var months = parts.month - birthday.month;
        var days = parts.day - birthday.day;

        if (days < 0) {
            months -= 1;
            days += new Date(Date.UTC(parts.year, parts.month - 1, 0)).getUTCDate();
        }
        if (months < 0) {
            years -= 1;
            months += 12;
        }

        target.textContent = years + ' years, ' + months + ' months, ' + days + ' days';
    }

    // Links can point inside a closed dropdown: open it on arrival.
    function openLinkedTarget() {
        var id = window.location.hash.slice(1);
        if (id === 'player-settings') { // Old address of the settings that were on Home.
            window.SiteUI.openMediaSettings();
            return;
        }
        var target = id && document.getElementById(id);
        if (!target) { return; }
        var box = target.matches('.use-case-card') ? target.querySelector('details') : target.closest('details');
        if (!box || box.classList.contains('bar-menu')) { return; }
        while (box) {
            box.open = true;
            box = box.parentElement.closest('details');
        }
        target.scrollIntoView();
    }

    function wirePrintButtons() {
        document.querySelectorAll('[data-print]').forEach(function (button) {
            button.addEventListener('click', function () { window.print(); });
        });
    }

    function init() {
        injectSearch();
        injectMediaSettings();
        updateAge();
        wirePrintButtons();
        openLinkedTarget();
    }

    window.addEventListener('hashchange', openLinkedTarget);

    // Photo credits: a tap shows the credit, a second tap or a tap elsewhere hides it.
    // Mouse users get it on hover, from the stylesheet.
    function closeCredits(except) {
        document.querySelectorAll('.is-credit-open').forEach(function (node) {
            if (node !== except) { node.classList.remove('is-credit-open'); }
        });
    }

    document.addEventListener('click', function (event) {
        var photo = event.target.closest('[data-photo-credit]');
        closeCredits(photo);
        if (photo && event.pointerType !== 'mouse') {
            photo.classList.toggle('is-credit-open');
        }
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') { closeCredits(null); }
    });

    window.SiteUI = window.SiteUI || {};
    window.SiteUI.refresh = init;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
