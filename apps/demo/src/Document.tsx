import { HydrationScript } from "@solidjs/web";
import type { JSX } from "@solidjs/web";

const THEME_BOOT = `(function(){try{var k=localStorage.getItem('graphwiki-theme');var d=k==='dark'||(!k&&window.matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function Document(props: { children: JSX.Element }) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <script>{THEME_BOOT}</script>
        <HydrationScript />
      </head>
      <body>
        <div id="app">{props.children}</div>
      </body>
    </html>
  );
}
