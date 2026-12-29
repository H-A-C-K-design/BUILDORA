import type { AnimationEffectSpec, ExactAnimationCategory } from "./types.ts";

const CATEGORY_META: Array<{
  category: ExactAnimationCategory;
  defaultDuration: number;
  defaultEasing: string;
  defaultKey: string;
  names: string[];
}> = [
  {
    category: "Fade Animations",
    defaultDuration: 650,
    defaultEasing: "cubic-bezier(0.16, 1, 0.3, 1)",
    defaultKey: "fade-in",
    names: [
      "Fade In", "Fade Out", "Fade In Up", "Fade In Down", "Fade In Left",
      "Fade In Right", "Fade Out Up", "Fade Out Down", "Fade Out Left", "Fade Out Right",
      "Fade In Top", "Fade In Bottom", "Fade In Center", "Fade Out Center", "Fade Through",
      "Cross Fade", "Soft Fade", "Blur Fade", "Opacity Reveal", "Staggered Fade",
    ],
  },
  {
    category: "Slide Animations",
    defaultDuration: 600,
    defaultEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
    defaultKey: "slide-left",
    names: [
      "Slide In Left", "Slide In Right", "Slide In Up", "Slide In Down", "Slide Out Left",
      "Slide Out Right", "Slide Out Up", "Slide Out Down", "Slide From Top", "Slide From Bottom",
      "Slide From Center", "Slide To Center", "Diagonal Slide", "Horizontal Slide", "Vertical Slide",
      "Split Slide", "Elastic Slide", "Smooth Slide", "Staggered Slide", "Overshoot Slide",
    ],
  },
  {
    category: "Zoom Animations",
    defaultDuration: 550,
    defaultEasing: "cubic-bezier(0.16, 1, 0.3, 1)",
    defaultKey: "zoom-in",
    names: [
      "Zoom In", "Zoom Out", "Zoom In Up", "Zoom In Down", "Zoom In Left",
      "Zoom In Right", "Zoom Out Up", "Zoom Out Down", "Zoom Out Left", "Zoom Out Right",
      "Zoom Bounce", "Zoom Pulse", "Zoom Rotate", "Zoom Fade", "Zoom Reveal",
      "Zoom Blur", "Zoom Pop", "Zoom Stretch", "Zoom Focus", "Zoom Perspective",
    ],
  },
  {
    category: "Bounce Animations",
    defaultDuration: 750,
    defaultEasing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
    defaultKey: "bounce",
    names: [
      "Bounce", "Bounce In", "Bounce Out", "Bounce Up", "Bounce Down",
      "Bounce Left", "Bounce Right", "Soft Bounce", "Elastic Bounce", "Double Bounce",
      "Triple Bounce", "Mini Bounce", "Button Bounce", "Icon Bounce", "Card Bounce",
      "Spring Bounce", "Scroll Bounce", "Drop Bounce", "Overshoot Bounce", "Rubber Bounce",
    ],
  },
  {
    category: "Rotation Animations",
    defaultDuration: 900,
    defaultEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
    defaultKey: "rotate-360",
    names: [
      "Rotate In", "Rotate Out", "Rotate 90°", "Rotate 180°", "Rotate 270°",
      "Rotate 360°", "Rotate Clockwise", "Rotate Counterclockwise", "Rotate X", "Rotate Y",
      "Rotate Z", "Rotate Flip", "Rotate Swing", "Rotate Pulse", "Rotate Bounce",
      "Rotate Scale", "Rotate Reveal", "Rotate Blur", "Rotate 3D", "Continuous Rotation",
    ],
  },
  {
    category: "Flip Animations",
    defaultDuration: 700,
    defaultEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
    defaultKey: "flip-y",
    names: [
      "Flip In X", "Flip In Y", "Flip Out X", "Flip Out Y", "Flip Horizontal",
      "Flip Vertical", "Card Flip", "3D Card Flip", "Double Flip", "Page Flip",
      "Book Flip", "Cube Flip", "Panel Flip", "Image Flip", "Text Flip",
      "Menu Flip", "Reverse Flip", "Soft Flip", "Perspective Flip", "Magnetic Flip",
    ],
  },
  {
    category: "Text Animations",
    defaultDuration: 1400,
    defaultEasing: "ease-out",
    defaultKey: "text-shimmer",
    names: [
      "Typewriter", "Reverse Typewriter", "Text Reveal", "Text Mask Reveal", "Letter Fade",
      "Word Fade", "Letter Stagger", "Word Stagger", "Character Slide", "Text Bounce",
      "Text Wave", "Text Rotate", "Text Blur Reveal", "Text Split Reveal", "Text Scramble",
      "Glitch Text", "Gradient Text Flow", "Neon Text Glow", "Text Morph", "Text Shimmer",
    ],
  },
  {
    category: "Button Animations",
    defaultDuration: 450,
    defaultEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
    defaultKey: "button-shine",
    names: [
      "Button Hover Lift", "Button Press", "Button Ripple", "Button Pulse", "Button Glow",
      "Button Shine", "Button Magnetic", "Button Stretch", "Button Bounce", "Button Shake",
      "Button Flip", "Button Rotate", "Button Fill Reveal", "Button Border Draw", "Button Gradient Flow",
      "Button Liquid Fill", "Button Icon Slide", "Button Arrow Move", "Button Shadow Shift", "Button Morph",
    ],
  },
  {
    category: "Navigation Animations",
    defaultDuration: 480,
    defaultEasing: "cubic-bezier(0.16, 1, 0.3, 1)",
    defaultKey: "nav-slide",
    names: [
      "Navbar Slide Down", "Navbar Fade In", "Navbar Shrink", "Navbar Expand", "Navbar Blur",
      "Navbar Background Morph", "Sidebar Slide In", "Sidebar Slide Out", "Sidebar Expand", "Sidebar Collapse",
      "Hamburger Morph", "Hamburger Rotate", "Menu Stagger Reveal", "Dropdown Expand", "Dropdown Fade",
      "Mega Menu Reveal", "Active Tab Slide", "Navigation Underline", "Floating Dock", "Magnetic Navigation",
    ],
  },
  {
    category: "Page Transition Animations",
    defaultDuration: 600,
    defaultEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
    defaultKey: "page-wipe",
    names: [
      "Page Fade", "Page Slide Left", "Page Slide Right", "Page Slide Up", "Page Slide Down",
      "Page Zoom", "Page Flip", "Page Rotate", "Page Blur", "Page Wipe",
      "Page Curtain", "Page Circle Reveal", "Page Split", "Page Morph", "Page Crossfade",
      "Page Liquid Transition", "Page Glitch", "Page Pixel Reveal", "Page Diagonal Reveal", "Page Perspective",
    ],
  },
  {
    category: "Card Animations",
    defaultDuration: 550,
    defaultEasing: "cubic-bezier(0.16, 1, 0.3, 1)",
    defaultKey: "card-float",
    names: [
      "Card Hover Lift", "Card Hover Tilt", "Card Flip", "Card Zoom", "Card Fade",
      "Card Slide", "Card Glow", "Card Shadow Morph", "Card Border Glow", "Card 3D Tilt",
      "Card Reveal", "Card Expand", "Card Collapse", "Card Stack", "Card Shuffle",
      "Card Swipe", "Card Rotate", "Card Floating", "Card Parallax", "Card Magnetic",
    ],
  },
  {
    category: "Loading Animations",
    defaultDuration: 1100,
    defaultEasing: "linear",
    defaultKey: "loader-spin",
    names: [
      "Circular Loader", "Linear Loader", "Spinner Loader", "Dots Loader", "Three-Dot Bounce",
      "Pulse Loader", "Skeleton Loading", "Shimmer Loading", "Wave Loader", "Ring Loader",
      "Dual Ring Loader", "Infinity Loader", "Orbit Loader", "Square Loader", "Cube Loader",
      "DNA Loader", "Progress Ring", "Gradient Loader", "Glitch Loader", "Terminal Loader",
    ],
  },
  {
    category: "Background Animations",
    defaultDuration: 5000,
    defaultEasing: "ease-in-out",
    defaultKey: "bg-gradient",
    names: [
      "Gradient Background Flow", "Animated Mesh Gradient", "Aurora Background", "Moving Grid", "Particle Background",
      "Floating Particles", "Starfield Animation", "Noise Animation", "Wave Background", "Liquid Background",
      "Blob Morph", "Animated Glow", "Moving Spotlight", "Background Parallax", "Radial Gradient Pulse",
      "Color Cycling", "Geometric Pattern Motion", "Matrix Rain", "Holographic Background", "Plasma Background",
    ],
  },
  {
    category: "3D Animations",
    defaultDuration: 2200,
    defaultEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
    defaultKey: "fx-3d-tilt",
    names: [
      "3D Cube Rotation", "3D Sphere Rotation", "3D Card Tilt", "3D Flip", "3D Floating Object",
      "3D Object Reveal", "3D Text Extrusion", "3D Parallax", "3D Perspective Zoom", "3D Carousel",
      "3D Orbit", "3D Layer Separation", "3D Morphing", "3D Camera Pan", "3D Camera Zoom",
      "3D Camera Rotate", "3D Particle Explosion", "3D Wave", "3D Tunnel", "3D Hologram",
    ],
  },
  {
    category: "Hover Animations",
    defaultDuration: 360,
    defaultEasing: "cubic-bezier(0.16, 1, 0.3, 1)",
    defaultKey: "hover-lift",
    names: [
      "Hover Scale", "Hover Lift", "Hover Tilt", "Hover Rotate", "Hover Glow",
      "Hover Blur", "Hover Shadow", "Hover Border Draw", "Hover Underline", "Hover Color Shift",
      "Hover Gradient", "Hover Image Zoom", "Hover Image Reveal", "Hover Text Slide", "Hover Icon Rotate",
      "Hover Icon Bounce", "Hover Perspective", "Hover Magnetic", "Hover Distortion", "Hover Ripple",
    ],
  },
  {
    category: "Scroll Animations",
    defaultDuration: 700,
    defaultEasing: "cubic-bezier(0.16, 1, 0.3, 1)",
    defaultKey: "fade-up",
    names: [
      "Scroll Reveal", "Scroll Fade", "Scroll Slide", "Scroll Zoom", "Scroll Parallax",
      "Scroll Pin", "Scroll Horizontal", "Scroll Vertical", "Scroll Progress", "Scroll Timeline",
      "Scroll Text Reveal", "Scroll Image Reveal", "Scroll Mask Reveal", "Scroll Stagger", "Scroll Rotate",
      "Scroll Scale", "Scroll Blur", "Scroll Morph", "Scroll Snap", "Scroll Section Transition",
    ],
  },
  {
    category: "Image Animations",
    defaultDuration: 1800,
    defaultEasing: "ease-in-out",
    defaultKey: "image-ken-burns",
    names: [
      "Image Zoom In", "Image Zoom Out", "Image Pan", "Image Slide Reveal", "Image Mask Reveal",
      "Image Clip Reveal", "Image Blur Reveal", "Image Fade", "Image Rotate", "Image Flip",
      "Image Parallax", "Image Distortion", "Image Liquid Reveal", "Image Pixelate", "Image Grayscale to Color",
      "Image Color Shift", "Image Ken Burns", "Image Split Reveal", "Image Morph", "Image Crossfade",
    ],
  },
  {
    category: "Icon Animations",
    defaultDuration: 900,
    defaultEasing: "ease-in-out",
    defaultKey: "icon-pulse",
    names: [
      "Icon Bounce", "Icon Rotate", "Icon Shake", "Icon Pulse", "Icon Spin",
      "Icon Flip", "Icon Draw", "Icon Morph", "Icon Glow", "Icon Scale",
      "Icon Slide", "Icon Wave", "Icon Swing", "Icon Pop", "Icon Hover Tilt",
      "Icon Color Change", "Icon Ripple", "Icon Path Reveal", "Icon Floating", "Icon Elastic",
    ],
  },
  {
    category: "Form Animations",
    defaultDuration: 420,
    defaultEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
    defaultKey: "form-glow",
    names: [
      "Input Focus Glow", "Input Border Slide", "Input Label Float", "Input Expand", "Input Shake",
      "Input Success Reveal", "Input Error Pulse", "Form Slide In", "Form Fade In", "Form Step Transition",
      "Checkbox Check", "Radio Selection", "Toggle Switch", "Switch Morph", "Dropdown Expand",
      "Validation Reveal", "Progress Stepper", "Password Strength Meter", "Form Field Stagger", "Submit Success Animation",
    ],
  },
  {
    category: "Modal & Popup Animations",
    defaultDuration: 420,
    defaultEasing: "cubic-bezier(0.16, 1, 0.3, 1)",
    defaultKey: "modal-pop",
    names: [
      "Modal Fade In", "Modal Zoom In", "Modal Slide Up", "Modal Slide Down", "Modal Flip",
      "Modal Blur", "Modal Bounce", "Modal Scale", "Modal Rotate", "Modal Expand",
      "Popup Fade", "Popup Zoom", "Popup Slide", "Popup Elastic", "Drawer Reveal",
      "Drawer Slide", "Tooltip Fade", "Tooltip Scale", "Toast Slide", "Notification Bounce",
    ],
  },
  {
    category: "Creative & Experimental Animations",
    defaultDuration: 1500,
    defaultEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
    defaultKey: "fx-glitch",
    names: [
      "Liquid Morph", "Gooey Effect", "Magnetic Cursor", "Fluid Distortion", "Pixel Explosion",
      "Particle Dissolve", "Chromatic Aberration", "RGB Split", "Digital Glitch", "VHS Distortion",
      "Scanline Effect", "Holographic Shine", "Liquid Button", "Smoke Reveal", "Ink Spread",
      "Ripple Distortion", "Wave Distortion", "Glass Refraction", "Light Sweep", "Electric Border",
    ],
  },
  {
    category: "Micro-Interactions",
    defaultDuration: 460,
    defaultEasing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
    defaultKey: "micro-pop",
    names: [
      "Like Button Pop", "Bookmark Toggle", "Heart Beat", "Copy Success", "Download Progress",
      "Notification Pulse", "Tooltip Reveal", "Checkbox Bounce", "Toggle Slide", "Switch Elastic",
      "Cursor Follow", "Magnetic Cursor Follow", "Click Ripple", "Drag Feedback", "Drop Feedback",
      "Hover Feedback", "Focus Feedback", "Success Checkmark", "Error Shake", "Undo Feedback",
    ],
  },
  {
    category: "Dashboard Animations",
    defaultDuration: 1000,
    defaultEasing: "cubic-bezier(0.16, 1, 0.3, 1)",
    defaultKey: "dash-bars",
    names: [
      "Dashboard Entrance", "Dashboard Stagger", "Widget Reveal", "Chart Draw", "Chart Bar Grow",
      "Chart Line Draw", "Number Counter", "Stat Card Count Up", "Progress Bar Fill", "Circular Progress",
      "Activity Timeline Reveal", "Table Row Stagger", "Table Row Highlight", "Panel Expand", "Panel Collapse",
      "Dashboard Grid Rearrange", "Widget Drag", "Notification Stack", "Data Refresh Pulse", "Live Status Indicator",
    ],
  },
  {
    category: "Advanced Motion Effects",
    defaultDuration: 1400,
    defaultEasing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
    defaultKey: "motion-orbit",
    names: [
      "Spring Motion", "Elastic Motion", "Inertia Motion", "Friction Motion", "Gravity Drop",
      "Pendulum Motion", "Oscillation", "Damping Motion", "Follow Motion", "Path Motion",
      "Motion Blur", "Velocity Transition", "Stagger Motion", "Chain Reaction", "Collision Motion",
      "Floating Motion", "Orbit Motion", "Spiral Motion", "Wave Motion", "Magnetic Motion",
    ],
  },
  {
    category: "Special Website Effects",
    defaultDuration: 2400,
    defaultEasing: "cubic-bezier(0.16, 1, 0.3, 1)",
    defaultKey: "special-marquee",
    names: [
      "Cinematic Intro", "Hero Text Reveal", "Hero Image Entrance", "Split Screen Reveal", "Curtain Opening",
      "Door Opening", "Spotlight Reveal", "Circular Mask Reveal", "Fullscreen Preloader", "Logo Animation",
      "Logo Draw", "Logo Morph", "Logo Particle Reveal", "Section Pinning", "Horizontal Storytelling",
      "Infinite Marquee", "Infinite Logo Slider", "Animated Timeline", "Scroll-Driven Story", "Cinematic Website Transition",
    ],
  },
];

