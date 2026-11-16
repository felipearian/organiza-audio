import type { EngineInterface, PromptSubmitInput, Register } from 'claude-code'

// Organiza Áudio (Playbook Lab)
// Quando você manda um áudio longo transcrito (ou um texto longo e solto), o mod pergunta
// se deve organizar antes de enviar. Se sim: tira até 3 dúvidas reais (lacuna ou contradição),
// escreve um briefing em 4 partes e coloca na caixa de mensagem para você conferir e mandar.

export const PARTES = ['O QUE FAZER', 'PARA QUÊ', 'REGRAS', 'PRONTO QUANDO'] as const
export const MIN_PALAVRAS = 150
const MAX_DUVIDAS = 3
const MODELO = 'sonnet'
const COMANDO = 'organiza'

const OFERTA = 'Isso parece um áudio longo. Organizar num briefing antes de mandar?'
const ORGANIZAR = 'Organizar'
const MANDAR = 'Mandar assim'
const PULOU = 'pulou, sem resposta'

const SISTEMA_BRIEFING = `Você transforma um áudio falado (transcrito) num briefing claro para um assistente de IA.

Responda só neste formato, sem introdução e sem bloco de código:

O QUE FAZER
<uma ou duas linhas: o que entregar ou fazer>

PARA QUÊ
<para quem é e para que vai ser usado>

REGRAS
- <limites, cuidados, o que evitar, fontes a usar>

PRONTO QUANDO
- <como saber que terminou e está certo>

Regras:
- Mantenha todo fato, nome, número, data, link, arquivo e ferramenta do áudio. Tire só enrolação e repetição.
- Não acrescente fato, número, nome ou exigência que não está no áudio.
- Se o áudio não diz nada sobre uma parte, escreva "não sei: me pergunte" nela.
- Se vierem <respostas>, trate cada uma como fala da pessoa e use na parte certa. Resposta pulada vira "não sei: me pergunte".
- Escreva na voz da pessoa (eu, nós), como se ela tivesse escrito.
- Português do Brasil, simples e curto. Linhas curtas e tópicos.
- Não use travessão.`

const SISTEMA_DUVIDAS = `Você lê um áudio falado (transcrito) antes de ele virar um briefing para um assistente de IA.
Procure só problemas reais: duas instruções que se contradizem, ou um dado essencial que falta e mudaria o trabalho (para quem é, prazo, formato, qual fonte usar).

Responda só JSON, sem texto e sem bloco de código, exatamente assim:
{"duvidas":[{"pergunta":"<pergunta curta terminando em ?>","opcoes":["<opção>","<opção>"]}]}

Regras:
- De 0 a 3 dúvidas. Se o áudio está claro, responda {"duvidas":[]}. Quanto menos, melhor.
- Nunca pergunte o que o áudio já responde, nem sobre estilo ou detalhe opcional.
- Numa contradição, cite os dois lados na pergunta e ofereça cada lado como opção.
- Cada dúvida tem 2 ou 3 opções curtas (1 a 5 palavras), tiradas do áudio quando der. Sem opção "Outro".
- Português do Brasil.`

export type Duvida = { pergunta: string; opcoes: string[] }
export type Resposta = { pergunta: string; resposta: string | null }

const contaPalavras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length

// Só o que a pessoa digitou ou ditou (no computador ou no celular).
const daPessoa = (e: PromptSubmitInput) => e.origin.kind === 'composer' || e.origin.kind === 'bridge'

export function pareceAudio(texto: string): boolean {
  const t = texto.trim()
  if (t.startsWith('/')) return false
  if (t.includes(PARTES[0])) return false
  return contaPalavras(t) >= MIN_PALAVRAS
}

const semCerca = (t: string) => t.trim().replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/, '').trim()
const semTravessao = (t: string) => t.replace(/\s*[—–]\s*/g, ', ')

export function limpaBriefing(bruto: string): string {
  const t = semTravessao(semCerca(bruto))
  const i = t.indexOf(PARTES[0])
  return i > 0 ? t.slice(i) : t
}

export const temAsQuatroPartes = (t: string) => PARTES.every(p => t.includes(p))

export function leDuvidas(bruto: string): Duvida[] {
  const t = semCerca(bruto)
  const a = t.indexOf('{')
  const b = t.lastIndexOf('}')
  if (a < 0 || b <= a) throw new Error('resposta sem JSON')
  const lista = (JSON.parse(t.slice(a, b + 1)) as { duvidas?: unknown }).duvidas
  if (!Array.isArray(lista)) throw new Error('JSON sem a lista de dúvidas')
  const saida: Duvida[] = []
  for (const item of lista) {
    if (saida.length >= MAX_DUVIDAS) break
    const { pergunta, opcoes } = (item ?? {}) as { pergunta?: unknown; opcoes?: unknown }
    if (typeof pergunta !== 'string' || !pergunta.trim() || !Array.isArray(opcoes)) continue
    const ops = [...new Set(opcoes.filter((o): o is string => typeof o === 'string').map(o => semTravessao(o.trim())))]
      .filter(o => o && !/^outros?$/i.test(o))
      .slice(0, 3)
    if (ops.length < 2) continue
    const p = semTravessao(pergunta.trim())
    saida.push({ pergunta: p.endsWith('?') ? p : `${p}?`, opcoes: ops })
  }
  return saida
}

