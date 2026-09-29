# NetGuard Mobile — Design Brief

## Direction source

The user specified a professional dark cybersecurity SOC console: dark navy background, deep blue-gray panels, muted security green/teal primary accent, controlled blue secondary accent; muted red for High, amber for Medium and green/teal for Low. This direction is authoritative.

## Design dimensions

- **Design movement:** restrained operational software, closer to a readable incident-response field tool than a marketing dashboard or cyberpunk terminal.
- **Core principles:** evidence first; deterministic findings are visually distinct from AI explanations; rapid scanning; clear states; one-hand reach; progressive disclosure; honest empty/error states.
- **Color philosophy:** navy/blue-gray surfaces provide quiet contrast. Teal/green marks trusted actions and positive states, blue provides secondary navigation, amber warns, and red is reserved for High severity and detection timelines. Avoid neon, purple gradients, glowing effects and unnecessary contrast noise.
- **Layout paradigm:** narrow single-column cards on phones, widening into a disciplined tablet grid. A fixed five-item bottom bar anchors top-level navigation. Detail content expands in cards or bottom sheets; action bars remain sticky only for focused workflows. No desktop sidebar and no wide data tables.
- **Signature elements:** compact circular posture indicators; small monospace rule/scan/evidence labels; severity chips; evidence panels; a simple NetGuard shield-and-network mark; terminal-like command and diff surfaces with horizontal scrolling confined to code.
- **Interaction philosophy:** every tap target is comfortably touchable; filters and selection are immediate; asynchronous API work shows a stable loading state and clear retry/recovery path; destructive/operational changes are never hidden or automatic. Copy commands; require the operator to review and execute them manually.
- **Animation:** minimal and purposeful; honor reduced-motion preference. Use no pulsing/glowing or continuous decorative motion.
- **Typography:** clean modern sans-serif for reading; restrained monospace for rule IDs, evidence, scan numbers, frameworks, commands and technical metadata. Keep labels compact but readable and avoid oversized hero text.
- **Brand essence:** NetGuard is a calm, evidence-based network-compliance companion for security operators. The rule engine determines; AI explains.
- **Brand voice:** concise, factual and operational. Use “NetGuard detected this finding” and “AI explanation”; never say AI detected a vulnerability or learned from scan history.
- **Wordmark/logo:** use a small “NETGUARD” wordmark with an original shield/network symbol. The square PWA icon is full-bleed dark navy with a bold, simple teal security mark, no text, no glow, no bevel and no baked-in corner mask.
- **Signature brand color:** muted security teal, used as a functional highlight rather than ambient decoration.

## Asset decision

This is an internal operational dashboard, so it does not need stock or hero imagery. Use a small custom vector mark for application identity and PWA/favicons; use Lucide icons for interface navigation and controls. Do not use third-party Cisco logos: identify Cisco through text/badges to avoid implying an affiliation.
