/* deadmanifesto - click-to-load SoundCloud player
   No SoundCloud request is made until the host is enabled and the visitor presses play. */
(function () {
    'use strict';

    var WIDGET_BASE = 'https://w.soundcloud.com/player/?url=';
    var script = document.currentScript || document.querySelector('script[src*="soundcloud-player.js"]');
    var scriptUrl = script && script.src
        ? script.src
        : new URL('assets/soundcloud-player.js', window.location.href).href;
    var siteRoot = '/';
    try {
        siteRoot = new URL('../', scriptUrl).href;
    } catch (error) {
        siteRoot = new URL('/', window.location.href).href;
    }
    var prefs = window.SitePlayerPrefs;
    var versionManifest = null;
    var versionManifestRequested = false;

    function soundcloudEnabled() {
        return !!(prefs && typeof prefs.has === 'function' && prefs.has('soundcloud'));
    }

    function buildWidget(url, title) {
        var iframe = document.createElement('iframe');
        iframe.width = '100%';
        iframe.height = '166';
        iframe.scrolling = 'no';
        iframe.frameBorder = 'no';
        iframe.allow = 'autoplay; encrypted-media';
        iframe.title = 'SoundCloud player for ' + title;
        iframe.src = WIDGET_BASE + encodeURIComponent(url) +
            '&auto_play=true&hide_related=true&show_comments=false&show_user=true' +
            '&show_reposts=false&show_teaser=false&visual=false&color=%23ffa500';
        return iframe;
    }

    function updateWrap(wrap) {
        var button = wrap.querySelector('[data-soundcloud-embed]');
        var note = wrap.querySelector('.soundcloud-player-note');
        var slot = wrap.querySelector('.soundcloud-player-slot');
        if (!button || !note || !slot) {
            return;
        }
        var section = wrap.closest('.streaming-section');
        if (section) {
            var status = section.querySelector(':scope > p.muted');
            if (status) {
                status.hidden = true;
            }
        }
        var enabled = soundcloudEnabled();
        wrap.setAttribute('data-locked', enabled ? 'false' : 'true');
        button.textContent = enabled ? 'Play on SoundCloud' : 'Enable SoundCloud';
        button.setAttribute('aria-label', enabled ? 'Play on SoundCloud' : 'Enable SoundCloud');
        note.textContent = enabled
            ? 'The SoundCloud player loads only after you press play.'
            : 'SoundCloud is off. Enable it here, then press play.';
        note.hidden = slot.getAttribute('data-loaded') === 'true';
    }

    function removePlayer(wrap) {
        var slot = wrap.querySelector('.soundcloud-player-slot');
        var button = wrap.querySelector('[data-soundcloud-embed]');
        var note = wrap.querySelector('.soundcloud-player-note');
        if (!slot) {
            return;
        }
        while (slot.firstChild) {
            slot.removeChild(slot.firstChild);
        }
        slot.hidden = true;
        slot.removeAttribute('data-loaded');
        if (button) {
            button.hidden = false;
            button.setAttribute('aria-expanded', 'false');
        }
        if (note) {
            note.hidden = false;
        }
        if (window.SiteMediaSession && typeof window.SiteMediaSession.release === 'function') {
            window.SiteMediaSession.release('soundcloud');
        }
    }

    function pauseAll() {
        document.querySelectorAll('[data-soundcloud-player]').forEach(function (wrap) {
            if (wrap.querySelector('iframe')) {
                removePlayer(wrap);
            }
        });
    }

    function versionPageUrl(version) {
        if (!version || !version.page) {
            return '';
        }
        try {
            return new URL(String(version.page).replace(/^\/+/, ''), siteRoot).href;
        } catch (error) {
            return '';
        }
    }

    function ensureVersionStyles() {
        if (document.querySelector('link[data-media-versions-css]')) {
            return;
        }
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = new URL('media-versions.css?v=2', scriptUrl).href;
        link.setAttribute('data-media-versions-css', '');
        document.head.appendChild(link);
    }

    function updateVersionDetails(wrap, current, versions) {
        var note = wrap.querySelector('[data-soundcloud-version-note]');
        var projects = wrap.querySelector('[data-soundcloud-version-projects]');
        if (!note || !projects) {
            return;
        }

        var parts = [];
        if (current.note) {
            parts.push(current.note);
        }
        if (current.duration) {
            parts.push(current.duration);
        }
        if (current.host && current.host !== 'soundcloud') {
            parts.push(current.host);
        }
        note.textContent = parts.join(' · ');

        var unique = [];
        versions.forEach(function (version) {
            if (!version || !version.project) {
                return;
            }
            var key = version.projectSlug || version.project;
            if (!unique.some(function (project) { return project.key === key; })) {
                unique.push({ key: key, version: version });
            }
        });

        while (projects.firstChild) {
            projects.removeChild(projects.firstChild);
        }
        if (!unique.length) {
            projects.hidden = true;
            return;
        }
        projects.hidden = false;
        projects.appendChild(document.createTextNode('Appears on '));
        unique.forEach(function (project, index) {
            if (index) {
                projects.appendChild(document.createTextNode(', '));
            }
            var link = document.createElement('a');
            link.href = versionPageUrl(project.version) || '#';
            link.textContent = project.version.project;
            if (project.version.id === current.id) {
                link.setAttribute('aria-current', 'true');
            }
            projects.appendChild(link);
        });
    }

    function versionMatchesCurrent(wrap, version) {
        var button = wrap.querySelector('[data-soundcloud-embed]');
        return !!(button && version && version.src &&
            button.getAttribute('data-soundcloud-embed') === version.src);
    }

    function selectVersion(wrap, version, versions) {
        var button = wrap.querySelector('[data-soundcloud-embed]');
        var note = wrap.querySelector('[data-soundcloud-version-note]');
        if (!button || !version || !version.src) {
            return;
        }
        if (version.host && version.host !== 'soundcloud') {
            if (note) {
                note.textContent = 'This version is on ' + version.host + '. Open its track page to play it.';
            }
            return;
        }
        button.setAttribute('data-soundcloud-embed', version.src);
        button.setAttribute('data-soundcloud-title', version.title || version.label || 'this track');
        removePlayer(wrap);
        updateWrap(wrap);
        updateVersionDetails(wrap, version, versions);
    }

    function renderVersionUI(wrap, song, data) {
        if (wrap.querySelector('[data-soundcloud-versions]')) {
            return;
        }
        var button = wrap.querySelector('[data-soundcloud-embed]');
        var versions = data && Array.isArray(data.versions) ? data.versions.filter(function (version) {
            return version && version.id;
        }) : [];
        if (!button || !versions.length) {
            return;
        }

        ensureVersionStyles();
        var versionWrap = document.createElement('div');
        versionWrap.className = 'soundcloud-versions';
        versionWrap.setAttribute('data-soundcloud-versions', '');
        versionWrap.hidden = true;

        var row = document.createElement('div');
        row.className = 'soundcloud-versions-row';

        var label = document.createElement('label');
        label.className = 'soundcloud-versions-label';
        label.textContent = 'Version';

        var select = document.createElement('select');
        select.className = 'soundcloud-versions-select';
        select.id = 'soundcloud-version-' + song;
        label.htmlFor = select.id;

        var note = document.createElement('span');
        note.className = 'soundcloud-versions-note';
        note.setAttribute('data-soundcloud-version-note', '');

        var projects = document.createElement('span');
        projects.className = 'soundcloud-versions-projects';
        projects.setAttribute('data-soundcloud-version-projects', '');

        row.appendChild(label);
        row.appendChild(select);
        row.appendChild(note);
        versionWrap.appendChild(row);
        versionWrap.appendChild(projects);
        wrap.insertBefore(versionWrap, button);

        versions.forEach(function (version) {
            var option = document.createElement('option');
            option.value = version.id;
            option.textContent = version.label || version.id;
            if (version.project && version.project !== version.label) {
                option.textContent += ' - ' + version.project;
            }
            select.appendChild(option);
        });

        var current = versions.filter(function (version) {
            return versionMatchesCurrent(wrap, version);
        })[0] || versions[0];
        select.value = current.id;
        select.disabled = versions.length < 2;
        row.hidden = versions.length < 2;
        updateVersionDetails(wrap, current, versions);
        versionWrap.hidden = versions.length < 2 && projects.hidden;

        select.addEventListener('change', function () {
            var selected = versions.filter(function (version) {
                return version.id === select.value;
            })[0];
            if (selected) {
                selectVersion(wrap, selected, versions);
            }
        });
    }

    function initVersions() {
        if (!versionManifest || !versionManifest.songs) {
            return;
        }
        document.querySelectorAll('[data-soundcloud-player][data-song]').forEach(function (wrap) {
            var song = (wrap.getAttribute('data-song') || '').toLowerCase();
            var data = versionManifest.songs[song];
            if (data) {
                renderVersionUI(wrap, song, data);
            }
        });
    }

    function loadVersionManifest() {
        if (versionManifestRequested) {
            return;
        }
        versionManifestRequested = true;
        var url = new URL('song-versions.json?v=1', scriptUrl).href;
        fetch(url, { credentials: 'same-origin' })
            .then(function (response) {
                if (!response.ok) {
                    throw new Error('Version data unavailable');
                }
                return response.json();
            })
            .then(function (data) {
                versionManifest = data;
                initVersions();
            })
            .catch(function () {
                versionManifest = null;
            });
    }

    function loadPlayer(button) {
        var wrap = button.closest('[data-soundcloud-player]');
        if (!wrap) {
            return;
        }
        if (!soundcloudEnabled()) {
            if (prefs && typeof prefs.set === 'function') {
                prefs.set('soundcloud', true);
                updateWrap(wrap);
                button.focus();
                return;
            }
            updateWrap(wrap);
            if (prefs && typeof prefs.openSettings === 'function') {
                prefs.openSettings('soundcloud');
            }
            return;
        }

        var slot = wrap.querySelector('.soundcloud-player-slot');
        var url = button.getAttribute('data-soundcloud-embed');
        if (!slot || !url || slot.getAttribute('data-loaded') === 'true') {
            return;
        }

        var title = button.getAttribute('data-soundcloud-title') || 'this track';

        // Only one player may run at a time.
        if (window.SiteAudio && typeof window.SiteAudio.pause === 'function') {
            window.SiteAudio.pause();
        }
        if (window.SiteVideo && typeof window.SiteVideo.pauseAll === 'function') {
            window.SiteVideo.pauseAll();
        }

        slot.appendChild(buildWidget(url, title));
        slot.hidden = false;
        slot.setAttribute('data-loaded', 'true');
        button.hidden = true;
        button.setAttribute('aria-expanded', 'true');

        var note = wrap.querySelector('.soundcloud-player-note');
        if (note) {
            note.hidden = true;
        }
        if (window.SiteMediaSession && typeof window.SiteMediaSession.claim === 'function') {
            window.SiteMediaSession.claim('soundcloud');
        }
    }

    function updateAll() {
        document.querySelectorAll('[data-soundcloud-player]').forEach(function (wrap) {
            updateWrap(wrap);
            if (!soundcloudEnabled()) {
                removePlayer(wrap);
            }
        });
    }

    document.addEventListener('click', function (event) {
        var button = event.target.closest('[data-soundcloud-embed]');
        if (!button) {
            return;
        }
        event.preventDefault();
        loadPlayer(button);
    });

    document.addEventListener('site:playerprefschange', updateAll);

    window.SiteSoundCloud = {
        pause: pauseAll,
        pauseAll: pauseAll
    };

    function init() {
        if (window.SiteMediaSession && typeof window.SiteMediaSession.registerPause === 'function') {
            window.SiteMediaSession.registerPause('soundcloud', pauseAll);
        }
        updateAll();
        if (document.querySelector('[data-soundcloud-player][data-song]')) {
            loadVersionManifest();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
