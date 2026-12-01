/* deadmanifesto - media host preferences
   One localStorage key for every audio/video host. Default is off.
   No third-party player loads until the host is enabled and the visitor presses play. */
(function () {
    'use strict';

    var STORAGE_KEY = 'dm-player-hosts';
    var HOSTS = ['catbox', 'soundcloud', 'archive', 'vimeo', 'youtube'];
    var HOST_INFO = {
        catbox: {
            label: 'Catbox',
            kind: 'Audio',
            description: 'Direct MP3 audio for the track player.'
        },
        soundcloud: {
            label: 'SoundCloud',
            kind: 'Audio',
            description: 'Click-to-load SoundCloud embeds.'
        },
        archive: {
            label: 'Internet Archive',
            kind: 'Video',
            description: 'Direct video files from archive.org.'
        },
        vimeo: {
            label: 'Vimeo',
            kind: 'Video',
            description: 'Click-to-load Vimeo embeds.'
        },
        youtube: {
            label: 'YouTube',
            kind: 'Video',
            description: 'Privacy-enhanced YouTube embeds.'
        }
    };
    var PLAYBACK_KEY = 'dm-media-playing';
    var sessionId = Math.random().toString(36).slice(2) + Date.now().toString(36);
    var pauseHandlers = {};
    var current = read();

    function readPlayback() {
        try {
            var raw = window.localStorage.getItem(PLAYBACK_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            return null;
        }
    }

    function claimPlayback(type) {
        var data = {
            id: sessionId,
            type: type || 'media',
            at: Date.now()
        };
        try {
            window.localStorage.setItem(PLAYBACK_KEY, JSON.stringify(data));
        } catch (error) {
            /* Playback still works when storage is blocked. */
        }
        return data;
    }

    function releasePlayback(type) {
        var playing = readPlayback();
        if (!playing || playing.id !== sessionId) {
            return;
        }
        if (type && playing.type !== type) {
            return;
        }
        try {
            window.localStorage.removeItem(PLAYBACK_KEY);
        } catch (error) {
            /* Nothing to release when storage is blocked. */
        }
    }

    function registerPause(type, handler) {
        if (typeof handler === 'function') {
            pauseHandlers[type] = handler;
        }
    }

    function pauseFromOtherTab() {
        Object.keys(pauseHandlers).forEach(function (type) {
            try {
                pauseHandlers[type]();
            } catch (error) {
                /* A missing player should not block the others. */
            }
        });
    }

    function normalize(value) {
        if (!Array.isArray(value)) {
            return [];
        }
        return HOSTS.filter(function (host) {
            return value.indexOf(host) !== -1;
        });
    }

    function read() {
        try {
            var raw = window.localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                return [];
            }
            return normalize(JSON.parse(raw));
        } catch (error) {
            return [];
        }
    }

    function write(list) {
        current = HOSTS.filter(function (host) {
            return list.indexOf(host) !== -1;
        });
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
        } catch (error) {
            /* Preferences still apply for this page if storage is blocked. */
        }
        applyAttributes();
        updateSettingsUI();
        document.dispatchEvent(new CustomEvent('site:playerprefschange', {
            detail: { hosts: all() }
        }));
    }

    function has(host) {
        return current.indexOf(host) !== -1;
    }

    function all() {
        return current.slice();
    }

    function set(host, enabled) {
        if (HOSTS.indexOf(host) === -1) {
            return has(host);
        }
        var list = current.slice();
        var index = list.indexOf(host);
        if (enabled && index === -1) {
            list.push(host);
        } else if (!enabled && index !== -1) {
            list.splice(index, 1);
        }
        write(list);
        return has(host);
    }

    function setAll(list) {
        write(normalize(list));
    }

    function acceptAll() {
        setAll(HOSTS.slice());
    }

    function applyAttributes() {
        var root = document.documentElement;
        HOSTS.forEach(function (host) {
            root.setAttribute('data-player-' + host, has(host) ? 'true' : 'false');
        });
    }

    function labelsFor(list) {
        return list.map(function (host) {
            return HOST_INFO[host] ? HOST_INFO[host].label : host;
        });
    }

    function statusText() {
        if (!current.length) {
            return 'All media hosts are off. No third-party media will load.';
        }
        if (current.length === HOSTS.length) {
            return 'All media hosts are on. Players still wait for a click.';
        }
        var off = HOSTS.filter(function (host) {
            return current.indexOf(host) === -1;
        });
        return 'On: ' + labelsFor(current).join(', ') + '. Off: ' + labelsFor(off).join(', ') + '.';
    }

    function setControlState(control, enabled) {
        var state = control.querySelector('[data-player-host-state]');
        if (control.tagName === 'INPUT') {
            control.checked = enabled;
        } else {
            control.setAttribute('aria-checked', enabled ? 'true' : 'false');
            control.setAttribute('aria-pressed', enabled ? 'true' : 'false');
            control.classList.toggle('is-on', enabled);
        }
        if (state) {
            state.textContent = enabled ? 'On' : 'Off';
        }
    }

    function updateSettingsUI() {
        document.querySelectorAll('[data-player-host]').forEach(function (control) {
            var host = control.getAttribute('data-player-host');
            if (HOSTS.indexOf(host) !== -1) {
                setControlState(control, has(host));
            }
        });

        document.querySelectorAll('[data-player-settings-status]').forEach(function (status) {
            status.textContent = statusText();
        });

        document.querySelectorAll('[data-player-settings-reset]').forEach(function (reset) {
            reset.disabled = current.length === 0;
        });

        document.querySelectorAll('[data-player-accept-all]').forEach(function (accept) {
            accept.disabled = current.length === HOSTS.length;
        });
    }

    function openSettings(host) {
        if (window.SiteUI && typeof window.SiteUI.openMediaSettings === 'function') {
            window.SiteUI.openMediaSettings(host);
            return true;
        }
        var panel = document.querySelector('#player-settings');
        if (panel) {
            panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return true;
        }
        return false;
    }

    function initSettings() {
        document.addEventListener('change', function (event) {
            var input = event.target.closest('input[data-player-host]');
            if (!input) {
                return;
            }
            var host = input.getAttribute('data-player-host');
            if (HOSTS.indexOf(host) !== -1) {
                set(host, input.checked);
            }
        });

        document.addEventListener('click', function (event) {
            var control = event.target.closest('[data-player-host]');
            if (control && control.tagName !== 'INPUT') {
                event.preventDefault();
                var host = control.getAttribute('data-player-host');
                if (HOSTS.indexOf(host) !== -1) {
                    set(host, !has(host));
                }
                return;
            }

            var accept = event.target.closest('[data-player-accept-all]');
            if (accept) {
                event.preventDefault();
                acceptAll();
                return;
            }

            var reset = event.target.closest('[data-player-settings-reset]');
            if (reset) {
                event.preventDefault();
                setAll([]);
            }
        });

        updateSettingsUI();
    }

    function init() {
        applyAttributes();
        initSettings();
    }

    window.SitePlayerPrefs = {
        has: has,
        isEnabled: has,
        set: set,
        setAll: setAll,
        acceptAll: acceptAll,
        all: all,
        hosts: HOSTS.slice(),
        info: HOST_INFO,
        storageKey: STORAGE_KEY,
        statusText: statusText,
        openSettings: openSettings,
        refresh: function () {
            current = read();
            applyAttributes();
            updateSettingsUI();
        }
    };

    window.SiteMediaSession = {
        id: sessionId,
        storageKey: PLAYBACK_KEY,
        claim: claimPlayback,
        release: releasePlayback,
        registerPause: registerPause
    };

    applyAttributes();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.addEventListener('storage', function (event) {
        if (event.key !== STORAGE_KEY) {
            return;
        }
        current = read();
        applyAttributes();
        updateSettingsUI();
    });

    window.addEventListener('storage', function (event) {
        if (event.key !== PLAYBACK_KEY) {
            return;
        }
        var playing = null;
        try {
            playing = event.newValue ? JSON.parse(event.newValue) : null;
        } catch (error) {
            playing = null;
        }
        if (!playing || playing.id === sessionId) {
            return;
        }
        pauseFromOtherTab();
    });
})();
