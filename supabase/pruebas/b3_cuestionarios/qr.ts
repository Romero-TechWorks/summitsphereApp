/**
 * Lector mínimo de QR para la prueba de B3 [TW-CESARROEL · B3]. Sin
 * dependencias: lee el `<svg>` que da `qrcode` (un `<path>` de trazos `M/m/h`),
 * arma la matriz de módulos y la decodifica según ISO/IEC 18004:
 * información de formato (nivel y máscara, con su BCH), lectura en zigzag,
 * desentrelazado de bloques, **comprobación Reed–Solomon** de cada bloque y
 * segmentos numérico, alfanumérico y de bytes.
 *
 * No corrige errores (no hace falta: el SVG no tiene ruido). Sólo nivel M y
 * versiones 1–10, que es lo que genera `panelServidor.ts` para un link `/c/…`.
 * Es código de PRUEBA: no lo importa la app.
 */

/** Matriz [fila][columna] desde el SVG de `qrcode` (margin 0 o mayor). */
export function matrizDeSvg(svg: string): boolean[][] {
  const caja = /viewBox="0 0 (\d+) (\d+)"/.exec(svg)
  const trazo = /<path[^>]*stroke="[^"]*"[^>]*\sd="([^"]+)"/.exec(svg)
  if (!caja || !trazo) throw new Error('SVG sin viewBox o sin trazo')
  const lado = Number(caja[1])
  const m: boolean[][] = Array.from({ length: lado }, () => Array<boolean>(lado).fill(false))
  let x = 0
  let y = 0
  const re = /([MmHh])([-\d.\s]+)/g
  let t: RegExpExecArray | null
  while ((t = re.exec(trazo[1])) !== null) {
    const n = t[2].trim().split(/\s+/).map(Number)
    if (t[1] === 'M') { x = n[0]; y = n[1] } else if (t[1] === 'm') { x += n[0]; y += n[1] } else if (t[1] === 'h') {
      for (let k = 0; k < n[0]; k++) m[Math.floor(y)][x + k] = true
      x += n[0]
    } else throw new Error(`Comando SVG no esperado: ${t[1]}`)
  }
  // Quita el margen: la esquina del patrón buscador es el primer módulo oscuro.
  let ini = 0
  while (ini < lado && !m[ini][ini]) ini++
  const n = lado - 2 * ini
  return m.slice(ini, ini + n).map((fila) => fila.slice(ini, ini + n))
}

// --- GF(256), polinomio 0x11d ---
const EXP = new Array<number>(512)
const LOG = new Array<number>(256)
{
  let v = 1
  for (let i = 0; i < 255; i++) { EXP[i] = v; LOG[v] = i; v <<= 1; if (v & 0x100) v ^= 0x11d }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]
}
const mul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]])

function restoRS(datos: number[], nEc: number): number[] {
  let gen = [1]
  for (let i = 0; i < nEc; i++) {
    const sig = new Array<number>(gen.length + 1).fill(0)
    for (let j = 0; j < gen.length; j++) { sig[j] ^= gen[j]; sig[j + 1] ^= mul(gen[j], EXP[i]) }
    gen = sig
  }
  const r = [...datos, ...new Array<number>(nEc).fill(0)]
  for (let i = 0; i < datos.length; i++) {
    const c = r[i]
    if (c !== 0) for (let j = 0; j < gen.length; j++) r[i + j] ^= mul(gen[j], c)
  }
  return r.slice(datos.length)
}

