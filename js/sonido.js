'use strict'

/*
 * Efectos de sonido generados con Web Audio: no hace falta ningún archivo de audio.
 * El navegador solo deja reproducir sonido después de una interacción, por eso
 * iniciar() se llama al pulsar la primera tecla o tocar la pantalla.
 */
class Sonido {
    constructor() {
        this.ctx = null
        this.activo = leer('invasores.sonido') !== 'no'
    }

    iniciar() {
        if (!this.ctx) {
            const Contexto = window.AudioContext || window.webkitAudioContext
            if (!Contexto) return
            this.ctx = new Contexto()
            this.salida = this.ctx.createGain()
            this.salida.gain.value = 0.35
            this.salida.connect(this.ctx.destination)
        }
        if (this.ctx.state === 'suspended') this.ctx.resume()
    }

    alternar() {
        this.activo = !this.activo
        guardar('invasores.sonido', this.activo ? 'si' : 'no')
        return this.activo
    }

    // Un tono que cambia de frecuencia (f1 → f2) y se apaga en "duracion" segundos.
    tono(f1, f2, duracion, tipo = 'square', volumen = 0.2, retraso = 0) {
        if (!this.activo || !this.ctx) return
        const t = this.ctx.currentTime + retraso
        const osc = this.ctx.createOscillator()
        const vol = this.ctx.createGain()
        osc.type = tipo
        osc.frequency.setValueAtTime(f1, t)
        osc.frequency.exponentialRampToValueAtTime(f2, t + duracion)
        vol.gain.setValueAtTime(volumen, t)
        vol.gain.exponentialRampToValueAtTime(0.001, t + duracion)
        osc.connect(vol).connect(this.salida)
        osc.start(t)
        osc.stop(t + duracion + 0.02)
    }

    // Ruido blanco filtrado: sirve para explosiones.
    ruido(duracion, volumen = 0.4, frecuencia = 1500) {
        if (!this.activo || !this.ctx) return
        if (!this.bufferRuido) {
            const muestras = this.ctx.sampleRate
            this.bufferRuido = this.ctx.createBuffer(1, muestras, muestras)
            const datos = this.bufferRuido.getChannelData(0)
            for (let i = 0; i < muestras; i++) datos[i] = Math.random() * 2 - 1
        }
        const t = this.ctx.currentTime
        const fuente = this.ctx.createBufferSource()
        const filtro = this.ctx.createBiquadFilter()
        const vol = this.ctx.createGain()
        fuente.buffer = this.bufferRuido
        filtro.type = 'lowpass'
        filtro.frequency.setValueAtTime(frecuencia, t)
        filtro.frequency.exponentialRampToValueAtTime(80, t + duracion)
        vol.gain.setValueAtTime(volumen, t)
        vol.gain.exponentialRampToValueAtTime(0.001, t + duracion)
        fuente.connect(filtro).connect(vol).connect(this.salida)
        fuente.start(t)
        fuente.stop(t + duracion)
    }

    disparo() { this.tono(900, 200, 0.12, 'square', 0.12) }
    disparoEnemigo() { this.tono(260, 120, 0.12, 'triangle', 0.08) }
    explosion() { this.ruido(0.3, 0.3, 2000); this.tono(200, 50, 0.25, 'sawtooth', 0.08) }
    golpe() { this.ruido(0.7, 0.5, 1000); this.tono(320, 30, 0.7, 'sawtooth', 0.2) }
    escudo() { this.tono(500, 1400, 0.18, 'triangle', 0.2) }

    capsula() {
        ;[523, 659, 784, 1046].forEach((f, i) => this.tono(f, f, 0.1, 'triangle', 0.18, i * 0.06))
    }

    oleada() {
        ;[392, 523, 659, 784].forEach((f, i) => this.tono(f, f * 1.01, 0.16, 'square', 0.1, i * 0.1))
    }

    fin() {
        ;[440, 370, 311, 220].forEach((f, i) => this.tono(f, f * 0.97, 0.35, 'square', 0.12, i * 0.22))
    }
}

// localStorage puede fallar (modo privado, archivo local en algunos navegadores): se ignora el error.
function leer(clave) {
    try { return localStorage.getItem(clave) } catch { return null }
}

function guardar(clave, valor) {
    try { localStorage.setItem(clave, valor) } catch { /* sin almacenamiento */ }
}
