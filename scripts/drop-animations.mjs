// Removes named animations from a .glb by editing its JSON chunk only (the binary chunk is copied unchanged).
// The data those animations used becomes unreferenced; `gltf-transform optimize` (prune) removes it afterwards.
// Usage: node drop-anim.mjs <in.glb> <out.glb> <AnimName> [AnimName...]
import fs from 'node:fs'
const [inp, out, ...drop] = process.argv.slice(2)
const buf = fs.readFileSync(inp)
const jsonLen = buf.readUInt32LE(12)
const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'))
const before = (gltf.animations || []).map((a) => a.name)
gltf.animations = (gltf.animations || []).filter((a) => !drop.includes(a.name))
console.log('animations before:', before.join(', '))
console.log('animations after: ', gltf.animations.map((a) => a.name).join(', '))
let json = Buffer.from(JSON.stringify(gltf), 'utf8')
const pad = (4 - (json.length % 4)) % 4
json = Buffer.concat([json, Buffer.alloc(pad, 0x20)]) // JSON chunk is padded with spaces
const rest = buf.slice(20 + jsonLen) // BIN chunk header + data, unchanged
const header = Buffer.alloc(12)
header.writeUInt32LE(0x46546c67, 0) // 'glTF'
header.writeUInt32LE(2, 4)
header.writeUInt32LE(12 + 8 + json.length + rest.length, 8)
const jh = Buffer.alloc(8)
jh.writeUInt32LE(json.length, 0)
jh.writeUInt32LE(0x4e4f534a, 4) // 'JSON'
fs.writeFileSync(out, Buffer.concat([header, jh, json, rest]))
console.log('wrote', out, fs.statSync(out).size, 'bytes')
