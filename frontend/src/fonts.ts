/**
 * Self-hosted: works offline, nothing leaves the device.
 * UI uses Gabarito + Plus Jakarta Sans. Text in the learned language takes its font from
 * its `lang` (tokens.css, "Script fonts"), so word elements must set `lang`.
 * Other scripts fall back to the system font. CJK is split into small unicode-range files,
 * so only the slices on screen download.
 */
import '@fontsource-variable/gabarito'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/ibm-plex-mono/600.css'
// Cyrillic, Greek, Devanagari.
import '@fontsource-variable/noto-sans'
import '@fontsource-variable/noto-sans-arabic'
import '@fontsource-variable/noto-sans-hebrew'
import '@fontsource-variable/noto-sans-thai'
import '@fontsource-variable/noto-sans-kr'
import '@fontsource-variable/noto-sans-jp'
import '@fontsource-variable/noto-sans-sc'
import '@fontsource-variable/noto-sans-tc'
