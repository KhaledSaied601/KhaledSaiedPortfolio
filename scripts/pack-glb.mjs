// Packs a .gltf + .bin + textures folder into a single self-contained .glb
// Usage: node scripts/pack-glb.mjs <input.gltf> <output.glb>
import fs from 'node:fs'
import path from 'node:path'

const [input, output] = process.argv.slice(2)
if (!input || !output) {
  console.error('Usage: node scripts/pack-glb.mjs <input.gltf> <output.glb>')
  process.exit(1)
}
const dir = path.dirname(input)
const gltf = JSON.parse(fs.readFileSync(input, 'utf8'))
const chunks = []
let offset = 0
const push = (buf) => {
  const start = offset
  chunks.push(buf)
  offset += buf.length
  const pad = (4 - (offset % 4)) % 4
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad }
  return { start, length: buf.length }
}

// 1) the main .bin buffer
const bin = fs.readFileSync(path.join(dir, gltf.buffers[0].uri))
push(bin)

// 2) textures become bufferViews inside the same binary chunk
const mime = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }
for (const img of gltf.images ?? []) {
  if (!img.uri) continue
  const data = fs.readFileSync(path.join(dir, decodeURIComponent(img.uri)))
  const { start, length } = push(data)
  gltf.bufferViews.push({ buffer: 0, byteOffset: start, byteLength: length })
  img.bufferView = gltf.bufferViews.length - 1
  img.mimeType = mime[path.extname(img.uri).toLowerCase()] ?? 'image/jpeg'
  delete img.uri
}
gltf.buffers = [{ byteLength: offset }]

const binChunk = Buffer.concat(chunks)
let json = Buffer.from(JSON.stringify(gltf))
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)])

const total = 12 + 8 + json.length + 8 + binChunk.length
const header = Buffer.alloc(12)
header.writeUInt32LE(0x46546c67, 0) // 'glTF'
header.writeUInt32LE(2, 4)
header.writeUInt32LE(total, 8)
const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4)
const bh = Buffer.alloc(8); bh.writeUInt32LE(binChunk.length, 0); bh.writeUInt32LE(0x004e4942, 4)
fs.writeFileSync(output, Buffer.concat([header, jh, json, bh, binChunk]))
console.log(`Wrote ${output} (${(total / 1024 / 1024).toFixed(2)} MB)`)
