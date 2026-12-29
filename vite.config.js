import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [{
    name: 'for-kicks-play-count',
    apply(_config, { command, mode }) {
      const localRelay = /^ws:\/\/(?:127\.0\.0\.1|localhost)(?=[:/]|$)/.test(process.env.VITE_RELAY_URL ?? '')
      return command === 'serve' || mode === 'standalone' || localRelay
    },
    transformIndexHtml(html) {
      // Local runs and the offline download should never register public plays.
      return html.replace(/^[\t ]*<script async src="https:\/\/forkicks\.games\/v1\.js" data-game="[^"]+"><\/script>\r?\n/m, '')
    },
  }],
})
