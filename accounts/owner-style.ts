// The style sheet of the owner's statistics page (owner-page.ts): the Carved Stone tokens of the other browser pages (pages.ts, `THEME`), laid out as a wide dashboard: a header, a row of tabs, a
// filter bar that stays at the top while the page scrolls, figure tiles, panels of charts and bar lists, and tables. The series colours are the moon green of the theme and five quieter stone tones,
// each read against the panel in Dark and in Light.
import { THEME } from "./pages.ts";

const DARK_SERIES = "--s0:#8FA894;--s1:#C9A45C;--s2:#7FA6C9;--s3:#C98A7F;--s4:#A79BC9;--s5:#B8B08A;--won:#8FA894;--lost:#B9685E;--line:rgba(143,168,148,.22);--raise:rgba(238,242,236,.06)";
const LIGHT_SERIES = "--s0:#3F5A4B;--s1:#946B1F;--s2:#2F5E86;--s3:#9A4A3D;--s4:#5E4F93;--s5:#6E6638;--won:#3F5A4B;--lost:#A0473B;--line:rgba(63,90,75,.2);--raise:rgba(26,29,23,.05)";

export const OWNER_STYLE =
  THEME +
  `:root{${DARK_SERIES}}@media (prefers-color-scheme:light){:root{${LIGHT_SERIES}}}` +
  '*{box-sizing:border-box}body{margin:0;min-height:100vh;background:var(--fog),var(--night);background-attachment:fixed;color:var(--bone);font:400 1rem/1.45 "Barlow Semi Condensed",system-ui,sans-serif}' +
  "#owner-app{max-width:80rem;margin:0 auto;padding:1.5rem 1.25rem 4rem}" +
  ".top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:.5rem 2rem;margin-bottom:1rem}.top .note{max-width:40rem;margin:0}" +
  ".eyebrow{margin:0 0 .25rem;font-size:.6875rem;line-height:1rem;letter-spacing:.16rem;font-weight:700;text-transform:uppercase;color:var(--moon)}" +
  'h1{margin:0;font:400 2rem/2.4rem "Marcellus SC",serif;letter-spacing:.03em}h3{margin:0 0 .25rem;font:400 1.125rem/1.5rem "Marcellus SC",serif;letter-spacing:.02em}' +
  ".note{margin:.25rem 0 .75rem;color:var(--muted);font-size:.9375rem}.empty{color:var(--faint);margin:.5rem 0}" +
  "button,select,input{font:inherit;color:inherit}" +
  ":focus-visible{outline:2px solid var(--moon);outline-offset:2px}" +
  // The tabs: one row that scrolls sideways on a narrow screen.
  ".tabs{display:flex;gap:.25rem;overflow-x:auto;padding:.25rem;margin:0 -.25rem .75rem;scrollbar-width:none}" +
  ".tabs button{flex:none;border:0;background:none;padding:.5rem .9rem;border-radius:999px;color:var(--muted);cursor:pointer;font-weight:700;letter-spacing:.02em}" +
  ".tabs button:hover{color:var(--bone);background:var(--raise)}.tabs button.on{background:var(--plate);color:var(--on-accent)}" +
  // The filter bar stays at the top while the page scrolls.
  ".filters{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .75rem;padding:.75rem 1rem;margin:0 0 1rem;border-radius:16px;background:var(--panel);box-shadow:var(--depth);backdrop-filter:blur(8px)}" +
  ".picker{display:flex;flex-direction:column;gap:.1rem;font-size:.75rem;color:var(--faint);text-transform:uppercase;letter-spacing:.08em;font-weight:700}" +
  ".picker select{min-height:36px;min-width:7rem;max-width:14rem;border:1px solid var(--line);border-radius:10px;background:var(--raise);padding:0 .5rem;text-transform:none;letter-spacing:0;font-weight:400;font-size:.9375rem}" +
  ".picker option{background:var(--night);color:var(--bone)}" +
  ".check{display:flex;align-items:center;gap:.4rem;min-height:36px;color:var(--muted);cursor:pointer}.check input{width:18px;height:18px;accent-color:var(--moon)}" +
  ".match{margin-left:auto;color:var(--moon);font-weight:700}" +
  ".segmented{display:inline-flex;padding:3px;border-radius:999px;background:var(--raise);border:1px solid var(--line)}" +
  ".segmented button{border:0;background:none;padding:.35rem .8rem;min-height:32px;border-radius:999px;cursor:pointer;color:var(--muted)}.segmented button.on{background:var(--plate);color:var(--on-accent)}" +
  ".ghost{border:1px solid var(--line);background:var(--raise);border-radius:999px;padding:.4rem .9rem;min-height:36px;cursor:pointer}.ghost:hover{border-color:var(--moon)}" +
  ".toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;margin-bottom:1rem}.toolbar .note{margin:0;flex:1}" +
  // Figure tiles, panels and their grids.
  ".tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:.75rem;margin-bottom:.75rem}" +
  ".tile{padding:1rem 1.1rem;border-radius:16px;background:var(--panel);box-shadow:var(--depth)}" +
  ".tile-label{margin:0;font-size:.75rem;letter-spacing:.1em;text-transform:uppercase;font-weight:700;color:var(--faint)}" +
  '.tile-value{margin:.15rem 0 0;font:400 2rem/2.4rem "Marcellus SC",serif;font-variant-numeric:tabular-nums}.tile-sub{margin:.1rem 0 0;font-size:.875rem;color:var(--muted)}' +
  ".tile-sub.up{color:var(--won)}.tile-sub.down{color:var(--lost)}" +
  ".card{padding:1.1rem 1.25rem;border-radius:16px;background:var(--panel);box-shadow:var(--depth);margin-bottom:.75rem;min-width:0}" +
  ".grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(20rem,1fr));gap:.75rem;margin-bottom:.75rem}.grid .card{margin:0}" +
  ".detail{padding:1rem;border:1px solid var(--moon);border-radius:20px;margin-bottom:1rem;background:var(--raise)}" +
  ".detail-head{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin-bottom:.75rem}.detail-head h3{flex:1;font-size:1.5rem;line-height:2rem}" +
  // Charts.
  ".scroll{overflow-x:auto}.chart{display:block;width:100%;height:auto}" +
  ".chart .rule{stroke:var(--line);stroke-width:1}.chart .axis{fill:var(--faint);font-size:10px}.chart .hit{fill:transparent}" +
  ".chart .col:hover .hit,.chart .col:focus .hit{fill:var(--raise)}.chart .col{outline:none}" +
  ".s0{fill:var(--s0);background:var(--s0)}.s1{fill:var(--s1);background:var(--s1)}.s2{fill:var(--s2);background:var(--s2)}.s3{fill:var(--s3);background:var(--s3)}.s4{fill:var(--s4);background:var(--s4)}.s5{fill:var(--s5);background:var(--s5)}" +
  ".won{fill:var(--won);background:var(--won)}.lost{fill:var(--lost);background:var(--lost)}" +
  ".legend{display:flex;flex-wrap:wrap;gap:.25rem 1rem;margin:0 0 .5rem;font-size:.875rem;color:var(--muted)}.legend span{display:inline-flex;align-items:center;gap:.4rem}" +
  ".dot{display:inline-block;width:10px;height:10px;border-radius:3px}" +
  ".tip{position:fixed;z-index:5;pointer-events:none;max-width:22rem;padding:.4rem .6rem;border-radius:8px;background:var(--bone);color:var(--night);font-size:.875rem;opacity:0;transition:opacity .1s}.tip.on{opacity:1}" +
  // Bar lists: the label, the bar (wins darker inside it), the figure.
  ".bars{list-style:none;margin:.25rem 0 0;padding:0;display:grid;gap:.35rem}" +
  ".bars li{display:grid;grid-template-columns:minmax(6rem,11rem) 1fr auto;align-items:center;gap:.6rem;font-size:.9375rem}" +
  ".bar-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bar-after{color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap;font-size:.875rem}" +
  ".bar-track{height:10px;border-radius:5px;background:var(--raise);overflow:hidden}.bar-fill{display:block;height:100%;background:color-mix(in srgb,var(--s0) 45%,transparent);border-radius:5px}" +
  ".bar-inner{display:block;height:100%;background:var(--s0);border-radius:5px}.bars .more{display:block;color:var(--faint);font-size:.875rem}" +
  // Tables.
  ".search{width:100%;max-width:22rem;min-height:40px;margin:0 0 .75rem;padding:0 .9rem;border:1px solid var(--line);border-radius:999px;background:var(--raise)}" +
  "table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:.9375rem}" +
  "th,td{padding:.45rem .6rem;text-align:left;border-bottom:1px solid var(--line);white-space:nowrap;position:relative}td{vertical-align:middle}th.n,td.n{text-align:right}" +
  ".sort{border:0;background:none;padding:0;cursor:pointer;color:var(--moon);font-weight:700;font-size:.8125rem;letter-spacing:.04em;text-transform:uppercase}th.n .sort{text-align:right}" +
  ".cell-bar{position:absolute;left:.6rem;right:auto;bottom:4px;height:3px;max-width:calc(100% - 1.2rem);border-radius:2px;background:var(--s0);opacity:.7}td.n .cell-bar{left:auto;right:.6rem}" +
  "td.wrap{white-space:normal;min-width:14rem}" +
  ".row-button{cursor:pointer}.row-button:hover td{background:var(--raise)}.row-button.on td{background:var(--raise);box-shadow:inset 0 -2px 0 var(--moon)}" +
  ".pill{display:inline-block;padding:.05rem .55rem;border-radius:999px;font-size:.8125rem;font-weight:700;color:var(--on-accent)}" +
  ".table-holder>.ghost{margin-top:.25rem}" +
  "@media (max-width:640px){#owner-app{padding:1rem .75rem 3rem}.filters{position:static}.match{margin-left:0}.tile-value{font-size:1.6rem}.bars li{grid-template-columns:minmax(5rem,8rem) 1fr auto}}" +
  "@media (prefers-reduced-motion:reduce){.tip{transition:none}}";
