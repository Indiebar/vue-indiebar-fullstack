import type { Ref } from "vue";

/** Повторные появления и закреплённая презентация публичного лендинга. */
export function useLandingMotion(root: Ref<HTMLElement | null>, activeSection: Ref<number>): void {
  let revealObserver: IntersectionObserver | undefined;
  let resizeObserver: ResizeObserver | undefined;
  let motionQuery: MediaQueryList | undefined;
  let wideQuery: MediaQueryList | undefined;
  let showcase: HTMLElement | null = null;
  let track: HTMLElement | null = null;
  let previews: HTMLElement[] = [];
  let serviceCards: HTMLElement[] = [];
  let servicesGrid: HTMLElement | null = null;
  let sections: HTMLElement[] = [];
  let targets: HTMLElement[] = [];
  let frame = 0;
  let readyFrame = 0;
  let horizontal = false;
  let travel = 0;
  let horizontalDistance = 0;

  function updateScroll(): void {
    frame = 0;
    if (horizontal && showcase && track) {
      const progress = Math.max(
        0,
        Math.min(1, (16 - showcase.getBoundingClientRect().top) / travel),
      );
      track.style.transform = `translate3d(${-progress * horizontalDistance}px, 0, 0)`;
    }

    if (servicesGrid && !motionQuery?.matches) {
      const top = servicesGrid.getBoundingClientRect().top;
      const scrollY = window.scrollY;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const [firstCard, secondCard] = serviceCards;
      const stacked = Boolean(
        firstCard && secondCard && firstCard.offsetTop !== secondCard.offsetTop,
      );
      serviceCards.forEach((card, index) => {
        const stagger = stacked ? 0 : ([1, 0, 2][index] ?? 0) * 45;
        const distance = Math.min(220, window.innerHeight * 0.35);
        const entryScroll = scrollY + top + card.offsetTop - window.innerHeight * 0.9 + stagger;
        // Последняя секция должна полностью раскрыться до конца доступной прокрутки.
        const endScroll = Math.min(entryScroll + distance, maxScroll);
        const startScroll = Math.min(entryScroll, endScroll - Math.min(distance, 100));
        const progress = Math.max(
          0,
          Math.min(1, (scrollY - startScroll) / Math.max(1, endScroll - startScroll)),
        );
        const eased = progress * progress * (3 - 2 * progress);
        card.style.setProperty("--landing-service-progress", String(eased));
      });
    }

    const midpoint = window.innerHeight * 0.5;
    const current = sections.find((section) => {
      const bounds = section.getBoundingClientRect();
      return bounds.top <= midpoint && bounds.bottom > midpoint;
    });
    if (current) activeSection.value = Number(current.dataset.landingSection);
  }

  function scheduleScroll(): void {
    if (!frame) frame = requestAnimationFrame(updateScroll);
  }

  function configureShowcase(): void {
    if (!showcase || !track) return;
    horizontal = Boolean(wideQuery?.matches && !motionQuery?.matches);
    const previewWidth = Math.max(1, (track.clientWidth - 48) / 2);
    track.style.removeProperty("--landing-preview-width");
    const contents = previews.map((preview) => {
      preview.style.height = "";
      preview.parentElement?.style.removeProperty("--landing-preview-width");
      const content = preview.firstElementChild as HTMLElement | null;
      if (content) {
        content.style.transform = "";
        content.style.width = horizontal ? `${previewWidth}px` : "";
        const table = content.querySelector<HTMLElement>(".schedule-demo-table");
        if (horizontal && table && window.matchMedia("(min-width: 80rem)").matches) {
          // На десктопе показываем все колонки графика без обрезания и внутреннего скролла.
          content.style.width = `${Math.max(previewWidth, table.scrollWidth + 26)}px`;
        }
      }
      return content;
    });
    const tallest = Math.max(1, ...contents.map((content) => content?.offsetHeight ?? 0));
    const widest = Math.max(1, ...contents.map((content) => content?.offsetWidth ?? 0));
    const descriptionWidth =
      track.querySelector<HTMLElement>(".landing-home-copy")?.offsetWidth ?? 384;
    const availableWidth = Math.max(1, track.clientWidth - descriptionWidth - 48);
    const scale = Math.min(
      0.85,
      Math.max(1, window.innerHeight - 112) / tallest,
      availableWidth / widest,
    );
    if (horizontal) {
      // Колонка занимает видимую ширину демо, чтобы вся группа центрировалась точно.
      previews.forEach((preview, index) => {
        const content = contents[index];
        if (!content) return;
        preview.parentElement?.style.setProperty(
          "--landing-preview-width",
          `${content.offsetWidth * scale}px`,
        );
        preview.style.height = `${content.offsetHeight * scale}px`;
        content.style.transform = `scale(${scale})`;
      });
    }
    const stageHeight = track.getBoundingClientRect().height;
    const firstSlide = track.firstElementChild as HTMLElement | null;
    const lastSlide = track.lastElementChild as HTMLElement | null;
    horizontalDistance = firstSlide && lastSlide ? lastSlide.offsetLeft - firstSlide.offsetLeft : 0;
    travel = Math.max(1, window.innerHeight * 2);
    showcase.style.height = horizontal ? `${stageHeight + travel}px` : "";
    if (!horizontal) track.style.transform = "";
    cancelAnimationFrame(frame);
    updateScroll();
  }

  function configureReveals(): void {
    revealObserver?.disconnect();
    targets.forEach((target) => target.removeAttribute("data-reveal-state"));
    if (motionQuery?.matches || !("IntersectionObserver" in window)) return;

    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const target = entry.target as HTMLElement;
          if (!entry.isIntersecting && !target.contains(document.activeElement)) {
            // Сбрасываем только после полного выхода за границы экрана.
            target.dataset.revealState = "hidden";
          } else if (entry.intersectionRatio >= 0.12) {
            target.dataset.revealState = "visible";
          }
        });
      },
      { threshold: [0, 0.12] },
    );
    targets.forEach((target) => {
      target.dataset.revealState = "hidden";
      revealObserver?.observe(target);
    });
  }

  function configureServices(): void {
    serviceCards.forEach((card) => {
      card.toggleAttribute("data-service-motion", !motionQuery?.matches);
      card.style.removeProperty("--landing-service-progress");
    });
    scheduleScroll();
  }

  function handleMotionChange(): void {
    configureReveals();
    configureServices();
    configureShowcase();
  }

  function revealFocused(event: FocusEvent): void {
    if (!(event.target instanceof HTMLElement)) return;
    const target = event.target.closest<HTMLElement>("[data-landing-reveal]");
    if (target) target.dataset.revealState = "visible";
  }

  onMounted(() => {
    if (!root.value) return;
    showcase = root.value.querySelector(".landing-showcase");
    track = root.value.querySelector(".landing-showcase-track");
    previews = Array.from(root.value.querySelectorAll<HTMLElement>('[data-landing-reveal="demo"]'));
    sections = Array.from(root.value.querySelectorAll<HTMLElement>("[data-landing-section]"));
    targets = Array.from(
      root.value.querySelectorAll<HTMLElement>(
        '[data-landing-reveal]:not([data-landing-reveal="service"]):not([data-landing-critical])',
      ),
    );
    serviceCards = Array.from(root.value.querySelectorAll<HTMLElement>(".landing-service-card"));
    servicesGrid = root.value.querySelector(".landing-services-grid");
    motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    wideQuery = window.matchMedia(
      "(scripting: enabled) and (min-width: 80rem), (scripting: enabled) and (min-width: 64rem) and (orientation: landscape)",
    );
    configureShowcase();
    configureReveals();
    configureServices();
    readyFrame = requestAnimationFrame(() => {
      // К этому кадру применены также реактивные настройки мобильной навигации.
      updateScroll();
      root.value?.setAttribute("data-landing-motion-ready", "");
    });
    motionQuery.addEventListener("change", handleMotionChange);
    wideQuery.addEventListener("change", configureShowcase);
    window.addEventListener("scroll", scheduleScroll, { passive: true });
    window.addEventListener("resize", configureShowcase);
    root.value.addEventListener("focusin", revealFocused);
    if ("ResizeObserver" in window && track) {
      resizeObserver = new ResizeObserver(configureShowcase);
      resizeObserver.observe(track);
      previews.forEach((preview) => {
        if (preview.firstElementChild) resizeObserver?.observe(preview.firstElementChild);
      });
    }
  });

  onBeforeUnmount(() => {
    revealObserver?.disconnect();
    resizeObserver?.disconnect();
    motionQuery?.removeEventListener("change", handleMotionChange);
    wideQuery?.removeEventListener("change", configureShowcase);
    window.removeEventListener("scroll", scheduleScroll);
    window.removeEventListener("resize", configureShowcase);
    root.value?.removeEventListener("focusin", revealFocused);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(readyFrame);
  });
}
