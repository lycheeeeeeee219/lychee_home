import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'

/** 把入口 CSS 内联进 index.html，省去慢网下额外一个阻塞请求；路由懒加载的 CSS 继续按需加载。 */
function inlineIndexCss(): Plugin {
  return {
    name: 'xlz-inline-index-css',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlAsset = bundle['index.html']
      if (!htmlAsset || htmlAsset.type !== 'asset') return
      let html = String(htmlAsset.source)
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (asset.type !== 'asset' || !fileName.endsWith('.css')) continue
        const href = `/${fileName}`
        const linkTags = html.match(/<link\b[^>]*>/g) ?? []
        const linkTag = linkTags.find((tag) => tag.includes('rel="stylesheet"') && tag.includes(`href="${href}"`))
        if (!linkTag) continue
        const css = String(asset.source).split('</style').join('<\\/style')
        html = html.replace(linkTag, `<style>${css}</style>`)
        delete bundle[fileName]
      }
      htmlAsset.source = html
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), inlineIndexCss()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    pool: 'threads',
  },
})