function deriveAnimKey(name: string, fallback: string): string {
  const n = name.toLowerCase();
  if (n.includes("marquee") || n.includes("logo slider")) return "special-marquee";
  if (n.includes("typewriter")) return "text-typewriter";
  if (n.includes("glitch") || n.includes("rgb") || n.includes("chromatic") || n.includes("vhs")) return "fx-glitch";
  if (n.includes("shimmer") || n.includes("shine") || n.includes("sweep") || n.includes("holographic")) return "text-shimmer";
  if (n.includes("skeleton") || n.includes("linear") || n.includes("progress bar") || n.includes("download progress")) return "loader-linear";
  if (n.includes("dot")) return "loader-dots";
  if (n.includes("orbit") || n.includes("spiral")) return "motion-orbit";
  if (n.includes("pendulum") || n.includes("swing")) return "icon-swing";
  if (n.includes("shake")) return "icon-shake";
  if (n.includes("heart") || n.includes("pulse") || n.includes("live status")) return "icon-pulse";
  if (n.includes("aurora") || n.includes("mesh") || n.includes("plasma") || n.includes("gradient background")) return "bg-gradient";
  if (n.includes("particle") || n.includes("starfield") || n.includes("matrix")) return "bg-particles";
  if (n.includes("wave")) return "icon-wave";
  if (n.includes("ken burns") || n.includes("pan")) return "image-ken-burns";
  if (n.includes("blur")) return "fade-blur";
  if (n.includes("flip x") || n.includes("horizontal")) return "flip-x";
  if (n.includes("flip") || n.includes("cube") || n.includes("book")) return "flip-y";
  if (n.includes("3d") || n.includes("tilt") || n.includes("perspective")) return "fx-3d-tilt";
  if (n.includes("curtain") || n.includes("wipe") || n.includes("door") || n.includes("split") || n.includes("mask") || n.includes("clip")) return "page-wipe";
  if (n.includes("bar grow") || n.includes("chart") || n.includes("timeline")) return "dash-bars";
  if (n.includes("rotate") || n.includes("spin") || n.includes("circular")) return "rotate-360";
  if (n.includes("bounce") || n.includes("drop") || n.includes("spring") || n.includes("elastic")) return "bounce";
  if (n.includes("zoom") || n.includes("scale") || n.includes("pop")) return "zoom-in";
  if (n.includes("left")) return "slide-left";
  if (n.includes("right")) return "slide-right";
  if (n.includes("down") || n.includes("top")) return "fade-down";
  if (n.includes("up") || n.includes("bottom") || n.includes("lift") || n.includes("float")) return "fade-up";
  return fallback;
}

export const ANIMATION_SPECS: AnimationEffectSpec[] = (() => {
  const out: AnimationEffectSpec[] = [];
  let num = 1;
  for (const group of CATEGORY_META) {
    for (const name of group.names) {
      out.push({
        number: num,
        name,
        category: group.category,
        animKey: deriveAnimKey(name, group.defaultKey),
        durationMs: group.defaultDuration,
        easing: group.defaultEasing,
        description: `${name} (${group.category.replace(" Animations", "").toLowerCase()}) with GPU-accelerated motion and prefers-reduced-motion support.`,
      });
      num += 1;
    }
  }
  return out;
})();