export function pedidoDoBriefing(audio: string, respostas: Resposta[]): string {
  let p = `Aqui está o áudio. Transforme no briefing.\n\n<audio>\n${audio}\n</audio>`
  if (respostas.length) {
    const linhas = respostas.map(r => `P: ${r.pergunta}\nR: ${r.resposta ?? PULOU}`).join('\n\n')
    p += `\n\nAntes, fiz estas perguntas à pessoa. Use as respostas no briefing; a pulada vira "não sei: me pergunte".\n\n<respostas>\n${linhas}\n</respostas>`
  }
  return p
}

const motivo = (r: { reason?: string; error?: string }) =>
  r.reason === 'aborted' ? 'o modelo demorou demais' : r.error ? `o modelo falhou (${r.error})` : 'o modelo não respondeu'

async function procuraDuvidas($: EngineInterface, audio: string): Promise<Duvida[]> {
  try {
    const r = await $.model.complete({
      model: MODELO,
      system: SISTEMA_DUVIDAS,
      prompt: `Aqui está o áudio. Responda o JSON.\n\n<audio>\n${audio}\n</audio>`,
      maxTokens: 800,
      effort: 'low',
      timeoutMs: 45_000,
    })
    return r.isAnswered ? leDuvidas(r.text) : []
  } catch {
    return [] // sem dúvidas: segue direto para o briefing
  }
}

async function perguntaDuvidas($: EngineInterface, duvidas: Duvida[]): Promise<Resposta[]> {
  const respostas: Resposta[] = []
  for (const [i, d] of duvidas.entries()) {
    $.ui.status(`Organizando o áudio: dúvida ${i + 1} de ${duvidas.length}`)
    let resposta: string | null = null
    try {
      resposta = (await $.ui.ask(d.pergunta, { options: d.opcoes, header: `Dúvida ${i + 1}/${duvidas.length}` })).trim() || null
    } catch {
      resposta = null
    }
    respostas.push({ pergunta: d.pergunta, resposta })
  }
  return respostas
}

async function escreveBriefing($: EngineInterface, audio: string, respostas: Resposta[]): Promise<string> {
  const r = await $.model.complete({
    model: MODELO,
    system: SISTEMA_BRIEFING,
    prompt: pedidoDoBriefing(audio, respostas),
    maxTokens: 2000,
    effort: 'low',
    timeoutMs: 60_000,
  })
  if (!r.isAnswered) throw new Error(motivo(r as { reason?: string; error?: string }))
  const briefing = limpaBriefing(r.text)
  if (!temAsQuatroPartes(briefing)) throw new Error('o briefing veio sem as 4 partes')
  return briefing
}

const ligado = async ($: EngineInterface) => (await $.store.get('ligado').catch(() => undefined)) !== false

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await $.command.register({ name: COMANDO, description: 'Liga ou desliga o Organiza Áudio' })
    return r
  })

  on('command.run', { command: COMANDO }, async $ => {
    const agora = !(await ligado($))
    await $.store.set('ligado', agora)
    const texto = agora ? 'Organiza Áudio ligado.' : 'Organiza Áudio desligado.'
    $.ui.toast(texto)
    return { text: texto }
  })

  on('prompt.submit', async ($, e, next) => {
    if (!daPessoa(e) || !pareceAudio(e.text) || !(await ligado($))) return next(e)

    let escolha = ''
    try {
      escolha = await $.ui.ask(OFERTA, { options: [ORGANIZAR, MANDAR], header: 'Áudio longo' })
    } catch {
      return next(e) // fechou a pergunta: manda como está
    }
    if (escolha !== ORGANIZAR) return next(e)

    let briefing = ''
    try {
      $.ui.status('Organizando o áudio: procurando dúvidas')
      const respostas = await perguntaDuvidas($, await procuraDuvidas($, e.text))
      $.ui.status('Organizando o áudio: escrevendo o briefing')
      briefing = await escreveBriefing($, e.text, respostas)
    } catch (err) {
      $.ui.status(undefined)
      $.ui.toast(`Não deu para organizar (${err instanceof Error ? err.message : String(err)}). Mandei como estava.`)
      return next(e)
    }
    $.ui.status(undefined)

    const preenchido = await $.prompt.fill({ text: briefing, mode: 'replace' }).catch(() => null)
    if (!preenchido?.isFilled) {
      $.ui.toast('A caixa de mensagem não aceitou o briefing. Mandei como estava.')
      return next(e)
    }
    $.ui.toast('Organizado. Confira o briefing e aperte Enter.')
    return { drop: 'organizado num briefing' }
  })
}
