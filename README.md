# Organiza Áudio

Mod em português para o Claude Code (aba Code do app ou terminal).

Quando você manda um áudio longo transcrito, com mais de 150 palavras, o mod pergunta se deve organizar antes de enviar. Se você aceitar:

1. Ele procura até 3 dúvidas reais: uma contradição no áudio ("quinta ou sexta… ou semana que vem") ou um dado que falta e mudaria o trabalho. Você responde com um clique.
2. Ele escreve um briefing em 4 partes: **O QUE FAZER · PARA QUÊ · REGRAS · PRONTO QUANDO**. Mantém todo nome, número, data e link do áudio, não inventa nada e, onde faltar informação, escreve "não sei: me pergunte".
3. Coloca o briefing na caixa de mensagem. Você confere, ajusta se quiser e aperta Enter.

Se escolher **Mandar assim**, vai o texto original. Mensagens curtas, comandos com `/` e briefings já organizados passam direto.

## Veja funcionando

Ilustração do fluxo com um áudio de exemplo (empresa fictícia): o mod oferece organizar, faz duas dúvidas de um clique (a data contraditória das fotos e um dado que faltava) e devolve o briefing em 4 partes na caixa de mensagem. Os textos dos botões e avisos são os mesmos do mod.

![Fluxo do Organiza Áudio: oferta, dúvidas e briefing](docs/images/gifs/fluxo.gif)

## Instalar

No Claude Code, mande no chat:

```
Instale este mod para mim: https://github.com/felipenunes07/organiza-audio
```

Ou no terminal:

```
claude plugin marketplace add felipenunes07/organiza-audio
claude plugin install organiza-audio@organiza-audio
```

Depois, abra um chat novo (ou rode `/reload-plugins`).

## Ligar e desligar

Digite `/organiza`.

## Testes

```
claude plugin test .
```

## Licença

MIT. Código da Playbook Lab.
