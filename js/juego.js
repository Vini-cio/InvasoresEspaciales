'use strict'

/*
 * INVASORES
 * Juego de naves en canvas. Todo se mide en un lienzo lógico de 640×720 que luego
 * se escala a la pantalla. El movimiento usa el tiempo real entre fotogramas (dt),
 * así que va igual de rápido en una pantalla de 60 Hz que en una de 144 Hz.
 */

const ANCHO = 640
const ALTO = 720
const COLORES_FILA = ['#f472b6', '#a78bfa', '#60a5fa', '#34d399', '#fbbf24']
const PUNTOS_FILA = [50, 40, 30, 20, 10]
const CAPSULAS = {
    triple: { color: '#22d3ee', letra: '3×', peso: 5 },
    escudo: { color: '#a78bfa', letra: 'E', peso: 4 },
    vida: { color: '#f472b6', letra: '♥', peso: 1 },
}
const MENOS_MOVIMIENTO = matchMedia('(prefers-reduced-motion: reduce)').matches

const lienzo = document.getElementById('lienzo')
const ctx = lienzo.getContext('2d')
const sonido = new Sonido()

const azar = (min, max) => min + Math.random() * (max - min)
const choca = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

// ---------- Resolución: nítido en pantallas retina ----------

function ajustarResolucion() {
    const escala = Math.min(window.devicePixelRatio || 1, 2)
    lienzo.width = ANCHO * escala
    lienzo.height = ALTO * escala
    ctx.setTransform(escala, 0, 0, escala, 0, 0)
    ctx.imageSmoothingEnabled = false   // pixel art sin difuminar
}

// ---------- Sprites ----------

function cargarImagen(src) {
    return new Promise((ok, falla) => {
        const img = new Image()
        img.onload = () => ok(img)
        img.onerror = () => falla(new Error(`No se pudo cargar ${src}`))
        img.src = src
    })
}

// nave.png: 2 fotogramas de 32×26. ovni.png: 3 fotogramas de 32×32.
const SPRITES = { nave: null, ovni: null }

// ---------- Entrada (teclado y táctil) ----------

const pulsadas = new Set()
const TECLAS = { ArrowLeft: 'izq', KeyA: 'izq', ArrowRight: 'der', KeyD: 'der', Space: 'disparo' }

document.addEventListener('keydown', (e) => {
    sonido.iniciar()
    const accion = TECLAS[e.code]
    if (accion) {
        e.preventDefault()   // que las flechas y el espacio no hagan scroll
        pulsadas.add(accion)
    }
    if (e.repeat) return
    if (e.code === 'Enter' || (e.code === 'Space' && juego.estado !== 'jugando')) juego.accionPrincipal()
    if (e.code === 'KeyP' || e.code === 'Escape') juego.alternarPausa()
    if (e.code === 'KeyM') alternarSonido()
})

document.addEventListener('keyup', (e) => {
    const accion = TECLAS[e.code]
    if (accion) pulsadas.delete(accion)
})

// Botones táctiles: mientras el dedo está encima, la acción está activa.
for (const boton of document.querySelectorAll('[data-accion]')) {
    const accion = boton.dataset.accion
    boton.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        sonido.iniciar()
        boton.setPointerCapture(e.pointerId)
        if (juego.estado !== 'jugando' && juego.estado !== 'oleada' && accion === 'disparo') juego.accionPrincipal()
        else pulsadas.add(accion)
    })
    for (const fin of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        boton.addEventListener(fin, () => pulsadas.delete(accion))
    }
}

lienzo.addEventListener('pointerdown', () => {
    sonido.iniciar()
    if (juego.estado !== 'jugando' && juego.estado !== 'oleada') juego.accionPrincipal()
})

const btnSonido = document.getElementById('btn-sonido')
const btnPausa = document.getElementById('btn-pausa')

