/**
 * @file localEmbed.js
 * @description A small sentence-embedding model that runs in the visitor's
 * browser, for when no NVIDIA key is connected.
 *
 * all-MiniLM-L6-v2 (quantised, about 23 MB) through Transformers.js. Both are
 * fetched on first use from public CDNs and then cached by the browser, so the
 * app bundle does not grow and nobody downloads them unless they open the
 * embedding map without a key. Vectors are mean-pooled and normalised, which is
 * what cosine similarity in the workspace expects.
 */

/** Pinned so a CDN release can never change what the page runs. */
const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/+esm'

/** The model, as named on the Hugging Face hub. */
export const LOCAL_EMBED_REPO = 'Xenova/all-MiniLM-L6-v2'

/** How the model appears in the workspace's picker. */
export const LOCAL_EMBED_MODEL = {
  id: 'on-device/all-minilm-l6-v2',
  providerName: 'ON-DEVICE',
  category: 'embedding',
  contextWindow: '256 tokens',
  onDevice: true,
}

/** Window event carrying load progress, for the workspace's status badge. */
export const LOCAL_EMBED_PROGRESS = 'milkyway_local_embed_progress'

let loading = null

/**
 * Loads the pipeline once and shares it.
 * @returns {Promise<Function>} A feature-extraction pipeline.
 */
function load() {
  if (!loading) {
    loading = (async () => {
      const { pipeline } = await import(/* @vite-ignore */ TRANSFORMERS_URL)
      const files = new Map()
      return pipeline('feature-extraction', LOCAL_EMBED_REPO, {
        dtype: 'q8',
        progress_callback: (p) => {
          if (p.status !== 'progress' || !p.total) return
          files.set(p.file, { loaded: p.loaded, total: p.total })
          let loaded = 0
          let total = 0
          for (const f of files.values()) { loaded += f.loaded; total += f.total }
          window.dispatchEvent(new CustomEvent(LOCAL_EMBED_PROGRESS, { detail: { loaded, total } }))
        },
      })
    })().catch((err) => {
      loading = null // Let the next call try again.
      throw err
    })
  }
  return loading
}

/**
 * Embeds a batch of texts on the device.
 * @param {string[]} input - Texts to embed.
 * @param {{signal?: AbortSignal}} [options]
 * @returns {Promise<number[][]>} One normalised vector per text.
 */
export async function embedOnDevice(input, { signal } = {}) {
  let extractor
  try {
    extractor = await load()
  } catch {
    throw new Error('Could not load the in-browser embedding model (check the connection and try again)')
  }
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  const output = await extractor(input, { pooling: 'mean', normalize: true })
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  return output.tolist()
}
