// Vite emits URLs for the web build and embeds the same GLBs in the offline game.
// Node motion tests run the rig without a renderer or a Vite transform.
const models =
  typeof window === 'undefined'
    ? {}
    : import.meta.glob('./models/*.glb', { eager: true, query: '?url', import: 'default' })
const riders = ['kai', 'nova', 'axel', 'nova', 'axel']

export function riderUrl(index) {
  return models[`./models/${riders[index]}.glb`]
}
