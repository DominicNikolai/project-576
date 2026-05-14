document.addEventListener("DOMContentLoaded", () => {
    const slideshow = document.querySelector(".kenburns-slideshow");
    const slides = Array.from(slideshow?.children || []);
    const totalSlides = slides.length;

    if (totalSlides === 0) return;

    const SLIDE_INTERVAL_MS = 12000;
    const OPACITY_DURATION = 3;
    const SWAP_FACTOR = 0.6;
    const ANIMATION_DURATION = (SLIDE_INTERVAL_MS / 1000) + OPACITY_DURATION;
    const ANIMATION_EASING = "cubic-bezier(0.25, 0.1, 0.25, 1.0)";
    const OPACITY_TRANSITION = `opacity ${OPACITY_DURATION}s ease-in-out`;
    const SWAP_TIME = SLIDE_INTERVAL_MS * SWAP_FACTOR;

    const animationGroups = {
        pan: ["pan-right", "pan-left", "pan-down", "pan-up"],
        panZoom: [
            "pan-zoom-in-right", "pan-zoom-in-left", "pan-zoom-in-down", "pan-zoom-in-up",
            "pan-zoom-out-right", "pan-zoom-out-left", "pan-zoom-out-down", "pan-zoom-out-up"
        ],
        diagonal: [
            "pan-zoom-in-top-left-to-bottom-right", "pan-zoom-out-bottom-right-to-top-left",
            "pan-zoom-in-bottom-left-to-top-right", "pan-zoom-out-top-right-to-bottom-left",
            "pan-zoom-in-top-right-to-bottom-left", "pan-zoom-out-bottom-left-to-top-right"
        ]
    };

    const loopIndex = (index, size) => {
        return ((index % size) + size) % size;
    };

    const getSelectedAnimations = (groups) => {
        return groups.flatMap(group => animationGroups[group] || []);
    };

    let selectedAnimations = getSelectedAnimations(slideshow?.dataset.animations?.split(",") || []);

    for (let i = selectedAnimations.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        if (i !== j) {
            [selectedAnimations[i], selectedAnimations[j]] = [selectedAnimations[j], selectedAnimations[i]];
        }
    }

    const totalAnimations = selectedAnimations.length;
    const imgMap = new Array(totalSlides);

    for (let i = 0; i < totalSlides; i++) {
        const slide = slides[i];
        imgMap[i] = slide.querySelector("img");
    }

    let isPlaying = false;
    let rafId = null;
    let lastFrameTime = performance.now() - SWAP_TIME;
    let activeSlideIndex = 0,
        activeAnimationIndex = 0;
    let hasStarted = false;

    const animate = (timestamp) => {
        if (!isPlaying) return;

        if (timestamp - lastFrameTime >= SWAP_TIME) {
            nextSlide();
            lastFrameTime = timestamp;
        }

        rafId = requestAnimationFrame(animate);
    };

    const startAnimation = (forceNext = false) => {
        if (isPlaying) return;
        isPlaying = true;
        lastFrameTime = performance.now();

        if (!hasStarted) {
            hasStarted = true;
            preloadNextImage(0, () => {
                showSlide(activeSlideIndex, activeAnimationIndex, false, true);
                rafId = requestAnimationFrame(animate);
                preloadNextImage(1);
            });
        } else if (forceNext) {
            lastFrameTime -= SWAP_TIME;
            nextSlide();
        } else {
            showSlide(activeSlideIndex, activeAnimationIndex, true);
            rafId = requestAnimationFrame(animate);
        }
    };

    const stopAnimation = () => {
        if (!isPlaying) return;
        isPlaying = false;

        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
    };

    const showSlide = (slideIndex, animationIndex, forceReflow = false, isFirstSlide = false) => {

        const prevSlideIndex = loopIndex(slideIndex - 1, totalSlides);

        const prevSlide = slides[prevSlideIndex];
        const currentSlide = slides[slideIndex];

        prevSlide.style.zIndex = 1;

        if (isFirstSlide) {
            currentSlide.style.transition = OPACITY_TRANSITION;
            setTimeout(() => {
                currentSlide.style.opacity = 1;
            }, 0);
        } else {
            currentSlide.style.cssText = "z-index:0;display:block;opacity:1;";
        }

        prevSlide.style.transition = OPACITY_TRANSITION;

        setTimeout(() => {
            prevSlide.style.opacity = 0;
        }, 0);

        const img = imgMap[slideIndex];
        img.style.animation = "none";

        if (forceReflow) {
            requestAnimationFrame(() => {
                img.style.animation = `${selectedAnimations[animationIndex]} ${ANIMATION_DURATION}s ${ANIMATION_EASING} infinite`;
            });
        } else {
            setTimeout(() => {
                img.style.animation = `${selectedAnimations[animationIndex]} ${ANIMATION_DURATION}s ${ANIMATION_EASING} infinite`;
            }, 0);
        }

        setTimeout(() => {
            prevSlide.style.cssText = "z-index:0;display:none;opacity:0;";
        }, OPACITY_DURATION * 1000);
    };

    const nextSlide = () => {

        const nextSlideIndex = loopIndex(activeSlideIndex + 1, totalSlides);
        const nextAnimationIndex = loopIndex(activeAnimationIndex + 1, totalAnimations);

        preloadNextImage(loopIndex(nextSlideIndex + 1, totalSlides));

        activeSlideIndex = nextSlideIndex;
        activeAnimationIndex = nextAnimationIndex;
        showSlide(activeSlideIndex, activeAnimationIndex);
    };

    const loadedIndexes = new Set();

    const preloadNextImage = (index, callback = null) => {
        const img = imgMap[index];
        if (loadedIndexes.has(index)) {
            if (callback) callback();
            return;
        }

        loadedIndexes.add(index);
        img.classList.add("loading");

        const picture = img.closest("picture");
        if (picture) {
            const sources = picture.getElementsByTagName("source");
            for (let source of sources) {
                if (source.dataset.srcset && source.srcset !== source.dataset.srcset) {
                    source.srcset = source.dataset.srcset;
                }
            }
        }

        if (img.dataset.src && img.src !== img.dataset.src) {
            img.src = img.dataset.src;
        }

        if (img.dataset.srcset && img.srcset !== img.dataset.srcset) {
            img.srcset = img.dataset.srcset;
        }

        img.onload = () => {
            img.decode()
                .then(() => {
                    img.classList.add("loaded");
                    img.classList.remove("loading");
                    if (callback) callback();
                })
                .catch((e) => {
                    console.error("Image decode error:", e, img);
                    img.classList.remove("loading");
                    if (callback) callback();
                });
        };

        img.onerror = (e) => {
            console.error("Image load failed:", e, img);
            img.classList.remove("loading");
            if (callback) callback();
        };
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting && !isPlaying) {
                startAnimation();
            } else if (!entry.isIntersecting && isPlaying) {
                stopAnimation();
            }
        });
    }, {
        root: null,
        rootMargin: '0px 0px 32px 0px',
        threshold: 0
    });

    observer.observe(slideshow);

    const cleanup = () => {
        stopAnimation();
        observer.disconnect();
        let slide;
        let i = 0;
        for (; i < totalSlides; i++) {
            slide = slides[i];
            slide.style.cssText = "";
        }
    };

    window.addEventListener("beforeunload", cleanup);
    window.addEventListener("pagehide", cleanup);

});