/** Nivel M: [EC por bloque, bloques grupo 1, datos g1, bloques g2, datos g2]. */
const BLOQUES_M: Record<number, [number, number, number, number, number]> = {
  1: [10, 1, 16, 0, 0], 2: [16, 1, 28, 0, 0], 3: [26, 1, 44, 0, 0], 4: [18, 2, 32, 0, 0], 5: [24, 2, 43, 0, 0],
  6: [16, 4, 27, 0, 0], 7: [18, 4, 31, 0, 0], 8: [22, 2, 38, 2, 39], 9: [22, 3, 36, 2, 37], 10: [26, 4, 43, 1, 44],
}
const ALINEACION: Record<number, number[]> = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
}
const MASCARAS: ((i: number, j: number) => boolean)[] = [
  (i, j) => (i + j) % 2 === 0, (i) => i % 2 === 0, (_i, j) => j % 3 === 0, (i, j) => (i + j) % 3 === 0,
  (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0, (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
  (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0, (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0,
]

function bchFormato(d: number): number {
  let v = d << 10
  for (let i = 14; i >= 10; i--) if (v & (1 << i)) v ^= 0x537 << (i - 10)
  return ((d << 10) | v) ^ 0x5412
}

/** Texto que lleva el QR. Lanza si algo no cuadra (formato, RS o segmentos). */
export function decodificarQr(m: boolean[][]): string {
  const n = m.length
  const version = (n - 17) / 4
  const tabla = BLOQUES_M[version]
  if (!Number.isInteger(version) || !tabla) throw new Error(`Versión no soportada: lado ${n}`)

  // Formato (copia vertical junto al buscador de arriba a la izquierda).
  let leido = 0
  for (let i = 0; i < 15; i++) {
    const fila = i < 6 ? i : i < 8 ? i + 1 : n - 15 + i
    if (m[fila][8]) leido |= 1 << i
  }
  const dato = [...Array(32).keys()].find((d) => bchFormato(d) === leido)
  if (dato === undefined) throw new Error('Información de formato inválida')
  if (dato >> 3 !== 0b00) throw new Error('El nivel de corrección no es M')
  const mascara = MASCARAS[dato & 7]

  // Módulos de función (no llevan datos).
  const funcion = Array.from({ length: n }, () => Array<boolean>(n).fill(false))
  const marcar = (f0: number, c0: number, alto: number, ancho: number) => {
    for (let f = f0; f < f0 + alto; f++) for (let c = c0; c < c0 + ancho; c++) if (f >= 0 && c >= 0 && f < n && c < n) funcion[f][c] = true
  }
  marcar(0, 0, 9, 9); marcar(0, n - 8, 9, 8); marcar(n - 8, 0, 8, 9)
  marcar(6, 0, 1, n); marcar(0, 6, n, 1)
  const al = ALINEACION[version]
  for (const f of al) for (const c of al) {
    if ((f === 6 && c === 6) || (f === 6 && c === al[al.length - 1]) || (f === al[al.length - 1] && c === 6)) continue
    marcar(f - 2, c - 2, 5, 5)
  }
  if (version >= 7) { marcar(0, n - 11, 6, 3); marcar(n - 11, 0, 3, 6) }

  // Zigzag.
  const bits: number[] = []
  let arriba = true
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col = 5
    for (let k = 0; k < n; k++) {
      const f = arriba ? n - 1 - k : k
      for (const c of [col, col - 1]) if (!funcion[f][c]) bits.push((m[f][c] !== mascara(f, c)) ? 1 : 0)
    }
    arriba = !arriba
  }
  const palabras: number[] = []
  for (let i = 0; i + 8 <= bits.length; i += 8) palabras.push(parseInt(bits.slice(i, i + 8).join(''), 2))

  // Desentrelazar y comprobar Reed–Solomon.
  const [nEc, b1, d1, b2, d2] = tabla
  const tam = [...Array(b1).fill(d1), ...Array(b2).fill(d2)] as number[]
  const bloques: number[][] = tam.map(() => [])
  let p = 0
  for (let i = 0; i < Math.max(d1, d2); i++) tam.forEach((t, b) => { if (i < t) bloques[b].push(palabras[p++]) })
  const ec: number[][] = tam.map(() => [])
  for (let i = 0; i < nEc; i++) tam.forEach((_t, b) => ec[b].push(palabras[p++]))
  bloques.forEach((d, b) => {
    if (JSON.stringify(restoRS(d, nEc)) !== JSON.stringify(ec[b])) throw new Error(`Reed–Solomon no cuadra en el bloque ${b}`)
  })

  // Segmentos.
  const flujo = bloques.flat().map((w) => w.toString(2).padStart(8, '0')).join('')
  let q = 0
  const leer = (k: number) => { const v = parseInt(flujo.slice(q, q + k), 2); q += k; return v }
  const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'
  const grande = version >= 10
  let texto = ''
  const bytes: number[] = []
  const volcar = () => { if (bytes.length) { texto += Buffer.from(bytes).toString('utf8'); bytes.length = 0 } }
  while (q + 4 <= flujo.length) {
    const modo = leer(4)
    if (modo === 0) break
    if (modo === 0b0001) {
      volcar()
      let cuenta = leer(grande ? 12 : 10)
      while (cuenta >= 3) { texto += String(leer(10)).padStart(3, '0'); cuenta -= 3 }
      if (cuenta === 2) texto += String(leer(7)).padStart(2, '0')
      if (cuenta === 1) texto += String(leer(4))
    } else if (modo === 0b0010) {
      volcar()
      let cuenta = leer(grande ? 11 : 9)
      while (cuenta >= 2) { const v = leer(11); texto += ALNUM[Math.floor(v / 45)] + ALNUM[v % 45]; cuenta -= 2 }
      if (cuenta === 1) texto += ALNUM[leer(6)]
    } else if (modo === 0b0100) {
      let cuenta = leer(grande ? 16 : 8)
      while (cuenta-- > 0) bytes.push(leer(8))
    } else throw new Error(`Modo de segmento no soportado: ${modo}`)
  }
  volcar()
  return texto
}

/** Todos los `<svg>…</svg>` de un HTML, decodificados en orden. */
export function qrsDeHtml(html: string): string[] {
  return (html.match(/<svg[\s\S]*?<\/svg>/g) ?? []).map((s) => decodificarQr(matrizDeSvg(s)))
}
