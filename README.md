# Organiza Áudio

Mod em português para o Claude Code (aba Code do app ou terminal). Quando você manda um áudio longo transcrito, ele
oferece transformar o texto num briefing em 4 partes antes de enviar.

![Organiza Áudio: o briefing em 4 partes já na caixa de mensagem](docs/images/hero.png)

![TypeScript](https://img.shields.io/badge/TypeScript-mod-3178C6?logo=typescript&logoColor=white)
![Claude Code](https://img.shields.io/badge/Claude%20Code-plugin-D97757)
![Idioma](https://img.shields.io/badge/idioma-pt--BR-009C3B)
![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)

## O que faz

Quando você manda um áudio longo transcrito, com 150 palavras ou mais, o mod pergunta se deve organizar antes de
enviar. Se você aceitar:

1. Ele procura até 3 dúvidas reais: uma contradição no áudio ("quinta ou sexta… ou semana que vem") ou um dado que
   falta e mudaria o trabalho. Você responde com um clique.
2. Ele escreve um briefing em 4 partes: **O QUE FAZER · PARA QUÊ · REGRAS · PRONTO QUANDO**. Mantém todo nome, número,
   data e link do áudio, não inventa nada e, onde faltar informação, escreve "não sei: me pergunte".
3. Coloca o briefing na caixa de mensagem. Você confere, ajusta se quiser e aperta Enter.

Se escolher **Mandar assim**, vai o texto original. Mensagens curtas, comandos com `/` e briefings já organizados
passam direto. Se o modelo falhar ou demorar, o mod avisa e manda o texto como estava.

![Os 3 passos: oferta de organizar, dúvida com opções e briefing pronto](docs/images/fluxo.png)

As imagens são ilustrações montadas com os textos reais do mod (perguntas, botões e avisos de `hooks/register.tsx`) e o
exemplo de áudio e briefing usado em `tests/organiza.test.tsx`. Não são prints da tela do Claude Code.

## Como funciona

```mermaid
flowchart TD
    A[Você envia a mensagem] --> B{Digitada ou ditada por você,<br/>150+ palavras, sem / e<br/>sem O QUE FAZER?}
    B -- não --> Z[Envia como está]
    B -- sim --> C{Organizar num briefing<br/>antes de mandar?}
    C -- Mandar assim --> Z
    C -- Organizar --> D[Sonnet procura até 3 dúvidas<br/>contradição ou dado que falta]
    D --> E[Você responde cada dúvida<br/>com um clique ou pula]
    E --> F[Sonnet escreve o briefing<br/>O QUE FAZER · PARA QUÊ · REGRAS · PRONTO QUANDO]
    F --> G{Veio com as 4 partes?}
    G -- não --> Z
    G -- sim --> H[Briefing na caixa de mensagem<br/>você confere e aperta Enter]
```

Tudo fica em `hooks/register.tsx`, que se pendura em três eventos do Claude Code:

| Evento | O que o mod faz |
| --- | --- |
| `session.start` | Registra o comando `/organiza` |
| `command.run` | Liga ou desliga o mod e guarda a escolha |
| `prompt.submit` | Detecta o áudio longo, faz as perguntas, escreve o briefing e preenche a caixa de mensagem |

## Veja funcionando

Ilustração do fluxo com um áudio de exemplo (empresa fictícia): o mod oferece organizar, faz duas dúvidas de um clique (a data contraditória das fotos e um dado que faltava) e devolve o briefing em 4 partes na caixa de mensagem. Os textos dos botões e avisos são os mesmos do mod.

![Fluxo do Organiza Áudio: oferta, dúvidas e briefing](docs/images/gifs/fluxo.gif)

## Instalar

No Claude Code, mande no chat:

```
Instale este mod para mim: https://github.com/felipearian/organiza-audio
```

Ou no terminal:

```
claude plugin marketplace add felipearian/organiza-audio
claude plugin install organiza-audio@organiza-audio
```

Depois, abra um chat novo (ou rode `/reload-plugins`).

![Comandos de instalação no terminal e o /organiza para ligar e desligar](docs/images/instalar.png)

## Ligar e desligar

Digite `/organiza`. O mod começa ligado; cada vez que você roda o comando, ele alterna e mostra "Organiza Áudio
ligado." ou "Organiza Áudio desligado.".

## Estrutura

```
.claude-plugin/plugin.json       nome, versão e descrição do mod
.claude-plugin/marketplace.json  marketplace de um plugin só, para instalar pelo GitHub
hooks/hooks.json                 aponta para o módulo de hooks
hooks/register.tsx               toda a lógica: detecção, dúvidas, briefing, /organiza
tests/organiza.test.tsx          testes no desktop e no terminal, com o modelo simulado
```

## Testes

```
claude plugin test .
```

Os testes rodam o fluxo inteiro nas duas superfícies (app e terminal) com respostas simuladas do modelo: organizar,
"Mandar assim", falha do modelo e o liga/desliga.

## Licença

MIT. Código da Playbook Lab.
