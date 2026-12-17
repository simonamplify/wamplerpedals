// Prevent Divi YouTube players from adding iframe navigation entries to browser
// history. Stop and reset players when a popup closes or a slider changes, then
// restore them without autoplay so hidden videos cannot resume in the background.
export function pumVideo() {
    (function ($) {
        function youtubeUrl(iframe) {
            const src = iframe.getAttribute('src');
            if (!src) return null;

            let url;
            try {
                // Divi can insert a literal &amp; into the iframe's src.
                url = new URL(src.replace(/&amp;/g, '&'), document.baseURI);
            } catch (error) {
                console.error('Invalid popup video URL:', error);
                return null;
            }

            if (
                !/^(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)$/.test(
                    url.hostname
                ) ||
                !url.pathname.startsWith('/embed/')
            ) {
                return null;
            }

            return url;
        }

        function removeVideos($container) {
            const savedVideos = [];

            $container.find('.et_pb_video_box iframe[src]').each(function () {
                const iframe = this;
                const url = youtubeUrl(iframe);
                if (!url) return;

                // Stop playback without navigating the existing iframe, then
                // preserve its position and restore it without autoplay.
                url.searchParams.delete('autoplay');
                const placeholder = document.createComment('video player');
                $(iframe)
                    .closest('.et_pb_video, .et_pb_video_wrap')
                    .find('.et_pb_video_overlay')
                    .stop(true, true)
                    .css('opacity', 1)
                    .show();
                iframe.parentNode.insertBefore(placeholder, iframe);
                $(iframe).detach();
                iframe.setAttribute('src', url.href);
                savedVideos.push({ iframe: iframe, placeholder: placeholder });
            });

            return savedVideos;
        }

        function restoreVideos(savedVideos) {
            savedVideos.forEach(function (video) {
                if (video.placeholder.parentNode) {
                    video.placeholder.parentNode.replaceChild(
                        video.iframe,
                        video.placeholder
                    );
                } else {
                    console.error('Could not restore video: placeholder missing.');
                }
            });
        }

        document.addEventListener(
            'click',
            function (event) {
                if (!(event.target instanceof Element)) return;
                const overlay = event.target.closest(
                    '.et_pb_video .et_pb_video_overlay, .et_pb_video_wrap .et_pb_video_overlay'
                );
                if (!overlay) return;

                const iframe = overlay
                    .closest('.et_pb_video, .et_pb_video_wrap')
                    .querySelector('.et_pb_video_box iframe');
                const url = iframe && youtubeUrl(iframe);
                if (!url) return;

                event.preventDefault();
                event.stopPropagation();

                url.searchParams.set('autoplay', '1');
                // Divi's normal src change adds an iframe history entry.
                const replacement = iframe.cloneNode(true);
                replacement.setAttribute('src', url.href);
                iframe.parentNode.replaceChild(replacement, iframe);
                $(overlay).fadeTo(500, 0, function () {
                    $(this).hide();
                });
            },
            // Run before Divi's delegated click handler changes the iframe URL.
            true
        );

        // Remove players before Popup Maker's close handler can reload them.
        $(document).on('pumBeforeClose', '.pum', function () {
            const $popup = $(this);
            const savedVideos = removeVideos($popup);

            if (savedVideos.length) {
                $popup.data('pumSavedVideos', savedVideos);
            }
        });

        $(document).on('pumBeforeOpen', '.pum', function () {
            const $popup = $(this);
            const savedVideos = $popup.data('pumSavedVideos');
            if (!savedVideos) return;

            restoreVideos(savedVideos);
            $popup.removeData('pumSavedVideos');
        });

        // Keep outgoing players detached until Divi finishes reloading slides.
        $(document).on('slide', '.et_pb_video_slider .et_pb_slider', function (event, slides) {
            const savedVideos = removeVideos(slides.current);
            if (savedVideos.length) {
                $(this).data('pumSliderVideos', savedVideos);
            }
        });

        $(document).on('simple_slider_after_move_to', '.et_pb_video_slider .et_pb_slider', function () {
            const $slider = $(this);
            const savedVideos = $slider.data('pumSliderVideos');
            if (!savedVideos) return;

            restoreVideos(savedVideos);
            $slider.removeData('pumSliderVideos');
        });
    })(jQuery);
}
