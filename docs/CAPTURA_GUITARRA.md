# PraticLab · Captura de guitarra e identificação de notas isoladas

**24/12/2026 · Resultado de bancada.** A identificação monofônica já fornece dados para o [diagnóstico de palhetadas](DIAGNOSTICO_PALHETADA.md). A validação física continua pendente. A aplicação publicada, a lição e o placar permanecem intactos.

## Decisão

Prosseguir com o diagnóstico privado, começando pelos contextos de 44,1 e 48 kHz. Repetir o ensaio de continuidade com sessões longas e carga de interface. Em 96 kHz houve interrupções no Chromium automatizado. Nenhuma taxa tem aprovação para avaliar um músico real. O teste não determina a causa das notas inesperadas relatadas na MOSAIC.

## O que foi medido

| Caso controlado | Resultado |
| --- | --- |
| 220 Hz junto com 329,63 Hz ou 330 Hz | A estimativa de Lá2 sem energia suficiente na fundamental foi recusada. |
| 110 e 112 Hz em conjunto, ou 110 Hz com volume oscilante | Uma confirmação de ataque em cada caso. A versão inicial da bancada chegou a duplicar o primeiro caso a 44,1 kHz. |
| Nota seguida de ruído | Nenhuma altura confirmada nos 80 blocos finais. |
| Duas emissões separadas por 25 ou 100 ms de silêncio | Duas confirmações nos casos testados. |
| Interferência que aparecia como Lá4 após redução da taxa | A verificação da fundamental nas amostras originais rejeitou a leitura nas três taxas. |
| Repouso de 30 segundos com ruído abaixo do limiar | Zero ataques em cada uma das três taxas. |
| Alturas MIDI 40 a 86, dois perfis de harmônicos em três taxas | 282 casos numéricos, uma confirmação na oitava esperada em cada caso. |
| Lacuna injetada durante um ataque | A altura ficou inconclusiva. O sistema aguardou repouso e aceitou a próxima palhetada. |

São vetores numéricos em memória. Eles exercitam hipóteses específicas e não representam uma taxa de acerto em guitarras reais. Uma nota isolada com a fundamental fraca pode ser recusada. Uma guia que volte sozinha pela entrada ainda pode parecer uma execução válida.

## Navegador e continuidade

Chromium 158.0.8127.0 automatizado, com dois canais de valores constantes, sem microfone. O canal 0 representa repouso, o 1 representa saturação e o 2 deve ser recusado por não existir. O ensaio verifica separação dos canais, tratamento de lacunas e interrupção dos eventos após cancelamento. As contagens abaixo se referem à rodada completa de 48 aberturas, com 150 ms de intervalo entre chamadas.

| Taxa do contexto | Desenvolvimento, contínuas | Pacote de ensaio, contínuas | Ocorrências |
| --- | --- | --- | --- |
| 44,1 kHz | 8/8 | 8/8 | Nenhuma nessa rodada |
| 48 kHz | 8/8 | 8/8 | Nenhuma nessa rodada |
| 96 kHz | 7/8 | 6/8 | Uma interrupção por atraso e duas sessões com lacunas simultâneas de 544 quadros nos dois canais |

Total de **45/48 contínuas**. Duas sessões com lacunas reportaram sinal inválido sem nota e voltaram a entregar blocos. A sessão com atraso excessivo parou antes de concluir o teste. Em uma série anterior de aberturas consecutivas, também houve lacuna a 44,1 kHz e interrupção por atraso a 48 kHz. Esses resultados são de sessões curtas em ambiente virtualizado. Ainda não há dados para atribuir as falhas ao navegador, à carga do ambiente ou à implementação. A separação dos canais não comprova estabilidade de captura.

## Fluxo e limites de engenharia

1. [openInstrument](../src/audio/input/openInstrument.ts) recebe o dispositivo escolhido, o canal e um contexto de áudio em execução após ação explícita do usuário. Solicita somente áudio, com processamento de voz desativado. Recusa processamento ativo declarado pelo navegador. Se as configurações forem desconhecidas, a rota permanece sem verificação. O consumidor deve manter o uso em diagnóstico e encerrar a sessão ao sair da tela.
2. [connectProbe](../src/audio/input/connectProbe.ts) conecta o [processador de entrada](../src/audio/input/channel.worklet.ts) sem devolver o sinal à saída. Cada bloco traz a posição no relógio do contexto. Fila acima de 150 ms, falha de canal ou suspensão do relógio encerram a conexão. O módulo não envia amostras pela rede nem grava áudio. A aplicação deve cancelar a sessão ao mudar de dispositivo.
3. [guitarProbe](../src/audio/input/guitarProbe.ts) examina blocos de cerca de 5 ms. Mede nível sem componente contínua, separa saturação e lacunas e usa limiares distintos para entrada e saída. A análise de altura é feita fora do processador de captura. A carga da interface continua sendo um risco a medir.
4. [pitch](../src/audio/input/pitch.ts) procura periodicidade e verifica se a fundamental proposta está presente nas amostras originais. O alvo da pista fica fora do detector. Uma janela de nove blocos e três estimativas consecutivas compatíveis exigem cerca de 55 ms de sinal ideal. Isso não mede a latência total do equipamento.
5. O avaliador recebe a estimativa de início e o instante de confirmação. A passagem pelo limiar pode ocorrer depois da palhetada física. Falta calibrar essa diferença. Duas palhetadas sem repouso, ligados, acordes e técnicas expressivas ficam fora do aceite.

## Reprodução

Usar Node 24 na raiz do repositório. Executar `npm ci`, `npm run lint`, `npm test` e `npm run build`. A bateria desta branch teve 109 testes aprovados. Outra cópia, com os quatro arquivos TypeScript do [PR nº 1](https://github.com/ude-ctrl/Pratic-Lab/pull/1) na revisão `7a26b8d`, teve 217 aprovados. Os dois resultados se sobrepõem. Os três arquivos do site gerado mantiveram o mesmo conteúdo da base anterior.

Para verificar o navegador, rodar `npm run dev` e chamar [checkCapture](../src/audio/input/browserCheck.ts) em ambiente local após um gesto do usuário. No console, o trecho abaixo permite iniciar uma verificação ao clicar na página. Repetir em 44100, 48000 e 96000. Verificar separadamente o campo `continuous`, a lista de lacunas e qualquer exceção. O aviso esperado `channel-2` confirma a rejeição do terceiro canal.

```js
const { checkCapture } = await import(new URL('src/audio/input/browserCheck.ts', document.baseURI).href)
document.addEventListener('click', () => checkCapture(48000).then(console.log).catch(console.error), { once: true })
```

Na rodada empacotada, o mesmo arquivo foi incluído como entrada de teste adicional no Vite com preservação das exportações. A compilação normal do site não inclui esse ensaio.

## Próximo aceite

Em bancada privada, conferir a rota, o canal, o processamento de voz e o retorno da guia, com e sem carga visual. Registrar localmente lacunas, atrasos e perdas por tentativa. Usar MOSAIC por USB, som limpo, fones, 30 s em repouso, três voltas só da guia e cinco ataques por corda solta. Comparar cada ataque real com cada confirmação. Separar omissões, duplicações, erros de oitava e casos inconclusivos. Manter a avaliação bloqueada se a guia pontuar sozinha ou a captura perder continuidade.
