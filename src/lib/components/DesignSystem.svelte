<script lang="ts">
  import { onMount } from "svelte";

  // ─── Stagger Grid ───
  let staggerCells: HTMLDivElement[] = [];
  let staggerGridEl: HTMLDivElement;

  function triggerStagger() {
    staggerCells.forEach((cell) => cell.classList.remove("visible"));
    requestAnimationFrame(() => {
      staggerCells.forEach((cell, i) => {
        setTimeout(() => {
          cell.classList.add("visible");
        }, i * 50);
      });
    });
  }

  function handleStaggerClick() {
    staggerCells.forEach((c) => c.classList.remove("visible"));
    setTimeout(triggerStagger, 80);
  }

  function handleStaggerKeydown(e: KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      staggerCells.forEach((c) => c.classList.remove("visible"));
      setTimeout(triggerStagger, 80);
    }
  }

  // ─── Motion Stage Toggle ───
  function handleMotionStageClick(e: MouseEvent) {
    const stage = e.currentTarget as HTMLElement;
    stage.classList.toggle("active");
  }

  // ─── Color Swatch Copy ───
  let copiedSwatch: string | null = $state(null);
  let copyTimeout: ReturnType<typeof setTimeout>;

  function copySwatchValue(value: string, id: string) {
    navigator.clipboard
      .writeText(value)
      .then(() => {
        copiedSwatch = id;
        clearTimeout(copyTimeout);
        copyTimeout = setTimeout(() => {
          copiedSwatch = null;
        }, 1200);
      })
      .catch(() => {});
  }

  // ─── Accordion ───
  let openAccordions = $state(new Set<number>());

  function toggleAccordion(index: number) {
    const next = new Set(openAccordions);
    if (next.has(index)) {
      next.delete(index);
    } else {
      next.add(index);
    }
    openAccordions = next;
  }

  // ─── Modal ───
  let openModalState = $state<string | null>(null);
  let previousFocus: HTMLElement | null = null;

  function openModal(id: string) {
    previousFocus = document.activeElement as HTMLElement;
    openModalState = id;
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    openModalState = null;
    document.body.style.overflow = "";
    if (previousFocus) previousFocus.focus();
  }

  function handleBackdropKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      closeModal();
      return;
    }
    if (e.key !== "Tab") return;

    const backdrop = e.currentTarget as HTMLElement;
    const focusable = backdrop.querySelectorAll(
      'button, input, [tabindex]:not([tabindex="-1"])',
    );
    const first = focusable[0] as HTMLElement;
    const last = focusable[focusable.length - 1] as HTMLElement;

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === e.currentTarget) {
      closeModal();
    }
  }

  // ─── Search-ahead Select ───
  const saData = [
    { id: "node-01", label: "node-01.prod", meta: "us-east-1a", icon: "▣" },
    { id: "node-02", label: "node-02.prod", meta: "us-east-1b", icon: "▣" },
    { id: "node-03", label: "node-03.prod", meta: "us-east-1c", icon: "▣" },
    { id: "node-04", label: "node-04.staging", meta: "us-west-2a", icon: "▢" },
    {
      id: "svc-api",
      label: "service-api-gateway",
      meta: "port 8080",
      icon: "◆",
    },
    { id: "svc-auth", label: "service-auth", meta: "port 8443", icon: "◆" },
    {
      id: "svc-monitor",
      label: "service-monitor",
      meta: "port 9090",
      icon: "◆",
    },
    { id: "db-primary", label: "db-primary", meta: "postgres-14", icon: "◇" },
    {
      id: "db-replica",
      label: "db-replica-east",
      meta: "postgres-14",
      icon: "◇",
    },
    { id: "cache-01", label: "cache-redis-01", meta: "port 6379", icon: "○" },
    { id: "cache-02", label: "cache-redis-02", meta: "port 6379", icon: "○" },
    { id: "queue-01", label: "queue-broker-01", meta: "amqp 5672", icon: "▷" },
    { id: "zone-east", label: "zone-us-east-1", meta: "3 nodes", icon: "▧" },
    { id: "zone-west", label: "zone-us-west-2", meta: "1 node", icon: "▧" },
  ];

  let saQuery = $state("");
  let saSelected = $state<string[]>([]);
  let saHighlighted = $state(-1);
  let saDropdownOpen = $state(false);

  let saFiltered = $derived(
    saData
      .filter((item) => !saSelected.includes(item.id))
      .filter((item) => {
        const q = saQuery.toLowerCase().trim();
        if (!q) return true;
        return (
          item.label.toLowerCase().includes(q) ||
          item.meta.toLowerCase().includes(q)
        );
      }),
  );

  function highlightText(text: string, query: string): string {
    if (!query) return text;
    const regex = new RegExp(
      `(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
      "gi",
    );
    return text.replace(regex, "<mark>$1</mark>");
  }

  function saSelect(id: string) {
    const item = saData.find((d) => d.id === id);
    if (!item || saSelected.includes(id)) return;
    saSelected = [...saSelected, id];
    saQuery = "";
    saHighlighted = -1;
  }

  function saDeselect(id: string) {
    saSelected = saSelected.filter((s) => s !== id);
  }

  function saCloseDropdown() {
    saDropdownOpen = false;
    saHighlighted = -1;
  }

  function saOpenDropdown() {
    saDropdownOpen = true;
    saHighlighted = -1;
  }

  function saHandleInputFocus() {
    saOpenDropdown();
  }

  function saHandleInput() {
    saOpenDropdown();
  }

  function saHandleKeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (saFiltered.length) {
        saHighlighted = Math.min(saHighlighted + 1, saFiltered.length - 1);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (saFiltered.length) {
        saHighlighted = Math.max(saHighlighted - 1, 0);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (saHighlighted >= 0 && saFiltered[saHighlighted]) {
        saSelect(saFiltered[saHighlighted].id);
      }
    } else if (e.key === "Escape") {
      saCloseDropdown();
    } else if (e.key === "Backspace" && saQuery === "" && saSelected.length) {
      saDeselect(saSelected[saSelected.length - 1]);
    }
  }

  let saContainerEl: HTMLDivElement;

  function saHandleOutsideClick(e: MouseEvent) {
    if (saContainerEl && !saContainerEl.contains(e.target as Node)) {
      saCloseDropdown();
    }
  }

  // ─── Toast System ───
  interface Toast {
    id: number;
    variant: string;
    preset: { title: string; message: string; duration: number };
  }

  let toasts = $state<Toast[]>([]);
  let toastCounter = $state(0);

  const toastPresets: Record<
    string,
    { title: string; message: string; duration: number }
  > = {
    default: {
      title: "Notification",
      message: "System event registered. No action required.",
      duration: 4500,
    },
    success: {
      title: "Operation Complete",
      message: "Deployment a3f7c2e rolled out successfully across all zones.",
      duration: 4500,
    },
    warning: {
      title: "Degraded Performance",
      message: "Node-03 latency exceeding 200ms threshold. Investigating.",
      duration: 5500,
    },
    danger: {
      title: "Alert Triggered",
      message:
        "SEV-2: Cache miss rate exceeded 40% on redis-01. Automatic remediation pending.",
      duration: 6000,
    },
  };

  function showToast(variant: string) {
    const preset = toastPresets[variant] || toastPresets.default;
    const id = ++toastCounter;
    const toast: Toast = { id, variant, preset };
    toasts = [...toasts, toast];

    setTimeout(() => {
      dismissToast(id);
    }, preset.duration);
  }

  function dismissToast(id: number) {
    toasts = toasts.filter((t) => t.id !== id);
  }

  // ─── Lifecycle ───
  onMount(() => {
    // Initial stagger
    setTimeout(triggerStagger, 800);

    // Intersection Observer for scroll-triggered entrances
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).style.animationPlayState = "running";
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 },
    );

    document.querySelectorAll(".entrance").forEach((el) => {
      observer.observe(el);
    });

    // Click outside for search-ahead
    document.addEventListener("click", saHandleOutsideClick);

    // Auto-focus first focusable in modal
    return () => {
      document.removeEventListener("click", saHandleOutsideClick);
    };
  });

  // Focus management for modals
  let confirmBackdrop = $state<HTMLDivElement>();
  let configBackdrop = $state<HTMLDivElement>();
  let dangerBackdrop = $state<HTMLDivElement>();

  $effect(() => {
    if (openModalState === "modal-confirm" && confirmBackdrop) {
      const first = confirmBackdrop.querySelector(
        ".modal-close, .btn, input, [tabindex]",
      ) as HTMLElement;
      if (first) first.focus();
    } else if (openModalState === "modal-config" && configBackdrop) {
      const first = configBackdrop.querySelector(
        ".modal-close, .btn, input, [tabindex]",
      ) as HTMLElement;
      if (first) first.focus();
    } else if (openModalState === "modal-danger" && dangerBackdrop) {
      const first = dangerBackdrop.querySelector(
        ".modal-close, .btn, input, [tabindex]",
      ) as HTMLElement;
      if (first) first.focus();
    }
  });
</script>

<!-- ─── DS Navigation ─── -->
<nav class="ds-nav" role="navigation" aria-label="Design system navigation">
  <div class="ds-nav-inner">
    <a href="#" class="ds-nav-brand">
      <span class="brand-mark"></span>
      Glacier
      <span class="ds-nav-seed">DS2-GLACIER-7742</span>
    </a>
    <ul class="ds-nav-links">
      <li><a href="#colors">Colors</a></li>
      <li><a href="#type">Type</a></li>
      <li><a href="#spacing">Spacing</a></li>
      <li><a href="#components">Components</a></li>
      <li><a href="#motion">Motion</a></li>
      <li><a href="#principles">Principles</a></li>
    </ul>
  </div>
</nav>

<!-- ─── Hero ─── -->
<header class="hero grid-bg">
  <div class="hero-classification entrance">
    <span class="class-line"></span>
    Design System Specification — v2.0
  </div>
  <h1 class="hero-title entrance entrance-d1">
    Precision by<br /><span class="accent-word">constraint</span>.
  </h1>
  <p class="hero-desc entrance entrance-d2">
    Glacier is a design system for critical infrastructure tooling — where
    clarity is safety and every pixel carries weight. No decoration without
    purpose. No ambiguity without consequence. Built for the people who keep
    systems running at 3 AM.
  </p>
  <div class="hero-specs entrance entrance-d3">
    <div class="hero-spec">
      <span class="hero-spec-label">Color Space</span>
      <span class="hero-spec-value">OKLCH</span>
    </div>
    <div class="hero-spec">
      <span class="hero-spec-label">Type Scale</span>
      <span class="hero-spec-value">1.25&times;</span>
    </div>
    <div class="hero-spec">
      <span class="hero-spec-label">Grid Base</span>
      <span class="hero-spec-value">4 px</span>
    </div>
    <div class="hero-spec">
      <span class="hero-spec-label">Fonts</span>
      <span class="hero-spec-value">2</span>
    </div>
  </div>
</header>

<hr class="divider" />

<!-- ─── Colors ─── -->
<section class="section" id="colors" aria-labelledby="colors-title">
  <div class="section-header entrance">
    <span class="section-number">01</span>
    <h2 class="section-title" id="colors-title">Color Palette</h2>
  </div>

  <div class="color-grid entrance entrance-d1">
    <!-- Accent family -->
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "accent"}
      tabindex="0"
      role="button"
      aria-label="Copy accent color token"
      onclick={() => copySwatchValue("oklch(0.44 0.11 250)", "accent")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.44 0.11 250)", "accent");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-accent"
        data-token="--color-accent"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Accent</span>
        <span class="color-swatch-value">oklch(0.44 0.11 250)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "accent-light"}
      tabindex="0"
      role="button"
      aria-label="Copy accent light color token"
      onclick={() => copySwatchValue("oklch(0.72 0.06 250)", "accent-light")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.72 0.06 250)", "accent-light");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-accent-light"
        data-token="--color-accent-light"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Accent Light</span>
        <span class="color-swatch-value">oklch(0.72 0.06 250)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "accent-dark"}
      tabindex="0"
      role="button"
      aria-label="Copy accent dark color token"
      onclick={() => copySwatchValue("oklch(0.28 0.08 250)", "accent-dark")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.28 0.08 250)", "accent-dark");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-accent-dark"
        data-token="--color-accent-dark"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Accent Dark</span>
        <span class="color-swatch-value">oklch(0.28 0.08 250)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "accent-muted"}
      tabindex="0"
      role="button"
      aria-label="Copy accent muted color token"
      onclick={() => copySwatchValue("oklch(0.93 0.02 250)", "accent-muted")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.93 0.02 250)", "accent-muted");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-accent-muted"
        data-token="--color-accent-muted"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Accent Muted</span>
        <span class="color-swatch-value">oklch(0.93 0.02 250)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>

    <!-- Surface family -->
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "surface"}
      tabindex="0"
      role="button"
      aria-label="Copy surface color token"
      onclick={() => copySwatchValue("oklch(0.98 0.003 250)", "surface")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.98 0.003 250)", "surface");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-surface"
        data-token="--color-surface"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Surface</span>
        <span class="color-swatch-value">oklch(0.98 0.003 250)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "surface-raised"}
      tabindex="0"
      role="button"
      aria-label="Copy surface raised color token"
      onclick={() => copySwatchValue("oklch(0.96 0.005 250)", "surface-raised")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.96 0.005 250)", "surface-raised");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-surface-raised"
        data-token="--color-surface-raised"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Raised</span>
        <span class="color-swatch-value">oklch(0.96 0.005 250)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "surface-sunken"}
      tabindex="0"
      role="button"
      aria-label="Copy surface sunken color token"
      onclick={() =>
        copySwatchValue("oklch(0.935 0.006 250)", "surface-sunken")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.935 0.006 250)", "surface-sunken");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-surface-sunken"
        data-token="--color-surface-sunken"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Sunken</span>
        <span class="color-swatch-value">oklch(0.935 0.006 250)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>

    <!-- Text family -->
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "text"}
      tabindex="0"
      role="button"
      aria-label="Copy text color token"
      onclick={() => copySwatchValue("oklch(0.14 0.01 250)", "text")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.14 0.01 250)", "text");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-text"
        data-token="--color-text"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Text Primary</span>
        <span class="color-swatch-value">oklch(0.14 0.01 250)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "text-secondary"}
      tabindex="0"
      role="button"
      aria-label="Copy text secondary color token"
      onclick={() => copySwatchValue("oklch(0.40 0.012 250)", "text-secondary")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.40 0.012 250)", "text-secondary");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-text-secondary"
        data-token="--color-text-secondary"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Text Secondary</span>
        <span class="color-swatch-value">oklch(0.40 0.012 250)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>

    <!-- Semantic family -->
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "success"}
      tabindex="0"
      role="button"
      aria-label="Copy success color token"
      onclick={() => copySwatchValue("oklch(0.68 0.14 160)", "success")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.68 0.14 160)", "success");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-success"
        data-token="--color-success"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Success</span>
        <span class="color-swatch-value">oklch(0.68 0.14 160)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "warning"}
      tabindex="0"
      role="button"
      aria-label="Copy warning color token"
      onclick={() => copySwatchValue("oklch(0.76 0.13 80)", "warning")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.76 0.13 80)", "warning");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-warning"
        data-token="--color-warning"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Warning</span>
        <span class="color-swatch-value">oklch(0.76 0.13 80)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>
    <div
      class="color-swatch"
      class:copied={copiedSwatch === "danger"}
      tabindex="0"
      role="button"
      aria-label="Copy danger color token"
      onclick={() => copySwatchValue("oklch(0.58 0.17 22)", "danger")}
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          copySwatchValue("oklch(0.58 0.17 22)", "danger");
        }
      }}
    >
      <div
        class="color-swatch-fill swatch-danger"
        data-token="--color-danger"
      ></div>
      <div class="color-swatch-info">
        <span class="color-swatch-name">Danger</span>
        <span class="color-swatch-value">oklch(0.58 0.17 22)</span>
      </div>
      <div class="copy-confirm">Copied</div>
    </div>
  </div>
</section>

<hr class="divider-dashed" />

<!-- ─── Typography ─── -->
<section class="section" id="type" aria-labelledby="type-title">
  <div class="section-header entrance">
    <span class="section-number">02</span>
    <h2 class="section-title" id="type-title">Typography</h2>
  </div>

  <div class="type-specimen entrance entrance-d1">
    <div class="type-row">
      <div class="type-meta">
        <span class="type-token-name">--text-3xl</span>
        <span class="type-token-value">clamp(2.8, 5.5vw, 4.768)</span>
      </div>
      <span class="type-sample-display specimen-3xl">Specification</span>
    </div>
    <div class="type-row">
      <div class="type-meta">
        <span class="type-token-name">--text-2xl</span>
        <span class="type-token-value">2.441rem / 600</span>
      </div>
      <span class="type-sample-display specimen-2xl">Subsystem Header</span>
    </div>
    <div class="type-row">
      <div class="type-meta">
        <span class="type-token-name">--text-xl</span>
        <span class="type-token-value">1.953rem / 600</span>
      </div>
      <span class="type-sample-display specimen-xl">Component Title</span>
    </div>
    <div class="type-row">
      <div class="type-meta">
        <span class="type-token-name">--text-lg</span>
        <span class="type-token-value">1.563rem / 500</span>
      </div>
      <span class="type-sample-display specimen-lg">Section Label</span>
    </div>
    <div class="type-row">
      <div class="type-meta">
        <span class="type-token-name">--text-md</span>
        <span class="type-token-value">1.25rem / 500</span>
      </div>
      <span class="type-sample-display specimen-md">Subsection</span>
    </div>
    <div class="type-row">
      <div class="type-meta">
        <span class="type-token-name">--text-base</span>
        <span class="type-token-value">1rem / 400</span>
      </div>
      <p class="type-sample-body specimen-base">
        Body text in Figtree balances warmth with geometric clarity. Its open
        apertures and moderate x-height keep paragraphs legible in long
        monitoring sessions. Weight 400 reads light but never fragile — critical
        when the next alert could arrive at any moment.
      </p>
    </div>
    <div class="type-row">
      <div class="type-meta">
        <span class="type-token-name">--text-sm</span>
        <span class="type-token-value">0.8125rem / 400</span>
      </div>
      <p class="type-sample-body specimen-sm">
        Small body for metadata, timestamps, and secondary readings. Subordinate
        to the main flow but never disposable.
      </p>
    </div>
    <div class="type-row">
      <div class="type-meta">
        <span class="type-token-name">--text-xs</span>
        <span class="type-token-value">0.7rem / 500 / UC</span>
      </div>
      <span class="type-sample-display specimen-xs"
        >Classification / Reference</span
      >
    </div>
  </div>

  <!-- Font pair detail -->
  <div class="font-pair-grid entrance entrance-d2">
    <div class="font-pair-card">
      <span class="font-pair-label">Display Font</span>
      <h3 class="font-pair-name">Chakra Petch</h3>
      <span class="font-pair-classification"
        >Geometric sans / Angular terminals / Thai-Latin</span
      >
      <p class="font-pair-sample display-sample">
        ABCDEFGHIJKLMNOPQRSTUVWXYZ<br />
        0123456789 — Off-nominal. Alert.
      </p>
    </div>
    <div class="font-pair-card">
      <span class="font-pair-label">Body Font</span>
      <h3
        class="font-pair-name"
        style="font-family: var(--font-body); letter-spacing: normal; text-transform: none;"
      >
        Figtree
      </h3>
      <span class="font-pair-classification"
        >Humanist sans / Open apertures / Latin</span
      >
      <p class="font-pair-sample body-sample">
        abcdefghijklmnopqrstuvwxyz<br />
        0123456789 — Nominal. Clear. Read.
      </p>
    </div>
  </div>
</section>

<hr class="divider-dashed" />

<!-- ─── Spacing ─── -->
<section class="section" id="spacing" aria-labelledby="spacing-title">
  <div class="section-header entrance">
    <span class="section-number">03</span>
    <h2 class="section-title" id="spacing-title">Spacing Scale</h2>
  </div>

  <div class="spacing-specimen entrance entrance-d1">
    <div class="spacing-row">
      <span class="spacing-label">--space-1</span>
      <div class="spacing-bar-track">
        <div class="spacing-bar-fill" style="width: 4.2%"></div>
      </div>
      <span class="spacing-px">4px</span>
      <span class="spacing-rem">0.25r</span>
    </div>
    <div class="spacing-row">
      <span class="spacing-label">--space-2</span>
      <div class="spacing-bar-track">
        <div class="spacing-bar-fill" style="width: 8.3%"></div>
      </div>
      <span class="spacing-px">8px</span>
      <span class="spacing-rem">0.5r</span>
    </div>
    <div class="spacing-row">
      <span class="spacing-label">--space-3</span>
      <div class="spacing-bar-track">
        <div class="spacing-bar-fill" style="width: 12.5%"></div>
      </div>
      <span class="spacing-px">12px</span>
      <span class="spacing-rem">0.75r</span>
    </div>
    <div class="spacing-row">
      <span class="spacing-label">--space-4</span>
      <div class="spacing-bar-track">
        <div class="spacing-bar-fill" style="width: 16.7%"></div>
      </div>
      <span class="spacing-px">16px</span>
      <span class="spacing-rem">1r</span>
    </div>
    <div class="spacing-row">
      <span class="spacing-label">--space-6</span>
      <div class="spacing-bar-track">
        <div class="spacing-bar-fill" style="width: 25%"></div>
      </div>
      <span class="spacing-px">24px</span>
      <span class="spacing-rem">1.5r</span>
    </div>
    <div class="spacing-row">
      <span class="spacing-label">--space-8</span>
      <div class="spacing-bar-track">
        <div class="spacing-bar-fill" style="width: 33.3%"></div>
      </div>
      <span class="spacing-px">32px</span>
      <span class="spacing-rem">2r</span>
    </div>
    <div class="spacing-row">
      <span class="spacing-label">--space-12</span>
      <div class="spacing-bar-track">
        <div class="spacing-bar-fill" style="width: 50%"></div>
      </div>
      <span class="spacing-px">48px</span>
      <span class="spacing-rem">3r</span>
    </div>
    <div class="spacing-row">
      <span class="spacing-label">--space-16</span>
      <div class="spacing-bar-track">
        <div class="spacing-bar-fill" style="width: 66.7%"></div>
      </div>
      <span class="spacing-px">64px</span>
      <span class="spacing-rem">4r</span>
    </div>
    <div class="spacing-row">
      <span class="spacing-label">--space-24</span>
      <div class="spacing-bar-track">
        <div class="spacing-bar-fill" style="width: 100%"></div>
      </div>
      <span class="spacing-px">96px</span>
      <span class="spacing-rem">6r</span>
    </div>
  </div>
</section>

<hr class="divider-dashed" />

<!-- ─── Components ─── -->
<section class="section" id="components" aria-labelledby="components-title">
  <div class="section-header entrance">
    <span class="section-number">04</span>
    <h2 class="section-title" id="components-title">Components</h2>
  </div>

  <div class="component-area entrance entrance-d1">
    <!-- Buttons -->
    <div class="component-group">
      <span class="component-group-label">Interactive Elements</span>
      <h3 class="component-group-title">Buttons</h3>
      <div class="button-row">
        <button class="btn btn-primary btn-lg">Deploy</button>
        <button class="btn btn-primary">Confirm</button>
        <button class="btn btn-secondary">Configure</button>
        <button class="btn btn-ghost">Cancel</button>
        <button class="btn btn-danger btn-sm">Terminate</button>
      </div>
    </div>

    <!-- Tags -->
    <div class="component-group">
      <span class="component-group-label">Status Indicators</span>
      <h3 class="component-group-title">Tags</h3>
      <div class="tag-row">
        <span class="tag tag-default">Standby</span>
        <span class="tag tag-accent">Active</span>
        <span class="tag tag-success">Healthy</span>
        <span class="tag tag-warning">Degraded</span>
        <span class="tag tag-danger">Critical</span>
      </div>
    </div>

    <!-- Inputs -->
    <div class="component-group">
      <span class="component-group-label">Data Entry</span>
      <h3 class="component-group-title">Inputs</h3>
      <div class="input-row">
        <div class="field">
          <label class="field-label" for="host-input">Hostname</label>
          <input
            class="input"
            type="text"
            id="host-input"
            placeholder="node-01.prod"
          />
        </div>
        <div class="field">
          <label class="field-label" for="port-input">Endpoint</label>
          <input
            class="input"
            type="url"
            id="port-input"
            placeholder="https://monitor.glacier.sys"
            required
          />
          <span class="field-hint">TLS required. No HTTP.</span>
        </div>
      </div>
    </div>

    <!-- Toggles -->
    <div class="component-group">
      <span class="component-group-label">Binary Controls</span>
      <h3 class="component-group-title">Toggles</h3>
      <div class="toggle-row">
        <div class="toggle-group">
          <input class="toggle" type="checkbox" id="toggle-alerts" checked />
          <label class="toggle-label" for="toggle-alerts">Alerting</label>
        </div>
        <div class="toggle-group">
          <input class="toggle" type="checkbox" id="toggle-logs" />
          <label class="toggle-label" for="toggle-logs">Verbose Logs</label>
        </div>
        <div class="toggle-group">
          <input class="toggle" type="checkbox" id="toggle-auto" checked />
          <label class="toggle-label" for="toggle-auto">Auto-Remediation</label>
        </div>
      </div>
    </div>

    <!-- Cards -->
    <div class="component-group">
      <span class="component-group-label">Information Panels</span>
      <h3 class="component-group-title">Cards</h3>
      <div class="card-grid">
        <article class="card">
          <span class="card-id">GL-001</span>
          <h4 class="card-title">Token Discipline</h4>
          <p class="card-body">
            Every value traces to a named token. No orphan hex codes, no magic
            numbers. A single source of truth propagates through every surface.
          </p>
          <div class="card-footer">
            <span class="tag tag-accent">Core</span>
            <button class="btn btn-ghost btn-sm">Details</button>
          </div>
        </article>
        <article class="card">
          <span class="card-id">GL-002</span>
          <h4 class="card-title">Measured Motion</h4>
          <p class="card-body">
            Movement communicates state change. Exponential deceleration for
            entrances. Industrial easing for feedback. Nothing bounces.
            Everything arrives.
          </p>
          <div class="card-footer">
            <span class="tag tag-default">Motion</span>
            <button class="btn btn-ghost btn-sm">Details</button>
          </div>
        </article>
        <article class="card">
          <span class="card-id">GL-003</span>
          <h4 class="card-title">Perceptual Accuracy</h4>
          <p class="card-body">
            OKLCH replaces HSL. Equal steps in lightness look equal. Neutrals
            carry a cold tint — subtle, subconscious, cohesive without demanding
            attention.
          </p>
          <div class="card-footer">
            <span class="tag tag-default">Color</span>
            <button class="btn btn-ghost btn-sm">Details</button>
          </div>
        </article>
      </div>
    </div>

    <!-- ─── Accordion ─── -->
    <div class="component-group">
      <span class="component-group-label">Collapsible Content</span>
      <h3 class="component-group-title">Accordion</h3>

      <div class="accordion">
        <button
          class="accordion-trigger"
          aria-expanded={openAccordions.has(0)}
          aria-controls="acc-panel-1"
          onclick={() => toggleAccordion(0)}
        >
          <span class="accordion-trigger-left">
            <span class="accordion-ref">GL-ACC-01</span>
            System Requirements
          </span>
          <span class="accordion-icon">▾</span>
        </button>
        <div
          class="accordion-panel"
          id="acc-panel-1"
          role="region"
          aria-labelledby="acc-trigger-1"
          aria-hidden={!openAccordions.has(0)}
        >
          <div class="accordion-content">
            Minimum viable configuration for Glacier runtime deployment. All
            nodes must satisfy these constraints before registration.
            <ul>
              <li>RAM: 16 GB minimum / 32 GB recommended</li>
              <li>CPU: 8 cores @ 2.4 GHz baseline</li>
              <li>Disk: NVMe SSD, 200 GB allocated</li>
              <li>Network: 10 Gbps backbone connectivity</li>
            </ul>
          </div>
        </div>
      </div>

      <div class="accordion">
        <button
          class="accordion-trigger"
          aria-expanded={openAccordions.has(1)}
          aria-controls="acc-panel-2"
          onclick={() => toggleAccordion(1)}
        >
          <span class="accordion-trigger-left">
            <span class="accordion-ref">GL-ACC-02</span>
            Deployment Protocol
          </span>
          <span class="accordion-icon">▾</span>
        </button>
        <div
          class="accordion-panel"
          id="acc-panel-2"
          role="region"
          aria-labelledby="acc-trigger-2"
          aria-hidden={!openAccordions.has(1)}
        >
          <div class="accordion-content">
            Standard zero-downtime rollout procedure. Canary first, then linear
            progression across availability zones.
            <ul>
              <li>Stage 1: Canary — 5% traffic, 15-min observation</li>
              <li>Stage 2: Rolling — 25% increments per zone</li>
              <li>Stage 3: Verification — automated health checks</li>
              <li>Stage 4: Complete — full traffic cutover</li>
            </ul>
          </div>
        </div>
      </div>

      <div class="accordion">
        <button
          class="accordion-trigger"
          aria-expanded={openAccordions.has(2)}
          aria-controls="acc-panel-3"
          onclick={() => toggleAccordion(2)}
        >
          <span class="accordion-trigger-left">
            <span class="accordion-ref">GL-ACC-03</span>
            Incident Classification
          </span>
          <span class="accordion-icon">▾</span>
        </button>
        <div
          class="accordion-panel"
          id="acc-panel-3"
          role="region"
          aria-labelledby="acc-trigger-3"
          aria-hidden={!openAccordions.has(2)}
        >
          <div class="accordion-content">
            Severity taxonomy for operational events. Every alert maps to
            exactly one class. No ambiguity.
            <ul>
              <li>SEV-1: Total service outage / data loss</li>
              <li>SEV-2: Partial degradation / SLA breach risk</li>
              <li>SEV-3: Minor impact / workaround available</li>
              <li>SEV-4: Informational / no user impact</li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <!-- ─── Modal Triggers ─── -->
    <div class="component-group">
      <span class="component-group-label">Overlay Dialogs</span>
      <h3 class="component-group-title">Modal</h3>
      <p
        style="font-size: var(--text-sm); color: var(--color-text-secondary); margin-bottom: var(--space-4); max-width: 52ch;"
      >
        A focused surface for critical confirmations, configuration forms, and
        detail views. Traps focus. Returns focus on close.
      </p>
      <div class="button-row">
        <button
          class="btn btn-primary"
          onclick={() => openModal("modal-confirm")}>Open Confirm</button
        >
        <button
          class="btn btn-secondary"
          onclick={() => openModal("modal-config")}>Open Config</button
        >
        <button class="btn btn-danger" onclick={() => openModal("modal-danger")}
          >Open Destructive</button
        >
      </div>
    </div>

    <!-- ─── Search-ahead Select ─── -->
    <div class="component-group">
      <span class="component-group-label">Filtered Selection</span>
      <h3 class="component-group-title">Search-ahead Select</h3>
      <p
        style="font-size: var(--text-sm); color: var(--color-text-secondary); margin-bottom: var(--space-4); max-width: 52ch;"
      >
        Type to filter. Arrow keys to navigate. Enter to select. Backspace on
        empty input to remove last chip.
      </p>

      <div class="searchahead" bind:this={saContainerEl}>
        <div class="searchahead-input-wrap" class:has-dropdown={saDropdownOpen}>
          <input
            class="searchahead-input"
            type="text"
            placeholder="Search nodes, zones, services..."
            autocomplete="off"
            aria-label="Search and select items"
            aria-expanded={saDropdownOpen}
            aria-controls="sa-dropdown"
            role="combobox"
            bind:value={saQuery}
            onfocus={saHandleInputFocus}
            oninput={saHandleInput}
            onkeydown={saHandleKeydown}
          />
          {#if saQuery.length > 0}
            <button
              class="searchahead-clear visible"
              aria-label="Clear search"
              type="button"
              onclick={() => {
                saQuery = "";
                saOpenDropdown();
              }}>&times;</button
            >
          {:else}
            <button
              class="searchahead-clear"
              aria-label="Clear search"
              type="button">&times;</button
            >
          {/if}
          <div
            class="searchahead-dropdown"
            id="sa-dropdown"
            role="listbox"
            class:is-open={saDropdownOpen}
          >
            <div class="searchahead-dropdown-header">
              {saFiltered.length > 0
                ? `Results (${saFiltered.length})`
                : "Results"}
            </div>
            {#if saFiltered.length === 0}
              <div class="searchahead-empty">No matching resources</div>
            {:else}
              {#each saFiltered as item, i}
                <div
                  class="searchahead-option"
                  class:is-highlighted={i === saHighlighted}
                  role="option"
                  onclick={() => saSelect(item.id)}
                  onmouseenter={() => {
                    saHighlighted = i;
                  }}
                >
                  <span class="searchahead-option-left">
                    <span class="searchahead-option-icon">{item.icon}</span>
                    <span class="searchahead-option-text"
                      >{@html highlightText(item.label, saQuery)}</span
                    >
                  </span>
                  <span class="searchahead-option-meta">{item.meta}</span>
                </div>
              {/each}
            {/if}
          </div>
        </div>
        <div class="searchahead-selection" aria-label="Selected items">
          {#each saSelected as id}
            <span class="searchahead-chip" onclick={() => saDeselect(id)}>
              {saData.find((d) => d.id === id)?.label ?? id}
            </span>
          {/each}
        </div>
      </div>
    </div>

    <!-- ─── Toast ─── -->
    <div class="component-group">
      <span class="component-group-label">Notification System</span>
      <h3 class="component-group-title">Toast</h3>
      <p
        style="font-size: var(--text-sm); color: var(--color-text-secondary); margin-bottom: var(--space-4); max-width: 52ch;"
      >
        Ephemeral notifications that slide in, persist briefly, then dismiss.
        Stacks vertically. No interruption to workflow.
      </p>
      <div class="toast-trigger-row">
        <button class="btn btn-primary" onclick={() => showToast("default")}
          >Notify</button
        >
        <button
          class="btn btn-secondary"
          style="border-color: var(--color-success); color: var(--color-success);"
          onclick={() => showToast("success")}>Success</button
        >
        <button
          class="btn btn-secondary"
          style="border-color: var(--color-warning); color: var(--color-warning);"
          onclick={() => showToast("warning")}>Warning</button
        >
        <button
          class="btn btn-secondary"
          style="border-color: var(--color-danger); color: var(--color-danger);"
          onclick={() => showToast("danger")}>Error</button
        >
      </div>
    </div>
  </div>
</section>

<hr class="divider-dashed" />

<!-- ─── Motion ─── -->
<section class="section" id="motion" aria-labelledby="motion-title">
  <div class="section-header entrance">
    <span class="section-number">05</span>
    <h2 class="section-title" id="motion-title">Motion</h2>
  </div>

  <div class="motion-demos entrance entrance-d1">
    <div class="motion-demo">
      <div class="motion-demo-header">
        <span class="motion-demo-label">Easing</span>
        <span class="motion-demo-name">Out Expo</span>
      </div>
      <div
        class="motion-stage ease-expo"
        role="presentation"
        aria-label="Exponential ease-out demo"
        onclick={handleMotionStageClick}
      >
        <div class="motion-block"></div>
      </div>
      <span class="motion-curve">cubic-bezier(0.16, 1, 0.3, 1)</span>
    </div>
    <div class="motion-demo">
      <div class="motion-demo-header">
        <span class="motion-demo-label">Easing</span>
        <span class="motion-demo-name">Out Quart</span>
      </div>
      <div
        class="motion-stage ease-quart"
        role="presentation"
        aria-label="Quartic ease-out demo"
        onclick={handleMotionStageClick}
      >
        <div class="motion-block"></div>
      </div>
      <span class="motion-curve">cubic-bezier(0.25, 1, 0.5, 1)</span>
    </div>
    <div class="motion-demo">
      <div class="motion-demo-header">
        <span class="motion-demo-label">Easing</span>
        <span class="motion-demo-name">Industrial</span>
      </div>
      <div
        class="motion-stage ease-industrial"
        role="presentation"
        aria-label="Industrial easing demo"
        onclick={handleMotionStageClick}
      >
        <div class="motion-block"></div>
      </div>
      <span class="motion-curve">cubic-bezier(0.22, 0.61, 0.36, 1)</span>
    </div>
  </div>

  <!-- Duration reference -->
  <div class="duration-grid entrance entrance-d2">
    <div class="duration-item">
      <span class="duration-token">--duration-fast</span>
      <span class="duration-value">120ms</span>
      <span class="duration-usage"
        >Hover feedback, focus rings, micro state</span
      >
    </div>
    <div class="duration-item">
      <span class="duration-token">--duration-base</span>
      <span class="duration-value">250ms</span>
      <span class="duration-usage"
        >Toggles, inline transitions, panel swaps</span
      >
    </div>
    <div class="duration-item">
      <span class="duration-token">--duration-slow</span>
      <span class="duration-value">450ms</span>
      <span class="duration-usage">Page regions, expand/collapse, modals</span>
    </div>
    <div class="duration-item">
      <span class="duration-token">--duration-enter</span>
      <span class="duration-value">600ms</span>
      <span class="duration-usage"
        >Page loads, stagger reveals, hero entrance</span
      >
    </div>
  </div>

  <!-- Stagger reveal demo -->
  <div class="stagger-demo entrance entrance-d3">
    <span class="component-group-label">Interaction Demo</span>
    <h3 class="component-group-title">Stagger Reveal</h3>
    <p
      style="font-size: var(--text-sm); color: var(--color-text-secondary); margin-bottom: var(--space-4); max-width: 48ch;"
    >
      Click the grid to trigger a staggered fill. Elements fill sequentially,
      creating rhythm without chaos — like indicators lighting up on a control
      panel.
    </p>
    <div
      class="stagger-grid"
      bind:this={staggerGridEl}
      role="button"
      tabindex="0"
      aria-label="Click to trigger stagger animation"
      onclick={handleStaggerClick}
      onkeydown={handleStaggerKeydown}
    >
      {#each Array(18) as _, i}
        <div class="stagger-cell" bind:this={staggerCells[i]}></div>
      {/each}
    </div>
  </div>
</section>

<hr class="divider-dashed" />

<!-- ─── Principles ─── -->
<section class="section" id="principles" aria-labelledby="principles-title">
  <div class="section-header entrance">
    <span class="section-number">06</span>
    <h2 class="section-title" id="principles-title">Design Principles</h2>
  </div>

  <div class="principles-grid entrance entrance-d1">
    <div class="principle">
      <span class="principle-ref">GL-P01</span>
      <h3 class="principle-title">Constraint enables clarity</h3>
      <p class="principle-desc">
        A tight token system doesn't limit expression — it eliminates
        indecision. When every value has a name and a reason, the designer
        thinks about purpose, not pixels.
      </p>
    </div>
    <div class="principle">
      <span class="principle-ref">GL-P02</span>
      <h3 class="principle-title">Precision is respect</h3>
      <p class="principle-desc">
        The people using this system work under pressure. Ambiguous labels,
        unclear states, decorative noise — these aren't minor flaws. They're
        failures of respect for the operator.
      </p>
    </div>
    <div class="principle">
      <span class="principle-ref">GL-P03</span>
      <h3 class="principle-title">Motion conveys state</h3>
      <p class="principle-desc">
        Every transition answers a question: what just happened? If the motion
        doesn't clarify the change, it doesn't belong. Industrial easing. No
        bounce. No decoration.
      </p>
    </div>
    <div class="principle">
      <span class="principle-ref">GL-P04</span>
      <h3 class="principle-title">Tinted neutrality</h3>
      <p class="principle-desc">
        Pure gray is a missed opportunity. Neutrals tinted toward the system's
        hue create cohesion below conscious perception. The cold blue undertone
        is Glacier's fingerprint.
      </p>
    </div>
  </div>
</section>

<hr class="divider" style="margin-top: var(--space-16);" />

<!-- ─── Footer ─── -->
<footer class="footer">
  <span class="footer-brand">Glacier Design System</span>
  <div class="footer-meta">
    <span>SEED: DS2-GLACIER-7742</span>
    <span>v2.0</span>
    <span>OKLCH</span>
  </div>
  <ul class="footer-links">
    <li><a href="#colors">Colors</a></li>
    <li><a href="#type">Type</a></li>
    <li><a href="#components">Components</a></li>
  </ul>
</footer>

<!-- ─── Modal Instances ─── -->
{#if openModalState === "modal-confirm"}
  <div
    class="modal-backdrop is-open"
    id="modal-confirm"
    role="dialog"
    aria-modal="true"
    aria-labelledby="modal-confirm-title"
    bind:this={confirmBackdrop}
    onclick={handleBackdropClick}
    onkeydown={handleBackdropKeydown}
  >
    <div class="modal">
      <div class="modal-header">
        <div class="modal-header-left">
          <span class="modal-header-ref">GL-MOD-01</span>
          <h2 class="modal-title" id="modal-confirm-title">
            Confirm Deployment
          </h2>
        </div>
        <button
          class="modal-close"
          aria-label="Close modal"
          onclick={closeModal}>&times;</button
        >
      </div>
      <div class="modal-body">
        <p>
          You are about to deploy revision <strong
            style="font-family: var(--font-mono); font-size: var(--text-sm);"
            >a3f7c2e</strong
          >
          to the <strong>production</strong> cluster. This action will trigger a rolling
          update across 12 availability zones.
        </p>
        <p>
          Estimated completion: <span
            style="font-family: var(--font-mono); font-size: var(--text-xs);"
            >~18 min</span
          >. Rollback window:
          <span
            style="font-family: var(--font-mono); font-size: var(--text-xs);"
            >30 min</span
          >.
        </p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick={closeModal}>Abort</button>
        <button class="btn btn-primary" onclick={closeModal}>Deploy</button>
      </div>
    </div>
  </div>
{/if}

{#if openModalState === "modal-config"}
  <div
    class="modal-backdrop is-open"
    id="modal-config"
    role="dialog"
    aria-modal="true"
    aria-labelledby="modal-config-title"
    bind:this={configBackdrop}
    onclick={handleBackdropClick}
    onkeydown={handleBackdropKeydown}
  >
    <div class="modal">
      <div class="modal-header">
        <div class="modal-header-left">
          <span class="modal-header-ref">GL-MOD-02</span>
          <h2 class="modal-title" id="modal-config-title">
            Node Configuration
          </h2>
        </div>
        <button
          class="modal-close"
          aria-label="Close modal"
          onclick={closeModal}>&times;</button
        >
      </div>
      <div class="modal-body">
        <div class="field" style="margin-bottom: var(--space-4);">
          <label class="field-label" for="modal-node-name">Node Name</label>
          <input
            class="input"
            type="text"
            id="modal-node-name"
            placeholder="node-01.prod"
            style="width: 100%;"
          />
        </div>
        <div class="field" style="margin-bottom: var(--space-4);">
          <label class="field-label" for="modal-zone">Availability Zone</label>
          <input
            class="input"
            type="text"
            id="modal-zone"
            placeholder="us-east-1a"
            style="width: 100%;"
          />
        </div>
        <div class="field">
          <label class="field-label" for="modal-weight">Traffic Weight</label>
          <input
            class="input"
            type="number"
            id="modal-weight"
            placeholder="100"
            min="0"
            max="100"
            style="width: 100%;"
          />
          <span class="field-hint">0–100 percent. Default: 100.</span>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick={closeModal}>Discard</button>
        <button class="btn btn-primary" onclick={closeModal}>Save Config</button
        >
      </div>
    </div>
  </div>
{/if}

{#if openModalState === "modal-danger"}
  <div
    class="modal-backdrop is-open"
    id="modal-danger"
    role="dialog"
    aria-modal="true"
    aria-labelledby="modal-danger-title"
    bind:this={dangerBackdrop}
    onclick={handleBackdropClick}
    onkeydown={handleBackdropKeydown}
  >
    <div class="modal">
      <div
        class="modal-header"
        style="border-bottom-color: oklch(0.90 0.04 22);"
      >
        <div class="modal-header-left">
          <span class="modal-header-ref" style="color: var(--color-danger);"
            >GL-MOD-03</span
          >
          <h2
            class="modal-title"
            id="modal-danger-title"
            style="color: var(--color-danger);"
          >
            Terminate Cluster
          </h2>
        </div>
        <button
          class="modal-close"
          aria-label="Close modal"
          onclick={closeModal}>&times;</button
        >
      </div>
      <div class="modal-body">
        <p>
          This will permanently terminate all nodes in <strong
            >cluster-prod-east</strong
          >. All in-flight requests will be dropped. Data in ephemeral storage
          will be lost.
        </p>
        <p
          style="font-family: var(--font-mono); font-size: var(--text-xs); color: var(--color-danger); letter-spacing: 0.04em;"
        >
          ▸ THIS ACTION CANNOT BE UNDONE
        </p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick={closeModal}>Cancel</button>
        <button class="btn btn-danger" onclick={closeModal}>Terminate</button>
      </div>
    </div>
  </div>
{/if}

<!-- ─── Toast Container ─── -->
<div class="toast-container" aria-live="polite" aria-atomic="false">
  {#each toasts as toast (toast.id)}
    <div class="toast toast-{toast.variant} is-visible" role="status">
      <div class="toast-indicator"></div>
      <div class="toast-body">
        <span class="toast-title">{toast.preset.title}</span>
        <span class="toast-message">{toast.preset.message}</span>
      </div>
      <button
        class="toast-close"
        aria-label="Dismiss notification"
        onclick={() => dismissToast(toast.id)}>&times;</button
      >
      <div
        class="toast-progress"
        style="width: 100%; transition-duration: {toast.preset.duration}ms;"
      ></div>
    </div>
  {/each}
</div>

<style>
  /* ─────────────────────────────────────────────
     Grid Overlay Effect (decorative, technical)
  ───────────────────────────────────────────── */

  .grid-bg {
    position: relative;
  }

  .grid-bg::before {
    content: "";
    position: absolute;
    inset: 0;
    background-image:
      repeating-linear-gradient(
        90deg,
        oklch(0.9 0.004 250 / 0.35) 0 1px,
        transparent 1px 24px
      ),
      repeating-linear-gradient(
        0deg,
        oklch(0.9 0.004 250 / 0.35) 0 1px,
        transparent 1px 24px
      );
    background-size: 24px 24px;
    pointer-events: none;
    z-index: 0;
    opacity: 0;
    transition: opacity var(--duration-slow) ease;
  }

  .grid-bg:hover::before {
    opacity: 1;
  }

  /* ─────────────────────────────────────────────
     Measurement Annotation
  ───────────────────────────────────────────── */

  .annotation {
    position: relative;
  }

  .annotation::after {
    content: attr(data-measure);
    position: absolute;
    font-family: var(--font-mono);
    font-size: 9px;
    line-height: 1;
    color: var(--color-accent-light);
    letter-spacing: 0.04em;
    white-space: nowrap;
  }

  .annotation-right::after {
    right: 0;
    top: 50%;
    transform: translateX(calc(100% + 6px)) translateY(-50%);
  }

  .annotation-bottom::after {
    bottom: 0;
    left: 50%;
    transform: translateX(-50%) translateY(calc(100% + 4px));
  }

  /* ─────────────────────────────────────────────
     DS Navigation (prefixed with ds-)
  ───────────────────────────────────────────── */

  .ds-nav {
    position: sticky;
    top: 0;
    z-index: 100;
    background: oklch(0.98 0.003 250 / 0.92);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--color-border);
  }

  .ds-nav-inner {
    max-width: var(--max-width);
    margin: 0 auto;
    padding: var(--space-3) var(--gutter);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .ds-nav-brand {
    font-family: var(--font-display);
    font-size: var(--text-md);
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-text);
    text-decoration: none;
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .ds-nav-brand .brand-mark {
    width: 20px;
    height: 20px;
    border: 2px solid var(--color-accent);
    border-radius: var(--radius-xs);
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .ds-nav-brand .brand-mark::after {
    content: "";
    width: 6px;
    height: 6px;
    background: var(--color-accent);
    border-radius: 1px;
  }

  .ds-nav-seed {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.08em;
    color: var(--color-text-tertiary);
    padding: 2px 6px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xs);
    margin-left: var(--space-3);
    vertical-align: middle;
  }

  .ds-nav-links {
    display: flex;
    gap: var(--space-1);
    list-style: none;
  }

  .ds-nav-links a {
    font-family: var(--font-display);
    font-size: var(--text-xs);
    font-weight: 500;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-text-secondary);
    text-decoration: none;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-xs);
    transition:
      color var(--duration-fast) ease,
      background var(--duration-fast) ease;
  }

  .ds-nav-links a:hover {
    color: var(--color-accent);
    background: var(--color-accent-muted);
  }

  .ds-nav-links a:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
  }

  /* ─────────────────────────────────────────────
     Hero Section
  ───────────────────────────────────────────── */

  .hero {
    max-width: var(--max-width);
    margin: 0 auto;
    padding: var(--space-24) var(--gutter) var(--space-16);
    position: relative;
  }

  .hero-classification {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--color-text-tertiary);
    margin-bottom: var(--space-6);
  }

  .hero-classification .class-line {
    width: 32px;
    height: 1px;
    background: var(--color-border-strong);
  }

  .hero-title {
    font-family: var(--font-display);
    font-size: var(--text-3xl);
    font-weight: 700;
    line-height: var(--leading-tight);
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--color-text);
    max-width: 16ch;
  }

  .hero-title .accent-word {
    color: var(--color-accent);
  }

  .hero-desc {
    margin-top: var(--space-8);
    font-size: var(--text-md);
    line-height: var(--leading-relaxed);
    color: var(--color-text-secondary);
    max-width: 52ch;
  }

  .hero-specs {
    margin-top: var(--space-12);
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 1px;
    background: var(--color-border);
    max-width: 600px;
  }

  .hero-spec {
    background: var(--color-surface);
    padding: var(--space-4) var(--space-6);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .hero-spec-label {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-text-tertiary);
  }

  .hero-spec-value {
    font-family: var(--font-display);
    font-size: var(--text-lg);
    font-weight: 600;
    letter-spacing: 0.02em;
    color: var(--color-text);
  }

  /* ─────────────────────────────────────────────
     Section Container
  ───────────────────────────────────────────── */

  .section {
    max-width: var(--max-width);
    margin: 0 auto;
    padding: var(--space-16) var(--gutter);
    position: relative;
  }

  .section + .section {
    padding-top: 0;
  }

  .section-header {
    display: flex;
    align-items: baseline;
    gap: var(--space-4);
    margin-bottom: var(--space-12);
  }

  .section-number {
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    letter-spacing: 0.1em;
    color: var(--color-accent);
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--color-accent-muted);
    border-radius: var(--radius-xs);
    background: var(--color-accent-muted);
    white-space: nowrap;
  }

  .section-title {
    font-family: var(--font-display);
    font-size: var(--text-xl);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    line-height: var(--leading-snug);
    color: var(--color-text);
  }

  .divider {
    border: none;
    height: 1px;
    background: var(--color-border);
    max-width: var(--max-width);
    margin: 0 auto;
  }

  .divider-dashed {
    border: none;
    height: 0;
    border-top: 1px dashed var(--color-border);
    max-width: var(--max-width);
    margin: 0 auto;
  }

  /* ─────────────────────────────────────────────
     Color Palette Section
  ───────────────────────────────────────────── */

  .color-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 1px;
    background: var(--color-border);
  }

  .color-swatch {
    background: var(--color-surface);
    overflow: hidden;
    cursor: pointer;
    transition: background var(--duration-fast) ease;
    position: relative;
  }

  .color-swatch:hover {
    background: var(--color-surface-raised);
  }

  .color-swatch:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: -2px;
    z-index: 1;
  }

  .color-swatch-fill {
    height: 80px;
    position: relative;
  }

  .color-swatch-fill::after {
    content: attr(data-token);
    position: absolute;
    bottom: 6px;
    right: 8px;
    font-family: var(--font-mono);
    font-size: 8px;
    letter-spacing: 0.06em;
    color: oklch(1 0 0 / 0.6);
    mix-blend-mode: difference;
  }

  .color-swatch-info {
    padding: var(--space-3) var(--space-4);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .color-swatch-name {
    font-family: var(--font-display);
    font-size: var(--text-sm);
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--color-text);
  }

  .color-swatch-value {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--color-text-tertiary);
    letter-spacing: 0.02em;
  }

  .color-swatch .copy-confirm {
    position: absolute;
    inset: 0;
    background: oklch(0.44 0.11 250 / 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-display);
    font-size: var(--text-sm);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-text-on-accent);
    opacity: 0;
    transition: opacity var(--duration-fast) ease;
    pointer-events: none;
  }

  .color-swatch.copied .copy-confirm {
    opacity: 1;
  }

  /* Accent swatches */
  .swatch-accent {
    background: var(--color-accent);
  }
  .swatch-accent-light {
    background: var(--color-accent-light);
  }
  .swatch-accent-dark {
    background: var(--color-accent-dark);
  }
  .swatch-accent-muted {
    background: var(--color-accent-muted);
  }

  /* Surface swatches */
  .swatch-surface {
    background: var(--color-surface);
    border-bottom: 1px solid var(--color-border);
  }
  .swatch-surface-raised {
    background: var(--color-surface-raised);
    border-bottom: 1px solid var(--color-border);
  }
  .swatch-surface-sunken {
    background: var(--color-surface-sunken);
    border-bottom: 1px solid var(--color-border);
  }

  /* Text swatches */
  .swatch-text {
    background: var(--color-text);
  }
  .swatch-text-secondary {
    background: var(--color-text-secondary);
  }
  .swatch-text-tertiary {
    background: var(--color-text-tertiary);
  }

  /* Semantic swatches */
  .swatch-success {
    background: var(--color-success);
  }
  .swatch-warning {
    background: var(--color-warning);
  }
  .swatch-danger {
    background: var(--color-danger);
  }

  /* ─────────────────────────────────────────────
     Typography Section
  ───────────────────────────────────────────── */

  .type-specimen {
    display: flex;
    flex-direction: column;
  }

  .type-row {
    display: grid;
    grid-template-columns: 140px 1fr;
    gap: var(--space-6);
    align-items: baseline;
    padding: var(--space-6) 0;
    border-bottom: 1px dashed var(--color-border);
  }

  .type-row:last-child {
    border-bottom: none;
  }

  .type-meta {
    display: flex;
    flex-direction: column;
    gap: 3px;
    position: relative;
  }

  .type-token-name {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--color-accent);
  }

  .type-token-value {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--color-text-tertiary);
    letter-spacing: 0.02em;
  }

  .type-sample-display {
    font-family: var(--font-display);
    line-height: var(--leading-tight);
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--color-text);
  }

  .type-sample-body {
    font-family: var(--font-body);
    line-height: var(--leading-normal);
    color: var(--color-text);
    max-width: 62ch;
  }

  .specimen-3xl {
    font-size: var(--text-3xl);
    font-weight: 700;
    letter-spacing: 0.04em;
  }
  .specimen-2xl {
    font-size: var(--text-2xl);
    font-weight: 600;
    letter-spacing: 0.03em;
  }
  .specimen-xl {
    font-size: var(--text-xl);
    font-weight: 600;
    letter-spacing: 0.03em;
  }
  .specimen-lg {
    font-size: var(--text-lg);
    font-weight: 500;
    letter-spacing: 0.02em;
  }
  .specimen-md {
    font-size: var(--text-md);
    font-weight: 500;
    letter-spacing: 0.02em;
  }
  .specimen-base {
    font-size: var(--text-base);
    font-weight: 400;
    text-transform: none;
    letter-spacing: normal;
  }
  .specimen-sm {
    font-size: var(--text-sm);
    font-weight: 400;
    text-transform: none;
    letter-spacing: normal;
  }
  .specimen-xs {
    font-size: var(--text-xs);
    font-weight: 500;
    letter-spacing: 0.14em;
  }

  /* Font pair display */
  .font-pair-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1px;
    background: var(--color-border);
    margin-top: var(--space-12);
  }

  .font-pair-card {
    background: var(--color-surface);
    padding: var(--space-8);
  }

  .font-pair-label {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-text-tertiary);
    margin-bottom: var(--space-4);
  }

  .font-pair-name {
    font-family: var(--font-display);
    font-size: var(--text-lg);
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--color-text);
    margin-bottom: var(--space-2);
  }

  .font-pair-classification {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--color-text-tertiary);
    margin-bottom: var(--space-6);
  }

  .font-pair-sample {
    font-size: var(--text-md);
    line-height: var(--leading-relaxed);
    color: var(--color-text-secondary);
    max-width: 38ch;
  }

  .font-pair-sample.display-sample {
    font-family: var(--font-display);
    font-weight: 600;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .font-pair-sample.body-sample {
    font-family: var(--font-body);
    font-weight: 400;
    text-transform: none;
    letter-spacing: normal;
  }

  /* ─────────────────────────────────────────────
     Spacing Section
  ───────────────────────────────────────────── */

  .spacing-specimen {
    display: flex;
    flex-direction: column;
  }

  .spacing-row {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-2) 0;
    border-bottom: 1px dashed var(--color-border);
  }

  .spacing-row:last-child {
    border-bottom: none;
  }

  .spacing-label {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--color-text-secondary);
    min-width: 72px;
    text-align: right;
  }

  .spacing-bar-track {
    flex: 1;
    height: 16px;
    background: var(--color-surface-sunken);
    position: relative;
    overflow: hidden;
  }

  .spacing-bar-fill {
    height: 100%;
    background: var(--color-accent);
    opacity: 0.55;
    transition: width var(--duration-slow) var(--ease-out-expo);
    position: relative;
  }

  .spacing-bar-fill::after {
    content: "";
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    width: 1px;
    background: var(--color-accent);
    opacity: 1;
  }

  .spacing-px {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--color-text-tertiary);
    letter-spacing: 0.02em;
    min-width: 32px;
  }

  .spacing-rem {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--color-accent-light);
    letter-spacing: 0.02em;
    min-width: 48px;
  }

  /* ─────────────────────────────────────────────
     Component Samples Section
  ───────────────────────────────────────────── */

  .component-area {
    display: flex;
    flex-direction: column;
    gap: var(--space-16);
  }

  .component-group {
    position: relative;
  }

  .component-group-label {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--color-text-tertiary);
    margin-bottom: var(--space-6);
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .component-group-label::before {
    content: "■";
    color: var(--color-accent);
    font-size: 7px;
  }

  .component-group-title {
    font-family: var(--font-display);
    font-size: var(--text-md);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-text);
    margin-bottom: var(--space-6);
  }

  /* Buttons */
  .button-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
  }

  .btn {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-4);
    font-family: var(--font-display);
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    line-height: 1.4;
    cursor: pointer;
    border: 1px solid transparent;
    border-radius: var(--radius-xs);
    transition:
      transform var(--duration-fast) var(--ease-out-expo),
      background var(--duration-fast) ease,
      color var(--duration-fast) ease,
      border-color var(--duration-fast) ease;
  }

  .btn:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .btn:active {
    transform: scale(0.97);
  }

  .btn-primary {
    background: var(--color-accent);
    color: var(--color-text-on-accent);
    border-color: var(--color-accent);
  }

  .btn-primary:hover {
    background: var(--color-accent-dark);
    border-color: var(--color-accent-dark);
  }

  .btn-secondary {
    background: transparent;
    color: var(--color-text);
    border-color: var(--color-border-strong);
  }

  .btn-secondary:hover {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  .btn-ghost {
    background: transparent;
    color: var(--color-text-secondary);
    border-color: transparent;
  }

  .btn-ghost:hover {
    background: var(--color-surface-sunken);
    color: var(--color-text);
  }

  .btn-danger {
    background: var(--color-danger);
    color: oklch(0.97 0.005 22);
    border-color: var(--color-danger);
  }

  .btn-danger:hover {
    background: oklch(0.48 0.15 22);
    border-color: oklch(0.48 0.15 22);
  }

  .btn-sm {
    padding: var(--space-1) var(--space-3);
    font-size: 9px;
  }

  .btn-lg {
    padding: var(--space-3) var(--space-8);
    font-size: var(--text-sm);
    letter-spacing: 0.12em;
  }

  /* Tags / Status indicators */
  .tag-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .tag {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 2px var(--space-2);
    border: 1px solid;
    font-family: var(--font-display);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    line-height: 1.5;
    border-radius: var(--radius-xs);
  }

  .tag-default {
    background: var(--color-surface-sunken);
    color: var(--color-text-secondary);
    border-color: var(--color-border);
  }

  .tag-accent {
    background: var(--color-accent-muted);
    color: var(--color-accent-dark);
    border-color: oklch(0.82 0.03 250);
  }

  .tag-success {
    background: oklch(0.95 0.03 160);
    color: oklch(0.4 0.1 160);
    border-color: oklch(0.88 0.04 160);
  }

  .tag-warning {
    background: oklch(0.96 0.03 80);
    color: oklch(0.42 0.1 80);
    border-color: oklch(0.9 0.03 80);
  }

  .tag-danger {
    background: oklch(0.95 0.03 22);
    color: oklch(0.38 0.12 22);
    border-color: oklch(0.9 0.04 22);
  }

  /* Input Fields */
  .input-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--space-6);
    align-items: flex-start;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .field-label {
    font-family: var(--font-display);
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-text);
  }

  .field-hint {
    font-family: var(--font-mono);
    font-size: 9px;
    color: var(--color-text-tertiary);
    letter-spacing: 0.02em;
  }

  .input {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-border-strong);
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    color: var(--color-text);
    background: var(--color-surface);
    border-radius: var(--radius-xs);
    transition:
      border-color var(--duration-fast) ease,
      box-shadow var(--duration-fast) ease;
  }

  .input::placeholder {
    color: var(--color-text-tertiary);
    font-family: var(--font-mono);
  }

  .input:focus {
    outline: none;
    border-color: var(--color-accent);
    box-shadow: 0 0 0 2px var(--color-accent-muted);
  }

  .input:invalid:not(:placeholder-shown) {
    border-color: var(--color-danger);
    box-shadow: 0 0 0 2px oklch(0.95 0.03 22);
  }

  /* Toggle Switch */
  .toggle-row {
    display: flex;
    gap: var(--space-8);
    flex-wrap: wrap;
    align-items: center;
  }

  .toggle-group {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .toggle-label {
    font-family: var(--font-display);
    font-size: var(--text-xs);
    font-weight: 500;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-text-secondary);
    cursor: pointer;
  }

  .toggle {
    position: relative;
    width: 40px;
    height: 20px;
    appearance: none;
    -webkit-appearance: none;
    background: var(--color-border-strong);
    border-radius: var(--radius-xs);
    border: 1px solid var(--color-border);
    cursor: pointer;
    transition:
      background var(--duration-fast) ease,
      border-color var(--duration-fast) ease;
  }

  .toggle::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 14px;
    height: 14px;
    background: var(--color-surface);
    border-radius: 1px;
    transition: transform var(--duration-base) var(--ease-out-expo);
    box-shadow: 0 1px 2px oklch(0.22 0.005 250 / 0.2);
  }

  .toggle:checked {
    background: var(--color-accent);
    border-color: var(--color-accent);
  }

  .toggle:checked::after {
    transform: translateX(20px);
  }

  .toggle:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  /* Card Component */
  .card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1px;
    background: var(--color-border);
  }

  .card {
    background: var(--color-surface);
    padding: var(--space-8);
    position: relative;
    transition: background var(--duration-fast) ease;
  }

  .card:hover {
    background: var(--color-surface-raised);
  }

  .card-id {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.1em;
    color: var(--color-text-tertiary);
    margin-bottom: var(--space-4);
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .card-id::before {
    content: "";
    width: 4px;
    height: 4px;
    background: var(--color-accent);
  }

  .card-title {
    font-family: var(--font-display);
    font-size: var(--text-md);
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--color-text);
    margin-bottom: var(--space-3);
  }

  .card-body {
    font-size: var(--text-sm);
    line-height: var(--leading-relaxed);
    color: var(--color-text-secondary);
    max-width: 45ch;
  }

  .card-footer {
    margin-top: var(--space-6);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding-top: var(--space-4);
    border-top: 1px dashed var(--color-border);
  }

  /* ─────────────────────────────────────────────
     ACCORDION Component
  ───────────────────────────────────────────── */

  .accordion {
    border: 1px solid var(--color-border);
    background: var(--color-surface);
  }

  .accordion + .accordion {
    border-top: none;
  }

  .accordion-trigger {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-4) var(--space-6);
    background: var(--color-surface);
    border: none;
    cursor: pointer;
    font-family: var(--font-display);
    font-size: var(--text-sm);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-text);
    text-align: left;
    transition:
      background var(--duration-fast) ease,
      color var(--duration-fast) ease;
  }

  .accordion-trigger:hover {
    background: var(--color-surface-raised);
  }

  .accordion-trigger:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: -2px;
    z-index: 1;
  }

  .accordion-trigger-left {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .accordion-ref {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.08em;
    color: var(--color-accent);
    min-width: 48px;
  }

  .accordion-icon {
    width: 16px;
    height: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform var(--duration-base) var(--ease-out-expo);
    color: var(--color-text-tertiary);
    flex-shrink: 0;
  }

  .accordion-trigger[aria-expanded="true"] .accordion-icon {
    transform: rotate(180deg);
  }

  .accordion-trigger[aria-expanded="true"] {
    background: var(--color-surface-raised);
    border-bottom: 1px solid var(--color-border);
  }

  .accordion-panel {
    overflow: hidden;
    max-height: 0;
    transition: max-height var(--duration-slow) var(--ease-out-expo);
  }

  .accordion-panel[aria-hidden="false"] {
    max-height: 500px;
  }

  .accordion-content {
    padding: var(--space-6);
    font-size: var(--text-sm);
    line-height: var(--leading-relaxed);
    color: var(--color-text-secondary);
    max-width: 60ch;
  }

  .accordion-content ul {
    margin-top: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .accordion-content li {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    color: var(--color-text-tertiary);
  }

  .accordion-content li::before {
    content: "—";
    color: var(--color-border-strong);
    flex-shrink: 0;
  }

  /* ─────────────────────────────────────────────
     MODAL Component
  ───────────────────────────────────────────── */

  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: oklch(0.14 0.01 250 / 0.6);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    visibility: hidden;
    transition:
      opacity var(--duration-slow) var(--ease-out-expo),
      visibility var(--duration-slow);
  }

  .modal-backdrop.is-open {
    opacity: 1;
    visibility: visible;
  }

  .modal {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    box-shadow: var(--shadow-lg);
    width: 90%;
    max-width: 520px;
    transform: translateY(12px) scale(0.98);
    transition: transform var(--duration-slow) var(--ease-out-expo);
  }

  .modal-backdrop.is-open .modal {
    transform: translateY(0) scale(1);
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-6);
    border-bottom: 1px solid var(--color-border);
  }

  .modal-header-left {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .modal-header-ref {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.1em;
    color: var(--color-accent);
  }

  .modal-title {
    font-family: var(--font-display);
    font-size: var(--text-md);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-text);
  }

  .modal-close {
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xs);
    cursor: pointer;
    color: var(--color-text-tertiary);
    font-size: 14px;
    line-height: 1;
    transition:
      color var(--duration-fast) ease,
      border-color var(--duration-fast) ease,
      background var(--duration-fast) ease;
  }

  .modal-close:hover {
    color: var(--color-text);
    border-color: var(--color-border-strong);
    background: var(--color-surface-sunken);
  }

  .modal-close:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
  }

  .modal-body {
    padding: var(--space-6);
  }

  .modal-body :global(p) {
    font-size: var(--text-sm);
    line-height: var(--leading-relaxed);
    color: var(--color-text-secondary);
    margin-bottom: var(--space-4);
  }

  .modal-body :global(p:last-child) {
    margin-bottom: 0;
  }

  .modal-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-6);
    border-top: 1px dashed var(--color-border);
  }

  /* ─────────────────────────────────────────────
     SEARCH-AHEAD SELECT Component
  ───────────────────────────────────────────── */

  .searchahead {
    position: relative;
    width: 100%;
    max-width: 420px;
  }

  .searchahead-input-wrap {
    position: relative;
    display: flex;
    align-items: center;
  }

  .searchahead-input-wrap::after {
    content: "";
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 0;
    border-bottom: 1px solid var(--color-border);
    opacity: 0;
    transition: opacity var(--duration-fast) ease;
  }

  .searchahead-input-wrap.has-dropdown::after {
    opacity: 1;
  }

  .searchahead-input-wrap::before {
    content: "⌕";
    position: absolute;
    left: var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-text-tertiary);
    pointer-events: none;
  }

  .searchahead-input {
    width: 100%;
    padding: var(--space-2) var(--space-3) var(--space-2) var(--space-8);
    border: 1px solid var(--color-border-strong);
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    color: var(--color-text);
    background: var(--color-surface);
    border-radius: var(--radius-xs);
    transition:
      border-color var(--duration-fast) ease,
      box-shadow var(--duration-fast) ease;
  }

  .searchahead-input::placeholder {
    color: var(--color-text-tertiary);
  }

  .searchahead-input:focus {
    outline: none;
    border-color: var(--color-accent);
    box-shadow: 0 0 0 2px var(--color-accent-muted);
  }

  .searchahead-clear {
    position: absolute;
    right: var(--space-2);
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--color-surface-sunken);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xs);
    cursor: pointer;
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--color-text-tertiary);
    line-height: 1;
    opacity: 0;
    pointer-events: none;
    transition:
      opacity var(--duration-fast) ease,
      color var(--duration-fast) ease;
  }

  .searchahead-clear.visible {
    opacity: 1;
    pointer-events: auto;
  }

  .searchahead-clear:hover {
    color: var(--color-text);
  }

  .searchahead-dropdown {
    position: absolute;
    top: calc(100% + 2px);
    left: 0;
    right: 0;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    box-shadow: var(--shadow-md);
    max-height: 240px;
    overflow-y: auto;
    opacity: 0;
    visibility: hidden;
    transform: translateY(-4px);
    transition:
      opacity var(--duration-fast) ease,
      visibility var(--duration-fast),
      transform var(--duration-fast) var(--ease-out-expo);
    z-index: 50;
  }

  .searchahead-dropdown.is-open {
    opacity: 1;
    visibility: visible;
    transform: translateY(0);
  }

  .searchahead-dropdown-header {
    position: sticky;
    top: 0;
    background: var(--color-surface-raised);
    padding: var(--space-2) var(--space-3);
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-text-tertiary);
    border-bottom: 1px solid var(--color-border);
  }

  .searchahead-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-2) var(--space-3);
    cursor: pointer;
    transition: background var(--duration-fast) ease;
  }

  .searchahead-option:hover,
  .searchahead-option.is-highlighted {
    background: var(--color-accent-muted);
  }

  .searchahead-option-left {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .searchahead-option-icon {
    font-family: var(--font-mono);
    font-size: 9px;
    color: var(--color-accent);
    width: 16px;
    text-align: center;
  }

  .searchahead-option-text {
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    color: var(--color-text);
  }

  .searchahead-option-text :global(mark) {
    background: none;
    color: var(--color-accent);
    font-weight: 700;
  }

  .searchahead-option-meta {
    font-family: var(--font-mono);
    font-size: 9px;
    color: var(--color-text-tertiary);
    letter-spacing: 0.02em;
  }

  .searchahead-empty {
    padding: var(--space-6) var(--space-3);
    text-align: center;
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    color: var(--color-text-tertiary);
    letter-spacing: 0.04em;
  }

  .searchahead-empty::before {
    content: "// ";
    color: var(--color-border-strong);
  }

  .searchahead-selection {
    margin-top: var(--space-4);
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    min-height: 24px;
  }

  .searchahead-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 2px var(--space-2);
    background: var(--color-accent-muted);
    border: 1px solid oklch(0.82 0.03 250);
    border-radius: var(--radius-xs);
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--color-accent-dark);
    cursor: pointer;
    transition: background var(--duration-fast) ease;
  }

  .searchahead-chip:hover {
    background: oklch(0.88 0.03 250);
  }

  .searchahead-chip::after {
    content: "×";
    font-size: 11px;
    margin-left: var(--space-1);
    color: var(--color-accent-light);
  }

  /* ─────────────────────────────────────────────
     TOAST Component
  ───────────────────────────────────────────── */

  .toast-container {
    position: fixed;
    bottom: var(--space-6);
    right: var(--space-6);
    display: flex;
    flex-direction: column-reverse;
    gap: var(--space-2);
    z-index: 1100;
    pointer-events: none;
  }

  .toast {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    box-shadow: var(--shadow-md);
    min-width: 300px;
    max-width: 420px;
    pointer-events: auto;
    transform: translateX(110%);
    opacity: 0;
    transition:
      transform var(--duration-slow) var(--ease-out-expo),
      opacity var(--duration-slow) var(--ease-out-expo);
    position: relative;
    overflow: hidden;
  }

  .toast.is-visible {
    transform: translateX(0);
    opacity: 1;
  }

  .toast.is-dismissing {
    transform: translateX(110%);
    opacity: 0;
  }

  .toast-indicator {
    width: 3px;
    align-self: stretch;
    flex-shrink: 0;
  }

  .toast-default .toast-indicator {
    background: var(--color-accent);
  }
  .toast-success .toast-indicator {
    background: var(--color-success);
  }
  .toast-warning .toast-indicator {
    background: var(--color-warning);
  }
  .toast-danger .toast-indicator {
    background: var(--color-danger);
  }

  .toast-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .toast-title {
    font-family: var(--font-display);
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--color-text);
  }

  .toast-message {
    font-size: var(--text-sm);
    line-height: var(--leading-normal);
    color: var(--color-text-secondary);
  }

  .toast-close {
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: none;
    cursor: pointer;
    color: var(--color-text-tertiary);
    font-size: 12px;
    line-height: 1;
    flex-shrink: 0;
    transition: color var(--duration-fast) ease;
  }

  .toast-close:hover {
    color: var(--color-text);
  }

  .toast-progress {
    position: absolute;
    bottom: 0;
    left: 0;
    height: 2px;
    background: var(--color-accent);
    transform-origin: left;
    transition: transform linear;
  }

  .toast-success .toast-progress {
    background: var(--color-success);
  }
  .toast-warning .toast-progress {
    background: var(--color-warning);
  }
  .toast-danger .toast-progress {
    background: var(--color-danger);
  }

  .toast-trigger-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }

  /* ─────────────────────────────────────────────
     Motion Section
  ───────────────────────────────────────────── */

  .motion-demos {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 1px;
    background: var(--color-border);
  }

  .motion-demo {
    background: var(--color-surface);
    padding: var(--space-8);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .motion-demo-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }

  .motion-demo-label {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-text-tertiary);
  }

  .motion-demo-name {
    font-family: var(--font-display);
    font-size: var(--text-md);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-text);
  }

  .motion-stage {
    height: 40px;
    display: flex;
    align-items: center;
    position: relative;
    overflow: hidden;
    background: var(--color-surface-sunken);
    cursor: pointer;
  }

  .motion-block {
    width: 24px;
    height: 24px;
    background: var(--color-accent);
    position: absolute;
    left: 8px;
    transition-property: transform;
  }

  .motion-stage:hover .motion-block {
    transform: translateX(calc(100% * 5));
  }

  :global(.motion-stage.active) .motion-block {
    transform: translateX(calc(100% * 5));
  }

  .ease-expo .motion-block {
    transition-duration: 700ms;
    transition-timing-function: var(--ease-out-expo);
  }
  .ease-quart .motion-block {
    transition-duration: 500ms;
    transition-timing-function: var(--ease-out-quart);
  }
  .ease-industrial .motion-block {
    transition-duration: 600ms;
    transition-timing-function: var(--ease-industrial);
  }

  .motion-curve {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--color-text-tertiary);
    letter-spacing: 0.02em;
  }

  /* Duration reference */
  .duration-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1px;
    background: var(--color-border);
    margin-top: var(--space-8);
  }

  .duration-item {
    background: var(--color-surface);
    padding: var(--space-6);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .duration-token {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--color-accent);
  }

  .duration-value {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--color-text-tertiary);
  }

  .duration-usage {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
    line-height: var(--leading-normal);
  }

  /* Stagger reveal demo */
  .stagger-demo {
    margin-top: var(--space-12);
  }

  .stagger-grid {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 2px;
    margin-top: var(--space-4);
  }

  .stagger-cell {
    aspect-ratio: 2;
    background: var(--color-surface-sunken);
    position: relative;
    overflow: hidden;
    cursor: pointer;
  }

  .stagger-cell::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--color-accent);
    transform: scaleX(0);
    transform-origin: left;
    transition: transform var(--duration-base) var(--ease-out-expo);
  }

  .stagger-cell.visible::after {
    transform: scaleX(1);
  }

  /* ─────────────────────────────────────────────
     Principles Section
  ───────────────────────────────────────────── */

  .principles-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1px;
    background: var(--color-border);
  }

  .principle {
    background: var(--color-surface);
    padding: var(--space-8);
  }

  .principle-ref {
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.1em;
    color: var(--color-accent);
    margin-bottom: var(--space-4);
  }

  .principle-title {
    font-family: var(--font-display);
    font-size: var(--text-md);
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--color-text);
    margin-bottom: var(--space-3);
  }

  .principle-desc {
    font-size: var(--text-sm);
    line-height: var(--leading-relaxed);
    color: var(--color-text-secondary);
    max-width: 38ch;
  }

  /* ─────────────────────────────────────────────
     Footer
  ───────────────────────────────────────────── */

  .footer {
    max-width: var(--max-width);
    margin: 0 auto;
    padding: var(--space-12) var(--gutter) var(--space-8);
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-4);
    border-top: 1px solid var(--color-border);
  }

  .footer-brand {
    font-family: var(--font-display);
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-text-tertiary);
  }

  .footer-meta {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 0.08em;
    color: var(--color-text-tertiary);
    display: flex;
    gap: var(--space-6);
  }

  .footer-links {
    display: flex;
    gap: var(--space-4);
    list-style: none;
  }

  .footer-links a {
    font-family: var(--font-display);
    font-size: var(--text-xs);
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--color-text-tertiary);
    text-decoration: none;
    transition: color var(--duration-fast) ease;
  }

  .footer-links a:hover {
    color: var(--color-accent);
  }

  /* ─────────────────────────────────────────────
     Responsive
  ───────────────────────────────────────────── */

  @media (max-width: 640px) {
    .ds-nav-links {
      display: none;
    }
    .ds-nav-seed {
      display: none;
    }

    .hero {
      padding-top: var(--space-16);
    }
    .hero-specs {
      grid-template-columns: repeat(2, 1fr);
    }

    .type-row {
      grid-template-columns: 1fr;
      gap: var(--space-2);
    }

    .type-meta {
      flex-direction: row;
      gap: var(--space-3);
    }

    .spacing-label {
      min-width: 56px;
      font-size: 9px;
    }
    .spacing-rem {
      display: none;
    }

    .font-pair-grid {
      grid-template-columns: 1fr;
    }

    .stagger-grid {
      grid-template-columns: repeat(3, 1fr);
    }

    .principles-grid {
      grid-template-columns: 1fr;
    }

    .footer {
      flex-direction: column;
      align-items: flex-start;
    }
    .footer-meta {
      flex-direction: column;
      gap: var(--space-2);
    }

    .toast-container {
      left: var(--space-4);
      right: var(--space-4);
      bottom: var(--space-4);
    }

    .toast {
      min-width: 0;
      max-width: 100%;
    }

    .searchahead {
      max-width: 100%;
    }
  }
</style>
