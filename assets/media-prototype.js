/* deadmanifesto - unified media prototype
   Audio, video and playlist scaffolding for the Hollywood track page.
   No third-party request is made until the host is enabled and play is pressed. */
(function () {
    'use strict';

    var script = document.currentScript || document.querySelector('script[src*="media-prototype.js"]');
    var siteRoot = '/';
    try {
        siteRoot = new URL('../', script.src).href;
    } catch (error) {
        siteRoot = new URL('/', window.location.href).href;
    }

    var prefs = window.SitePlayerPrefs;

    function hostEnabled(host) {
        if (!host || host === 'direct') {
            return true;
        }
        return !!(prefs && typeof prefs.has === 'function' && prefs.has(host));
    }

    function openSettings(host) {
        if (prefs && typeof prefs.openSettings === 'function') {
            prefs.openSettings(host);
        }
    }

    function pauseAll(exceptCard) {
        document.querySelectorAll('[data-media-video]').forEach(function (card) {
            if (card === exceptCard) {
                return;
            }
            var video = card.querySelector('[data-media-video-el]');
            if (video) {
                video.pause();
            }
        });
        document.querySelectorAll('[data-media-embed]').forEach(function (card) {
            if (card === exceptCard) {
                return;
            }
            if (typeof card._mediaPause === 'function') {
                card._mediaPause();
            }
        });
    }

    function pauseOtherPlayers() {
        if (window.SiteAudio && typeof window.SiteAudio.pause === 'function') {
            window.SiteAudio.pause();
        }
        if (window.SiteSoundCloud && typeof window.SiteSoundCloud.pauseAll === 'function') {
            window.SiteSoundCloud.pauseAll();
        }
    }

    function formatTime(value) {
        if (!isFinite(value) || value < 0) {
            return '0:00';
        }
        var total = Math.floor(value);
        var minutes = Math.floor(total / 60);
        var seconds = total % 60;
        return minutes + ':' + (seconds < 10 ? '0' + seconds : String(seconds));
    }

    function initTabs() {
        var tabs = document.querySelectorAll('[data-media-tab]');
        var panels = document.querySelectorAll('[data-media-panel]');
        if (!tabs.length || !panels.length) {
            return;
        }

        function select(name) {
            tabs.forEach(function (tab) {
                var active = tab.getAttribute('data-media-tab') === name;
                tab.setAttribute('aria-selected', active ? 'true' : 'false');
                tab.classList.toggle('is-active', active);
            });
            panels.forEach(function (panel) {
                panel.hidden = panel.getAttribute('data-media-panel') !== name;
            });
        }

        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                select(tab.getAttribute('data-media-tab'));
            });
        });
    }

    function initVideo(card) {
        var video = card.querySelector('[data-media-video-el]');
        var toggle = card.querySelector('[data-media-video-toggle]');
        var seek = card.querySelector('[data-media-video-seek]');
        var current = card.querySelector('[data-media-video-current]');
        var duration = card.querySelector('[data-media-video-duration]');
        var mute = card.querySelector('[data-media-video-mute]');
        var volume = card.querySelector('[data-media-video-volume]');
        var fullscreen = card.querySelector('[data-media-video-fullscreen]');
        var pip = card.querySelector('[data-media-video-pip]');
        var captions = card.querySelector('[data-media-video-captions]');
        var lock = card.querySelector('[data-media-video-lock]');
        var enable = card.querySelector('[data-media-video-enable]');
        var host = card.getAttribute('data-media-host') || 'direct';
        var src = card.getAttribute('data-src') || '';
        var loaded = false;

        if (!video || !toggle || !seek || !current || !duration || !mute || !volume || !fullscreen || !lock) {
            return;
        }

        function setLoaded(value) {
            loaded = value;
            card.setAttribute('data-loaded', value ? 'true' : 'false');
        }

        function reset() {
            video.pause();
            video.removeAttribute('src');
            video.load();
            setLoaded(false);
            card.classList.remove('is-playing');
            seek.value = '0';
            current.textContent = '0:00';
            duration.textContent = card.getAttribute('data-duration') || '0:00';
            toggle.setAttribute('aria-label', 'Play video');
        }

        function updateLock() {
            var allowed = hostEnabled(host);
            card.setAttribute('data-locked', allowed ? 'false' : 'true');
            lock.hidden = allowed;
            toggle.disabled = !allowed;
            seek.disabled = !allowed || !loaded;
            if (!allowed) {
                reset();
            }
        }

        function load() {
            if (!hostEnabled(host)) {
                updateLock();
                openSettings(host);
                return false;
            }
            if (!src) {
                return false;
            }
            if (!loaded) {
                video.preload = 'none';
                video.src = src;
                setLoaded(true);
                seek.disabled = false;
            }
            return true;
        }

        toggle.addEventListener('click', function () {
            if (video.paused) {
                if (load()) {
                    var promise = video.play();
                    if (promise && typeof promise.catch === 'function') {
                        promise.catch(function () {});
                    }
                }
            } else {
                video.pause();
            }
        });

        if (enable) {
            enable.addEventListener('click', function () {
                openSettings(host);
            });
        }

        video.addEventListener('play', function () {
            card.classList.add('is-playing');
            toggle.setAttribute('aria-label', 'Pause video');
            if (window.SiteMediaSession && typeof window.SiteMediaSession.claim === 'function') {
                window.SiteMediaSession.claim('video');
            }
            pauseAll(card);
            pauseOtherPlayers();
        });

        video.addEventListener('pause', function () {
            card.classList.remove('is-playing');
            toggle.setAttribute('aria-label', 'Play video');
            if (window.SiteMediaSession && typeof window.SiteMediaSession.release === 'function') {
                window.SiteMediaSession.release('video');
            }
        });

        video.addEventListener('loadedmetadata', function () {
            duration.textContent = formatTime(video.duration);
            seek.disabled = false;
        });

        video.addEventListener('timeupdate', function () {
            current.textContent = formatTime(video.currentTime);
            if (video.duration) {
                seek.value = String(Math.round((video.currentTime / video.duration) * 1000));
            }
        });

        video.addEventListener('ended', function () {
            card.classList.remove('is-playing');
            toggle.setAttribute('aria-label', 'Play video');
            if (window.SiteMediaSession && typeof window.SiteMediaSession.release === 'function') {
                window.SiteMediaSession.release('video');
            }
        });

        seek.addEventListener('input', function () {
            if (!video.duration) {
                return;
            }
            video.currentTime = (Number(seek.value) / 1000) * video.duration;
        });

        volume.addEventListener('input', function () {
            video.volume = Number(volume.value);
            video.muted = false;
            mute.setAttribute('aria-pressed', 'false');
        });

        mute.addEventListener('click', function () {
            video.muted = !video.muted;
            mute.setAttribute('aria-pressed', video.muted ? 'true' : 'false');
        });

        fullscreen.addEventListener('click', function () {
            if (document.fullscreenElement) {
                document.exitFullscreen();
            } else if (video.requestFullscreen) {
                video.requestFullscreen();
            }
        });

        if (pip) {
            if (!document.pictureInPictureEnabled) {
                pip.disabled = true;
            } else {
                pip.addEventListener('click', function () {
                    if (document.pictureInPictureElement) {
                        document.exitPictureInPicture();
                    } else if (video.requestPictureInPicture) {
                        video.requestPictureInPicture();
                    }
                });
            }
        }

        if (captions) {
            var track = video.querySelector('track[kind="captions"]');
            if (!track) {
                captions.disabled = true;
            } else {
                captions.addEventListener('click', function () {
                    var textTrack = video.textTracks[0];
                    if (!textTrack) {
                        return;
                    }
                    textTrack.mode = textTrack.mode === 'showing' ? 'hidden' : 'showing';
                    captions.setAttribute('aria-pressed', textTrack.mode === 'showing' ? 'true' : 'false');
                });
            }
        }

        card._mediaUpdate = updateLock;
        updateLock();
    }

    function initEmbed(card) {
        var host = card.getAttribute('data-media-host') || 'youtube';
        var id = card.getAttribute('data-media-id') || '';
        var title = card.getAttribute('data-media-title') || 'video';
        var provider = host === 'vimeo' ? 'Vimeo' : 'YouTube';
        var button = card.querySelector('[data-media-embed-play]');
        var lock = card.querySelector('[data-media-embed-lock]');
        var enable = card.querySelector('[data-media-embed-enable]');
        var frame = card.querySelector('.media-video-frame');
        var iframe = null;

        if (!button || !frame) {
            return;
        }

        function removeIframe() {
            if (iframe && iframe.parentNode) {
                iframe.parentNode.removeChild(iframe);
            }
            iframe = null;
            card.classList.remove('is-playing');
            button.hidden = false;
            if (window.SiteMediaSession && typeof window.SiteMediaSession.release === 'function') {
                window.SiteMediaSession.release('video');
            }
        }

        card._mediaPause = removeIframe;

        function updateLock() {
            var allowed = hostEnabled(host);
            card.setAttribute('data-locked', allowed ? 'false' : 'true');
            if (lock) {
                lock.hidden = allowed;
            }
            button.textContent = allowed ? 'Play on ' + provider : 'Enable ' + provider;
            button.setAttribute('aria-label', allowed ? 'Play on ' + provider : 'Enable ' + provider + ' in Media settings');
            if (!allowed) {
                removeIframe();
            }
        }

        button.addEventListener('click', function () {
            if (!hostEnabled(host)) {
                updateLock();
                openSettings(host);
                return;
            }
            if (iframe || !id) {
                return;
            }
            pauseAll(card);
            pauseOtherPlayers();
            iframe = document.createElement('iframe');
            iframe.className = 'media-video-iframe';
            iframe.title = title + ' on ' + provider;
            iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
            iframe.allowFullscreen = true;
            if (host === 'vimeo') {
                iframe.src = 'https://player.vimeo.com/video/' + encodeURIComponent(id) + '?autoplay=1&dnt=1&api=1';
            } else {
                iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
                    '?autoplay=1&rel=0&modestbranding=1&enablejsapi=1&origin=' +
                    encodeURIComponent(window.location.origin);
            }
            frame.appendChild(iframe);
            card.classList.add('is-playing');
            button.hidden = true;
            if (window.SiteMediaSession && typeof window.SiteMediaSession.claim === 'function') {
                window.SiteMediaSession.claim('video');
            }
        });

        if (enable) {
            enable.addEventListener('click', function () {
                openSettings(host);
            });
        }

        card._mediaUpdate = updateLock;
        updateLock();
    }

    function initPlaylist() {
        var list = document.querySelector('[data-media-playlist]');
        if (!list) {
            return;
        }
        var url = new URL('assets/playlists/obliviability.json', siteRoot).href;
        fetch(url, { credentials: 'same-origin' })
            .then(function (response) {
                if (!response.ok) {
                    throw new Error('Playlist unavailable');
                }
                return response.json();
            })
            .then(function (data) {
                var tracks = data && Array.isArray(data.tracks) ? data.tracks : [];
                list.textContent = '';
                tracks.forEach(function (track) {
                    var item = document.createElement('li');
                    var link = document.createElement('a');
                    var number = document.createElement('span');
                    var name = document.createElement('span');
                    var length = document.createElement('span');
                    link.href = new URL(track.page || '', siteRoot).href;
                    link.className = 'media-playlist-track';
                    number.className = 'media-playlist-number';
                    name.className = 'media-playlist-name';
                    length.className = 'media-playlist-length';
                    number.textContent = track.track < 10 ? '0' + track.track : String(track.track);
                    name.textContent = track.title || 'Untitled';
                    length.textContent = track.duration || '';
                    if (track.page && window.location.pathname.indexOf(track.page.replace(/\/$/, '')) !== -1) {
                        item.className = 'is-current';
                        link.setAttribute('aria-current', 'true');
                    }
                    link.appendChild(number);
                    link.appendChild(name);
                    link.appendChild(length);
                    item.appendChild(link);
                    list.appendChild(item);
                });
            })
            .catch(function () {
                list.innerHTML = '<li class="media-playlist-empty">Playlist unavailable.</li>';
            });
    }

    function handleMediaMessage(event) {
        var data = event.data;
        if (typeof data === 'string') {
            try {
                data = JSON.parse(data);
            } catch (error) {
                return;
            }
        }
        if (!data || typeof data !== 'object') {
            return;
        }

        var isYouTube = event.origin === 'https://www.youtube-nocookie.com' ||
            event.origin === 'https://www.youtube.com';
        var isVimeo = event.origin === 'https://player.vimeo.com';
        var playing = (isYouTube && data.event === 'onStateChange' && Number(data.info) === 1) ||
            (isVimeo && (data.event === 'play' || data.method === 'play'));
        if (!playing) {
            return;
        }

        var sourceCard = null;
        document.querySelectorAll('[data-media-embed]').forEach(function (card) {
            var iframe = card.querySelector('iframe');
            if (iframe && iframe.contentWindow === event.source) {
                sourceCard = card;
            }
        });
        if (window.SiteMediaSession && typeof window.SiteMediaSession.claim === 'function') {
            window.SiteMediaSession.claim('video');
        }
        pauseAll(sourceCard);
        pauseOtherPlayers();
    }

    function updateAll() {
        document.querySelectorAll('[data-media-video]').forEach(function (card) {
            if (typeof card._mediaUpdate === 'function') {
                card._mediaUpdate();
            }
        });
        document.querySelectorAll('[data-media-embed]').forEach(function (card) {
            if (typeof card._mediaUpdate === 'function') {
                card._mediaUpdate();
            }
        });
    }

    document.addEventListener('site:playerprefschange', updateAll);

    window.SiteVideo = {
        pause: pauseAll,
        pauseAll: pauseAll
    };

    function init() {
        initTabs();
        document.querySelectorAll('[data-media-video]').forEach(initVideo);
        document.querySelectorAll('[data-media-embed]').forEach(initEmbed);
        initPlaylist();
        window.addEventListener('message', handleMediaMessage);
        if (window.SiteMediaSession && typeof window.SiteMediaSession.registerPause === 'function') {
            window.SiteMediaSession.registerPause('video', pauseAll);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
