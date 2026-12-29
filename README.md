# Ajahruddin — Developer Portfolio

A high-contrast, dark minimalist, 60fps interactive developer portfolio built with clean modular **HTML5**, **CSS3**, **Vanilla JavaScript**, **GSAP / ScrollTrigger**, and **HTML5 Canvas**.

100% static-deployment ready for **Cloudflare Pages** or **GitHub Pages** with zero build step.

## Structure

```
.
├── index.html                      # Main portfolio page (all 8 sections + modal + toast)
├── portrait.jpg                    # High-contrast monochrome studio portrait (particle source)
├── _headers                        # Cloudflare Pages security & cache headers
└── assets/
    ├── css/
    │   └── styles.css              # Design system, layout, marquee, glassmorphism, responsive rules
    ├── img/
    │   ├── portrait-original.jpg   # Original uploaded photo backup
    │   └── swadeshi.jpg            # Dark studio Arduino Uno IoT hardware visual
    └── js/
        ├── preloader.js            # Glowing dot -> AJAHRUDDIN -> cyber scramble -> PORTFOLIO
        ├── particles.js            # Adaptive-threshold HTML5 Canvas particle portrait engine
        ├── game.js                 # Playable Brick Breaker spelling "CODE THAT SHIPS"
        └── main.js                 # ScrollTrigger/reveals, accordion, modal, spotlight, copy toast
```

## Replacing the Portrait Photo

Drop any clear portrait photo named `portrait.jpg` into the root folder. `assets/js/particles.js` automatically applies:
- Grayscale luminance conversion
- Adaptive histogram percentile contrast stretch
- Gamma sculpting & Sobel-like edge emphasis
- Soft vignette fade into `#050505`

For best results, use a portrait against a dark/clean background.

## Deploy

### Cloudflare Pages
1. Push this folder to a GitHub repository.
2. Connect the repository in **Cloudflare Dashboard → Pages → Create a project**.
3. Leave Build command empty and set Build output directory to `/`.

### GitHub Pages
1. Push this folder to your repository.
2. Go to **Settings → Pages → Build and deployment**.
3. Select **Deploy from a branch** → `main` / `/ (root)`.
