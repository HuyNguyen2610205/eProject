# Rooted Together Charity Website - Design System

## Color Palette
- **Primary (Forest Green)**: #2D7B56 - Trust, growth, nature
- **Secondary (Leaf Green)**: #4A9B6F - Warmth, vitality
- **Accent (Earth Tan)**: #D4A574 - Human warmth, authenticity
- **Background (Cream)**: #F5F3F0 - Soft, inviting, natural
- **Text (Ink)**: #18352A - Deep, readable, grounded
- **Sage (Soft Green)**: #E3EEE7 - Gentle, calm background
- **Dark Background**: #1a1a1a or ink color for footer sections

## Typography
- **Headings**: Playfair Display (serif) - 500-700 weight - Elegant, emotional, premium feel
- **Body**: DM Sans (sans-serif) - 400-600 weight - Clean, readable, modern
- **Font Loading**: Google Fonts via @import

## Spacing & Layout
- **Container Max-width**: 1280px (7xl in Tailwind)
- **Section Padding**: py-24 for vertical rhythm
- **Horizontal Padding**: px-6 lg:px-10 for mobile/desktop responsiveness
- **Gap Scale**: gap-6, gap-8, gap-12, gap-16 for consistent spacing
- **Card Radius**: rounded-2xl for main components, rounded-3xl for large sections

## Reusable Components

### Navigation Header
```html
<header class="absolute top-0 left-0 right-0 z-20">
  <div class="max-w-7xl mx-auto px-6 lg:px-10 py-6 flex items-center justify-between">
    <a href="#home" class="flex items-center gap-3">
      <span class="w-10 h-10 rounded-full bg-earth text-white grid place-items-center">
        <iconify-icon icon="lucide:leaf" class="text-xl"></iconify-icon>
      </span>
      <span class="font-bold tracking-tight text-lg">Rooted<span class="text-forest">Together</span></span>
    </a>
    <nav class="hidden md:flex items-center gap-8 text-sm font-medium text-ink/75">
      <a href="#home" class="text-forest">Home</a>
      <a href="#campaigns" class="hover:text-forest transition">Campaigns</a>
      <a href="#about" class="hover:text-forest transition">About</a>
      <a href="#involved" class="hover:text-forest transition">Get Involved</a>
      <a href="#contact" class="hover:text-forest transition">Contact</a>
    </nav>
    <a href="#donate" class="rounded-full bg-forest text-white px-5 py-3 text-sm font-semibold hover:bg-ink transition shadow-sm">
      Donate now <iconify-icon icon="lucide:arrow-up-right" class="ml-1 align-middle"></iconify-icon>
    </a>
  </div>
</header>
```

### Primary CTA Button
```html
<a class="inline-flex items-center gap-2 rounded-full bg-forest px-7 py-4 text-white font-semibold hover:bg-ink transition shadow-lg shadow-forest/20">
  Make a difference <iconify-icon icon="lucide:arrow-right"></iconify-icon>
</a>
```

### Secondary CTA Button (Outline)
```html
<a class="inline-flex items-center gap-2 rounded-full bg-white/80 px-7 py-4 text-ink font-semibold hover:bg-white transition">
  Our story <iconify-icon icon="lucide:play-circle"></iconify-icon>
</a>
```

### Campaign/Project Card
```html
<article class="group rounded-2xl overflow-hidden bg-cream">
  <div class="h-52 overflow-hidden">
    <img src="..." class="w-full h-full object-cover group-hover:scale-105 transition duration-500" alt="...">
  </div>
  <div class="p-6">
    <span class="text-xs font-bold text-forest uppercase tracking-wider">Category</span>
    <h3 class="serif text-2xl mt-2">Campaign Title</h3>
    <p class="text-sm text-ink/60 mt-2">Description</p>
    <div class="mt-5 flex justify-between text-sm">
      <span><b class="text-ink">68%</b> funded</span>
      <span class="text-ink/50">$34,200 / $50k</span>
    </div>
    <div class="h-2 bg-sage rounded-full mt-3">
      <div class="h-2 bg-forest rounded-full w-[68%]"></div>
    </div>
    <a href="#donate" class="mt-5 inline-flex items-center gap-2 text-forest font-semibold text-sm">
      Learn more <iconify-icon icon="lucide:arrow-right"></iconify-icon>
    </a>
  </div>
</article>
```

### Success Story / Testimonial Card
```html
<figure class="rounded-2xl bg-sage p-7">
  <div class="flex gap-1 text-earth">
    <iconify-icon icon="lucide:star" class="fill-current"></iconify-icon>
    <iconify-icon icon="lucide:star" class="fill-current"></iconify-icon>
    <iconify-icon icon="lucide:star" class="fill-current"></iconify-icon>
    <iconify-icon icon="lucide:star" class="fill-current"></iconify-icon>
    <iconify-icon icon="lucide:star" class="fill-current"></iconify-icon>
  </div>
  <blockquote class="serif text-xl leading-8 mt-5">"Quote from community member or volunteer"</blockquote>
  <figcaption class="mt-7 text-sm font-semibold">— Name, Location</figcaption>
</figure>
```

### Impact Metrics Section
```html
<section class="bg-forest text-white py-20">
  <div class="max-w-7xl mx-auto px-6 lg:px-10 grid grid-cols-2 lg:grid-cols-4 gap-10 text-center">
    <div>
      <p class="serif text-5xl">24k+</p>
      <p class="text-white/65 mt-2 text-sm">Lives changed</p>
    </div>
  </div>
</section>
```

### Footer
```html
<footer class="bg-ink text-white">
  <div class="max-w-7xl mx-auto px-6 lg:px-10 py-16 grid md:grid-cols-4 gap-12">
    <div class="md:col-span-1">
      <div class="flex items-center gap-3 font-bold text-lg">
        <span class="w-9 h-9 rounded-full bg-earth grid place-items-center">
          <iconify-icon icon="lucide:leaf"></iconify-icon>
        </span>
        RootedTogether
      </div>
      <p class="text-white/55 text-sm leading-6 mt-5">Growing a kinder, more equitable world—one community at a time.</p>
    </div>
    <div>
      <h3 class="font-semibold">Explore</h3>
      <div class="mt-5 space-y-3 text-sm text-white/55">
        <a href="#about" class="block hover:text-white">About us</a>
      </div>
    </div>
  </div>
</footer>
```

## Design Principles
- **Warmth**: Use natural, earthy colors and emotional imagery to create connection
- **Clarity**: Clear hierarchy and intuitive navigation guide users to action
- **Trust**: Professional design conveys reliability and legitimacy
- **Accessibility**: Sufficient color contrast, readable fonts, semantic HTML
- **Motion**: Subtle hover effects and smooth transitions enhance interactivity
- **Mobile-First**: Responsive design adapts beautifully across all devices

## Animation Classes
- `.rise`: Fade-in with upward motion (0.8s ease)
- `.delay-1`, `.delay-2`, `.delay-3`: Staggered animation delays for sequential reveals

## Custom CSS
- **Scroll behavior**: `scroll-behavior: smooth` for anchor links
- **Tailwind Config**: Custom colors added via theme extension
- **Icon Library**: Lucide icons via Iconify for consistent, accessible iconography
