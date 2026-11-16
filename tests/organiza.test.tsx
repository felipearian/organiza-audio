import { expect, test } from 'claude-code/testing'

const BRIEFING = `O QUE FAZER
Escrever o e-mail de follow-up da proposta de automação.

PARA QUÊ
Para o cliente que não respondeu a proposta há 1 semana.

REGRAS
- Não citar preço.
- Curto, até 90 palavras.

PRONTO QUANDO
- Eu leio o rascunho antes de enviar.`

const frase =
  'então preciso de um e-mail pra aquele cliente da proposta de automação que sumiu faz uma semana e não fala de preço tá quer dizer pode falar se ele perguntar mas acho melhor não e manda curto tipo umas noventa palavras ou menos e me mostra antes de mandar porque eu quero revisar com calma'
const audio = `${frase} ${frase} ${frase}`.split(/\s+/).slice(0, 170).join(' ')

type Solto = (evento: string, filtro: object, hook: (_$: unknown, e: { questions: { question: string }[] }) => Promise<unknown>) => void

for (const surface of ['desktop', 'terminal'] as const) {
  test(`organiza um áudio longo e respeita "Mandar assim" (${surface})`, { timeoutMs: 30000 }, async ($, on) => {
    const store: Record<string, unknown> = {}
    let escolha = 'Organizar'
    let perguntas: string[] = []
    let chamadas = 0
    let falha = false
    let duvidas = '{"duvidas":[{"pergunta":"Pode citar preço se ele perguntar?","opcoes":["Pode","Não cita"]}]}'
    const caixa: string[] = []
    const enviados: string[] = []

    on('session.start', async ($, e) => ({ cwd: e.cwd }) as never)
    on('command.register', async () => ({ value: undefined }) as never)
    on('store.get', async ($, e) => ({ value: store[(e as { key: string }).key] }) as never)
    on('store.set', async ($, e) => {
      const { key, value } = e as { key: string; value: unknown }
      store[key] = value
      return { value: undefined } as never
    })
    on('ui.toast', async () => ({ value: undefined }) as never)
    on('ui.status', async () => ({ value: undefined }) as never)
    ;(on as unknown as Solto)('tool.call', { tool: 'AskUserQuestion' }, async (_$, e) => {
      const q = e.questions[0]?.question ?? ''
      perguntas.push(q)
      const r = q.startsWith('Isso parece') ? escolha : 'Não cita'
      return { result: { questions: e.questions, answers: { [q]: r } } }
    })
    on('model.complete', async ($, e) => {
      chamadas += 1
      if (falha) return { value: { isAnswered: false, reason: 'api-error', status: 529, error: 'overloaded', usage: {} } } as never
      const ehDuvida = (e.system ?? '').includes('Responda só JSON')
      return { value: { isAnswered: true, text: ehDuvida ? duvidas : BRIEFING, usage: {} } } as never
    })
    on('prompt.fill', async ($, e) => {
      caixa.push((e as { text: string }).text)
      return { isFilled: true } as never
    })
    on('prompt.submit', async ($, e) => {
      enviados.push(e.text)
      return { text: e.text }
    })

    await $.session.start({ source: 'startup', cwd: '/tmp', surface, isInteractive: true } as never)
    const pessoa = { kind: 'composer' } as const

    // 1. Áudio de 170 palavras + Organizar: 1 dúvida, briefing na caixa, nada enviado.
    const r1 = await $.prompt.submit({ text: audio, origin: pessoa, wait: false } as never)
    expect(perguntas.length, 'oferta + 1 dúvida').toBe(2)
    expect(perguntas[1], 'dúvida em português').toBe('Pode citar preço se ele perguntar?')
    expect(chamadas, 'dúvidas + briefing').toBe(2)
    expect((r1 as { drop?: string }).drop, 'original segurado').toBe('organizado num briefing')
    expect(enviados.length, 'nada enviado').toBe(0)
    for (const p of ['O QUE FAZER', 'PARA QUÊ', 'REGRAS', 'PRONTO QUANDO']) expect(caixa[0] ?? '', `tem ${p}`).toContain(p)

    // 2. Mandar assim: vai o texto original.
    escolha = 'Mandar assim'
    perguntas = []
    await $.prompt.submit({ text: audio, origin: pessoa, wait: false } as never)
    expect(perguntas.length, 'só a oferta').toBe(1)
    expect(enviados[0], 'original intacto').toBe(audio)

    // 3. Texto curto, briefing já pronto e mensagem que não é da pessoa: nem pergunta.
    perguntas = []
    const curto = audio.split(' ').slice(0, 30).join(' ')
    await $.prompt.submit({ text: curto, origin: pessoa, wait: false } as never)
    await $.prompt.submit({ text: `O QUE FAZER\n${audio}`, origin: pessoa, wait: false } as never)
    await $.prompt.submit({ text: audio, origin: { kind: 'task-notification' }, wait: false } as never)
    expect(perguntas.length, 'nenhuma oferta').toBe(0)

    // 4. Áudio claro: zero dúvidas, direto para o briefing.
    escolha = 'Organizar'
    duvidas = '{"duvidas":[]}'
    chamadas = 0
    await $.prompt.submit({ text: audio, origin: pessoa, wait: false } as never)
    expect(perguntas.length, 'só a oferta, sem dúvida').toBe(1)
    expect(caixa.length, 'segundo briefing').toBe(2)

    // 5. Modelo fora do ar: manda o original.
    falha = true
    const antes = enviados.length
    await $.prompt.submit({ text: audio, origin: pessoa, wait: false } as never)
    expect(enviados.length, 'original enviado depois da falha').toBe(antes + 1)
  })

  test(`/organiza desliga e liga (${surface})`, { timeoutMs: 30000 }, async ($, on) => {
    const store: Record<string, unknown> = {}
    let ofertas = 0
    on('session.start', async ($, e) => ({ cwd: e.cwd }) as never)
    on('command.register', async () => ({ value: undefined }) as never)
    on('store.get', async ($, e) => ({ value: store[(e as { key: string }).key] }) as never)
    on('store.set', async ($, e) => {
      const { key, value } = e as { key: string; value: unknown }
      store[key] = value
      return { value: undefined } as never
    })
    on('ui.toast', async () => ({ value: undefined }) as never)
    ;(on as unknown as Solto)('tool.call', { tool: 'AskUserQuestion' }, async (_$, e) => {
      ofertas += 1
      const q = e.questions[0]?.question ?? ''
      return { result: { questions: e.questions, answers: { [q]: 'Mandar assim' } } }
    })
    on('prompt.submit', async ($, e) => ({ text: e.text }))

    await $.session.start({ source: 'startup', cwd: '/tmp', surface, isInteractive: true } as never)
    await $.command.run({ command: 'organiza', args: '' } as never)
    await $.prompt.submit({ text: audio, origin: { kind: 'composer' }, wait: false } as never)
    expect(ofertas, 'desligado: sem oferta').toBe(0)
    await $.command.run({ command: 'organiza', args: '' } as never)
    await $.prompt.submit({ text: audio, origin: { kind: 'composer' }, wait: false } as never)
    expect(ofertas, 'ligado de novo: oferta').toBe(1)
  })
}