function alternarSonido() {
    sonido.iniciar()
    const activo = sonido.alternar()
    btnSonido.textContent = activo ? '🔊' : '🔇'
    btnSonido.blur()
}

btnSonido.textContent = sonido.activo ? '🔊' : '🔇'
btnSonido.addEventListener('click', alternarSonido)
btnPausa.addEventListener('click', () => { juego.alternarPausa(); btnPausa.blur() })

// Si cambias de pestaña o de ventana, el juego se pausa solo.
window.addEventListener('blur', () => { pulsadas.clear(); juego.pausar() })
document.addEventListener('visibilitychange', () => { if (document.hidden) juego.pausar() })

// ---------- Fondo de estrellas (tres capas a distinta velocidad) ----------

const estrellas = Array.from({ length: 110 }, () => {
    const capa = Math.floor(Math.random() * 3)
    return { x: azar(0, ANCHO), y: azar(0, ALTO), capa, brillo: azar(0.3, 1) }
})

function moverEstrellas(dt, velocidad) {
    for (const e of estrellas) {
        e.y += (12 + e.capa * 28) * velocidad * dt
        if (e.y > ALTO) { e.y = 0; e.x = azar(0, ANCHO) }
    }
}

function dibujarEstrellas(tiempo) {
    for (const e of estrellas) {
        const parpadeo = 0.6 + 0.4 * Math.sin(tiempo * 2 + e.x)
        ctx.globalAlpha = e.brillo * parpadeo * (0.4 + e.capa * 0.3)
        ctx.fillStyle = '#fff'
        ctx.fillRect(e.x, e.y, 1 + e.capa * 0.6, 1 + e.capa * 0.6)
    }
    ctx.globalAlpha = 1
}

// ---------- Ayudas de dibujo ----------

function texto(cadena, x, y, tam, color = '#fff', alineacion = 'center', peso = 700) {
    ctx.font = `${peso} ${tam}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`
    ctx.textAlign = alineacion
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.fillText(cadena, x, y)
}

function dibujarNave(x, y, w, h, fotograma) {
    ctx.drawImage(SPRITES.nave, fotograma * 32, 0, 32, 26, x, y, w, h)
}

function dibujarOvni(x, y, tam, fotograma) {
    ctx.drawImage(SPRITES.ovni, fotograma * 32, 0, 32, 32, x, y, tam, tam)
}

// ---------- El juego ----------

