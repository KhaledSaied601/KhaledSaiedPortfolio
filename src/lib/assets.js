import { Group } from 'three'
import { GLTFLoader, MeshoptDecoder } from 'three-stdlib'

// Public files (models, .frag) are served from /public. BASE_URL keeps this working on any sub-path.
export const publicUrl = (path) => `${import.meta.env.BASE_URL}${path}`.replace(/\/\.\//, '/')

// Used only by the single-file preview build: assets embedded as base64 on window.__INLINE__.
export function getInline(name) {
  const b64 = typeof window !== 'undefined' && window.__INLINE__ && window.__INLINE__[name]
  if (!b64) return null
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

const cache = new Map()
// Models are compressed with `gltf-transform optimize --compress meshopt` (EXT_meshopt_compression),
// so every loader needs the Meshopt decoder. See scripts/optimize-avatar.md.
// Note: in three-stdlib, MeshoptDecoder is a FACTORY — call it to get the decoder object.
const meshopt = MeshoptDecoder()
const loader = new GLTFLoader().setMeshoptDecoder(meshopt)

// Suspense-friendly GLB loader (throws a promise while loading). Falls back to embedded data when present.
export function useGLB(url, inlineName) {
  let entry = cache.get(url)
  if (!entry) {
    entry = { status: 'pending', value: null }
    const inline = inlineName ? getInline(inlineName) : null
    entry.promise = (
      inline
        ? new Promise((resolve, reject) => {
            // embedded textures decode through <img>, which works inside sandboxed pages
            const cib = window.createImageBitmap
            window.createImageBitmap = undefined
            const loaderInline = new GLTFLoader().setMeshoptDecoder(meshopt)
            loaderInline.parse(
              inline.buffer.slice(inline.byteOffset, inline.byteOffset + inline.byteLength),
              '',
              (gltf) => {
                window.createImageBitmap = cib
                resolve(gltf)
              },
              (err) => {
                window.createImageBitmap = cib
                reject(err)
              },
            )
          })
        : loader.loadAsync(url)
    )
      .then((g) => {
        entry.status = 'done'
        entry.value = g
      })
      .catch((e) => {
        entry.status = 'error'
        entry.error = e
      })
    cache.set(url, entry)
  }
  if (entry.status === 'pending') throw entry.promise
  if (entry.status === 'error') throw entry.error
  return entry.value
}

export const EMPTY = new Group()