const juego = {
    estado: 'cargando',   // cargando | inicio | oleada | jugando | pausa | fin
    tiempo: 0,
    record: Number(leer('invasores.record')) || 0,

    reiniciar() {
        this.puntos = 0
        this.oleada = 0
        this.vidas = 3
        this.nuevoRecord = false
        this.motivoFin = ''
        this.jugador = {
            x: ANCHO / 2 - 24, y: ALTO - 86, w: 48, h: 39,
            velocidad: 330, recarga: 0, invulnerable: 0, triple: 0, escudo: false,
        }
        this.particulas = []
        this.textos = []
        this.siguienteOleada()
    },

    siguienteOleada() {
        this.oleada++
        if (this.oleada > 1) {
            const bonus = 100 * (this.oleada - 1)
            this.puntos += bonus
            this.flotante(`OLEADA SUPERADA +${bonus}`, ANCHO / 2, ALTO / 2 + 60, '#fbbf24', 18)
        }
        this.balas = []
        this.balasEnemigas = []
        this.capsulas = []
        this.crearFormacion()
        this.estado = 'oleada'
        this.temporizador = 1.8
        sonido.oleada()
    },

    // 5 filas × 10 columnas; cada oleada empieza un poco más abajo.
    crearFormacion() {
        const tam = 36, sepX = 52, sepY = 46, columnas = 10, filas = 5
        const x0 = (ANCHO - ((columnas - 1) * sepX + tam)) / 2
        const y0 = 80 + Math.min(this.oleada - 1, 5) * 14
        this.enemigos = []
        for (let fila = 0; fila < filas; fila++) {
            for (let col = 0; col < columnas; col++) {
                this.enemigos.push({ x: x0 + col * sepX, y: y0 + fila * sepY, w: tam, h: tam, fila, col })
            }
        }
        this.totalEnemigos = this.enemigos.length
        this.direccion = 1
        this.recargaEnemiga = 1.5
    },

    accionPrincipal() {
        if (this.estado === 'inicio' || this.estado === 'fin') {
            pulsadas.delete('disparo')   // que no dispare nada más empezar
            this.reiniciar()
        } else if (this.estado === 'pausa') {
            this.alternarPausa()
        }
    },

    pausar() {
        if (this.estado === 'jugando' || this.estado === 'oleada') {
            this.estadoPrevio = this.estado
            this.estado = 'pausa'
        }
    },

    alternarPausa() {
        if (this.estado === 'pausa') this.estado = this.estadoPrevio || 'jugando'
        else this.pausar()
    },

    // ---------- Actualizar ----------

    actualizar(dt) {
        this.tiempo += dt
        if (this.estado === 'pausa' || this.estado === 'cargando') return

        moverEstrellas(dt, this.estado === 'oleada' ? 4 : 1)
        this.actualizarEfectos(dt)

        if (this.estado === 'oleada') {
            this.moverJugador(dt, false)
            this.temporizador -= dt
            if (this.temporizador <= 0) this.estado = 'jugando'
            return
        }
        if (this.estado !== 'jugando') return

        this.moverJugador(dt, true)
        this.moverFormacion(dt)
        if (this.estado !== 'jugando') return   // la formación pudo llegar abajo
        this.dispararEnemigos(dt)
        this.moverProyectiles(dt)
        this.comprobarChoques()
    },

    moverJugador(dt, puedeDisparar) {
        const j = this.jugador
        const dir = (pulsadas.has('der') ? 1 : 0) - (pulsadas.has('izq') ? 1 : 0)
        j.x = Math.max(8, Math.min(ANCHO - j.w - 8, j.x + dir * j.velocidad * dt))
        j.recarga -= dt
        j.invulnerable = Math.max(0, j.invulnerable - dt)
        j.triple = Math.max(0, j.triple - dt)

        if (puedeDisparar && pulsadas.has('disparo') && j.recarga <= 0) {
            const cx = j.x + j.w / 2
            const rafaga = j.triple > 0 ? [-140, 0, 140] : [0]
            for (const vx of rafaga) this.balas.push({ x: cx - 2, y: j.y - 8, w: 4, h: 14, vx, vy: -600 })
            j.recarga = j.triple > 0 ? 0.28 : 0.32
            sonido.disparo()
        }
    },

    // La formación va de lado a lado y baja al tocar un borde. Acelera cuantos menos quedan.
    moverFormacion(dt) {
        if (this.enemigos.length === 0) { this.siguienteOleada(); return }
        const muertos = 1 - this.enemigos.length / this.totalEnemigos
        const velocidad = (26 + this.oleada * 9) * (1 + muertos * 2.6) * this.direccion

        let minX = Infinity, maxX = -Infinity, maxY = -Infinity
        for (const e of this.enemigos) {
            e.x += velocidad * dt
            minX = Math.min(minX, e.x)
            maxX = Math.max(maxX, e.x + e.w)
            maxY = Math.max(maxY, e.y + e.h)
        }

        const margen = 12
        const fuera = this.direccion > 0 ? maxX - (ANCHO - margen) : margen - minX
        if (fuera > 0) {
            this.direccion *= -1
            for (const e of this.enemigos) {
                e.x -= fuera * -this.direccion   // vuelve dentro del borde
                e.y += 18
            }
            maxY += 18
        }

        if (maxY >= this.jugador.y) this.terminar('¡TE HAN INVADIDO!')
    },

    // Dispara un enemigo al azar entre los que están más abajo en cada columna.
    dispararEnemigos(dt) {
        this.recargaEnemiga -= dt
        if (this.recargaEnemiga > 0) return

        const masBajos = new Map()
        for (const e of this.enemigos) {
            const actual = masBajos.get(e.col)
            if (!actual || e.y > actual.y) masBajos.set(e.col, e)
        }
        const tiradores = [...masBajos.values()]
        if (tiradores.length) {
            const e = tiradores[Math.floor(Math.random() * tiradores.length)]
            const velocidad = 230 + this.oleada * 18
            this.balasEnemigas.push({ x: e.x + e.w / 2 - 3, y: e.y + e.h - 4, w: 6, h: 12, vx: 0, vy: velocidad })
            sonido.disparoEnemigo()
        }
        const ritmo = Math.max(0.35, 1 - (this.oleada - 1) * 0.09)
        this.recargaEnemiga = azar(0.5, 1.2) * ritmo
    },

    moverProyectiles(dt) {
        for (const lista of [this.balas, this.balasEnemigas]) {
            for (const b of lista) { b.x += b.vx * dt; b.y += b.vy * dt }
        }
        for (const c of this.capsulas) { c.y += 120 * dt }
        const dentro = (o) => o.y + o.h > 0 && o.y < ALTO && o.x + o.w > 0 && o.x < ANCHO
        this.balas = this.balas.filter(dentro)
        this.balasEnemigas = this.balasEnemigas.filter(dentro)
        this.capsulas = this.capsulas.filter(dentro)
    },

    comprobarChoques() {
        const j = this.jugador

        // Balas del jugador contra enemigos.
        for (const b of this.balas) {
            const e = this.enemigos.find((en) => choca(b, en))
            if (!e) continue
            b.usada = true
            this.enemigos.splice(this.enemigos.indexOf(e), 1)
            const puntos = PUNTOS_FILA[e.fila] * (1 + (this.oleada - 1) * 0.25) | 0
            this.puntos += puntos
            this.explotar(e.x + e.w / 2, e.y + e.h / 2, COLORES_FILA[e.fila], 16)
            this.flotante(`+${puntos}`, e.x + e.w / 2, e.y, COLORES_FILA[e.fila], 13)
            sonido.explosion()
            if (Math.random() < 0.08) this.soltarCapsula(e.x + e.w / 2, e.y + e.h / 2)
        }
        this.balas = this.balas.filter((b) => !b.usada)

        // La caja de choque de la nave es algo más pequeña que el dibujo, para que sea justo.
        const caja = { x: j.x + 8, y: j.y + 10, w: j.w - 16, h: j.h - 12 }

        for (const b of this.balasEnemigas) {
            if (!choca(b, caja)) continue
            b.usada = true
            if (j.invulnerable > 0) continue
            if (j.escudo) {
                j.escudo = false
                j.invulnerable = 0.6
                this.explotar(j.x + j.w / 2, j.y, '#a78bfa', 14)
                sonido.escudo()
            } else {
                this.perderVida()
                break
            }
        }
        this.balasEnemigas = this.balasEnemigas.filter((b) => !b.usada)

        // Cápsulas recogidas.
        for (const c of this.capsulas) {
            if (!choca(c, j)) continue
            c.usada = true
            if (c.tipo === 'triple') j.triple = 10
            if (c.tipo === 'escudo') j.escudo = true
            if (c.tipo === 'vida') this.vidas = Math.min(5, this.vidas + 1)
            const nombres = { triple: 'DISPARO TRIPLE', escudo: 'ESCUDO', vida: 'VIDA EXTRA' }
            this.flotante(nombres[c.tipo], j.x + j.w / 2, j.y - 10, CAPSULAS[c.tipo].color, 15)
            sonido.capsula()
        }
        this.capsulas = this.capsulas.filter((c) => !c.usada)
    },

    soltarCapsula(x, y) {
        const tipos = Object.keys(CAPSULAS).filter((t) => t !== 'vida' || this.vidas < 5)
        const total = tipos.reduce((s, t) => s + CAPSULAS[t].peso, 0)
        let r = Math.random() * total
        const tipo = tipos.find((t) => (r -= CAPSULAS[t].peso) < 0) || tipos[0]
        this.capsulas.push({ x: x - 12, y: y - 12, w: 24, h: 24, tipo })
    },

    perderVida() {
        const j = this.jugador
        this.vidas--
        this.explotar(j.x + j.w / 2, j.y + j.h / 2, '#22d3ee', 40)
        this.temblor = 14
        sonido.golpe()
        this.balasEnemigas = []
        if (this.vidas <= 0) this.terminar('GAME OVER')
        else j.invulnerable = 2
    },

    terminar(motivo) {
        this.estado = 'fin'
        this.motivoFin = motivo
        if (this.puntos > this.record) {
            this.record = this.puntos
            this.nuevoRecord = true
            guardar('invasores.record', String(this.record))
        }
        sonido.fin()
    },

    // ---------- Efectos: partículas, textos flotantes y temblor ----------

    explotar(x, y, color, cantidad) {
        const n = MENOS_MOVIMIENTO ? Math.ceil(cantidad / 3) : cantidad
        for (let i = 0; i < n; i++) {
            const angulo = Math.random() * Math.PI * 2
            const v = azar(40, 220)
            this.particulas.push({
                x, y, vx: Math.cos(angulo) * v, vy: Math.sin(angulo) * v,
                vida: azar(0.4, 0.9), total: 0.9, tam: azar(1.5, 3.5), color,
            })
        }
    },

    flotante(cadena, x, y, color, tam) {
        this.textos.push({ cadena, x, y, color, tam, vida: 1.1 })
    },

    actualizarEfectos(dt) {
        for (const p of this.particulas) {
            p.x += p.vx * dt
            p.y += p.vy * dt
            p.vx *= 0.97
            p.vy *= 0.97
            p.vida -= dt
        }
        this.particulas = (this.particulas || []).filter((p) => p.vida > 0)
        for (const t of this.textos) { t.y -= 30 * dt; t.vida -= dt }
        this.textos = (this.textos || []).filter((t) => t.vida > 0)
        this.temblor = Math.max(0, (this.temblor || 0) - 40 * dt)
    },

    // ---------- Dibujar ----------

    dibujar() {
        ctx.save()
        ctx.fillStyle = '#05060f'
        ctx.fillRect(0, 0, ANCHO, ALTO)

        if (this.temblor && !MENOS_MOVIMIENTO) {
            ctx.translate(azar(-1, 1) * this.temblor, azar(-1, 1) * this.temblor)
        }

        dibujarEstrellas(this.tiempo)

        if (this.estado === 'cargando') texto('Cargando…', ANCHO / 2, ALTO / 2, 18, '#9aa0c8')
        else if (this.estado === 'inicio') this.dibujarInicio()
        else this.dibujarPartida()

        ctx.restore()
    },

    dibujarPartida() {
        const fotogramaOvni = Math.floor(this.tiempo / 0.18) % 3

        for (const e of this.enemigos) {
            dibujarOvni(e.x, e.y, e.w, (fotogramaOvni + e.fila) % 3)
        }

        for (const c of this.capsulas) this.dibujarCapsula(c)

        ctx.shadowBlur = 10
        ctx.shadowColor = '#22d3ee'
        ctx.fillStyle = '#a5f3fc'
        for (const b of this.balas) ctx.fillRect(b.x, b.y, b.w, b.h)
        ctx.shadowColor = '#f43f5e'
        ctx.fillStyle = '#fb7185'
        for (const b of this.balasEnemigas) {
            // Bala enemiga en zigzag: dos rectángulos que se alternan.
            const z = Math.floor(this.tiempo * 12 + b.x) % 2 ? 2 : -2
            ctx.fillRect(b.x + z, b.y, b.w - 2, b.h / 2)
            ctx.fillRect(b.x - z, b.y + b.h / 2, b.w - 2, b.h / 2)
        }
        ctx.shadowBlur = 0

        if (this.estado !== 'fin') this.dibujarJugador()

        for (const p of this.particulas) {
            ctx.globalAlpha = Math.max(0, p.vida / p.total)
            ctx.fillStyle = p.color
            ctx.fillRect(p.x, p.y, p.tam, p.tam)
        }
        ctx.globalAlpha = 1

        for (const t of this.textos) {
            ctx.globalAlpha = Math.min(1, t.vida * 2)
            texto(t.cadena, t.x, t.y, t.tam, t.color)
        }
        ctx.globalAlpha = 1

        this.dibujarMarcador()

        if (this.estado === 'oleada') this.dibujarAviso(`OLEADA ${this.oleada}`, 'Prepárate…')
        if (this.estado === 'pausa') this.dibujarAviso('PAUSA', 'Pulsa P o toca para seguir')
        if (this.estado === 'fin') this.dibujarFin()
    },

    dibujarJugador() {
        const j = this.jugador
        // Parpadea mientras es invulnerable.
        if (j.invulnerable > 0 && Math.floor(this.tiempo * 12) % 2) return
        dibujarNave(j.x, j.y, j.w, j.h, Math.floor(this.tiempo / 0.12) % 2)

        if (j.escudo) {
            ctx.strokeStyle = '#a78bfa'
            ctx.lineWidth = 2
            ctx.globalAlpha = 0.55 + 0.25 * Math.sin(this.tiempo * 6)
            ctx.beginPath()
            ctx.ellipse(j.x + j.w / 2, j.y + j.h / 2, j.w * 0.75, j.h * 0.85, 0, 0, Math.PI * 2)
            ctx.stroke()
            ctx.globalAlpha = 1
        }
    },

    dibujarCapsula(c) {
        const { color, letra } = CAPSULAS[c.tipo]
        const cx = c.x + c.w / 2, cy = c.y + c.h / 2
        const pulso = 1 + 0.12 * Math.sin(this.tiempo * 8)
        ctx.shadowBlur = 14
        ctx.shadowColor = color
        ctx.strokeStyle = color
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(cx, cy, 11 * pulso, 0, Math.PI * 2)
        ctx.stroke()
        ctx.shadowBlur = 0
        texto(letra, cx, cy + 1, 12, color)
    },

    dibujarMarcador() {
        const ceros = (n) => String(n).padStart(6, '0')
        texto('PUNTOS', 16, 20, 11, '#7c84b8', 'left')
        texto(ceros(this.puntos), 16, 38, 18, '#fff', 'left')
        texto('RÉCORD', ANCHO / 2, 20, 11, '#7c84b8')
        texto(ceros(Math.max(this.record, this.puntos)), ANCHO / 2, 38, 18, '#fbbf24')
        texto('OLEADA', ANCHO - 16, 20, 11, '#7c84b8', 'right')
        texto(String(this.oleada), ANCHO - 16, 38, 18, '#fff', 'right')

        // Línea de suelo, vidas y mejoras activas.
        ctx.fillStyle = '#1e2240'
        ctx.fillRect(0, ALTO - 34, ANCHO, 1)
        for (let i = 0; i < this.vidas; i++) dibujarNave(16 + i * 30, ALTO - 26, 24, 20, 0)

        const j = this.jugador
        let x = ANCHO - 16
        if (j.triple > 0) {
            texto(`3× ${Math.ceil(j.triple)}s`, x, ALTO - 16, 13, CAPSULAS.triple.color, 'right')
            x -= 90
        }
        if (j.escudo) texto('ESCUDO', x, ALTO - 16, 13, CAPSULAS.escudo.color, 'right')
    },

    dibujarAviso(titulo, subtitulo) {
        ctx.fillStyle = '#05060f99'
        ctx.fillRect(0, ALTO / 2 - 70, ANCHO, 140)
        texto(titulo, ANCHO / 2, ALTO / 2 - 14, 44, '#fff')
        texto(subtitulo, ANCHO / 2, ALTO / 2 + 28, 15, '#9aa0c8', 'center', 500)
    },

    dibujarFin() {
        ctx.fillStyle = '#05060fcc'
        ctx.fillRect(0, 0, ANCHO, ALTO)
        texto(this.motivoFin, ANCHO / 2, ALTO / 2 - 90, 44, '#fb7185')
        texto(`PUNTOS  ${this.puntos}`, ANCHO / 2, ALTO / 2 - 20, 22, '#fff')
        texto(`OLEADA  ${this.oleada}`, ANCHO / 2, ALTO / 2 + 14, 16, '#9aa0c8')
        if (this.nuevoRecord) texto('¡NUEVO RÉCORD!', ANCHO / 2, ALTO / 2 + 56, 20, '#fbbf24')
        if (Math.floor(this.tiempo * 2) % 2 === 0) {
            texto('Pulsa Intro o toca para jugar otra vez', ANCHO / 2, ALTO / 2 + 110, 15, '#22d3ee', 'center', 500)
        }
    },

    dibujarInicio() {
        // Título con degradado y brillo.
        const grad = ctx.createLinearGradient(ANCHO / 2 - 200, 0, ANCHO / 2 + 200, 0)
        grad.addColorStop(0, '#22d3ee')
        grad.addColorStop(1, '#f472b6')
        ctx.shadowBlur = 24
        ctx.shadowColor = '#22d3ee88'
        texto('INVASORES', ANCHO / 2, 150, 64, grad, 'center', 800)
        ctx.shadowBlur = 0

        // Una fila de ovnis flotando.
        for (let i = 0; i < 5; i++) {
            const y = 240 + Math.sin(this.tiempo * 2 + i * 0.9) * 10
            dibujarOvni(ANCHO / 2 - 150 + i * 64, y, 44, (Math.floor(this.tiempo / 0.18) + i) % 3)
        }

        const historia = [
            'En una constelación muy, muy lejana,',
            'debes derrotar a todas las naves enemigas',
            'para volver a tu planeta.',
            '¿Podrás llegar sano y salvo?',
        ]
        historia.forEach((linea, i) => {
            texto(linea, ANCHO / 2, 340 + i * 26, 15, i === 3 ? '#fff' : '#9aa0c8', 'center', i === 3 ? 700 : 500)
        })

        if (Math.floor(this.tiempo * 2) % 2 === 0) {
            texto('Pulsa Intro o toca para empezar', ANCHO / 2, 500, 17, '#22d3ee')
        }

        dibujarNave(ANCHO / 2 - 24, 560, 48, 39, Math.floor(this.tiempo / 0.12) % 2)
        if (this.record > 0) texto(`RÉCORD  ${this.record}`, ANCHO / 2, 640, 15, '#fbbf24')
    },
}

// ---------- Bucle principal ----------

let ultimo = performance.now()

function bucle(ahora) {
    const dt = Math.min((ahora - ultimo) / 1000, 0.05)   // tope: tras una pausa larga no da saltos
    ultimo = ahora
    juego.actualizar(dt)
    juego.dibujar()
    requestAnimationFrame(bucle)
}

ajustarResolucion()
window.addEventListener('resize', ajustarResolucion)
requestAnimationFrame(bucle)

Promise.all([cargarImagen('src/nave.png'), cargarImagen('src/ovni.png')])
    .then(([nave, ovni]) => {
        SPRITES.nave = nave
        SPRITES.ovni = ovni
        juego.particulas = []
        juego.textos = []
        juego.estado = 'inicio'
    })
    .catch((error) => {
        juego.estado = 'cargando'
        console.error(error)
    })
