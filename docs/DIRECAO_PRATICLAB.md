# PraticLab · Direção de produto e engenharia

**Decisão de 23/12/2026** · O PraticLab recebe 100% do esforço de desenvolvimento. A equipe passa a registrar código, decisões, testes e resultados consolidados em `ude-ctrl/Pratic-Lab`. Esta orientação substitui a proposta anterior de unificação e as instruções de destino do projeto Braço Livre.

## O que o guitarrista deve conseguir fazer

- **Aprender** um conceito, ouvir o exemplo e localizar as notas no braço.
- **Evoluir** ao praticar escalas, campo harmônico e trechos de tablatura, com repetição e velocidade ajustável.
- **Divertir-se** acompanhando a pista de notas e recebendo uma resposta visual justa. Os desafios com pontuação continuam para uma etapa posterior.

Estudo e Praticar compartilham o contexto musical. O treino manual deve continuar disponível sem microfone, MIDI ou pedaleira. A MOSAIC via USB é uma das interfaces de teste. Catálogo, presets, seleção de timbres e integração entre produtos saem do escopo.

## Por que este repositório

A [base examinada](https://github.com/ude-ctrl/Pratic-Lab/tree/875978b60dfdc5ef29670427a0cb557ca2629068) já separa interface, áudio e regras musicais. A [lição de intervalos](F1_INTERVALOS.md) conecta Estudo e Praticar. O [PR nº 1](https://github.com/ude-ctrl/Pratic-Lab/pull/1) traz notas, grafia e intervalos para revisão. Preservar o trabalho das duas frentes.

O empacotamento do protótipo anterior copiava estilos e dados de catálogo de outro produto. Para manter o PraticLab independente, aproveitar a experiência da pista, os casos musicais e as [contraprovas da REV-001](https://github.com/ude-ctrl/mosaic-tone-lab/tree/d40bddc3873ce82aed131c5a59c65de8bde3adcc/braco-livre/REV-001) como referências históricas. O aplicativo e seus testes devem funcionar a partir deste repositório. A pista, o Tirador de Solo e a captura experimental ainda precisam de integração específica aqui.

## Primeira investigação · Uma palhetada por vez

O aluno toca um Lá e a pista avança para Dó antes da confirmação do som. No protótipo experimental, o Lá reconhecido corretamente consumiu a tentativa de Dó. É possível reproduzir esse erro com uma troca simulada. A causa das notas inesperadas no instrumento físico segue em aberto.

1. **EI-01 · Engenharia** — Reproduzir a troca de alvo com um relógio controlado. Registrar separadamente o instante estimado da palhetada e o instante de confirmação. Avaliar em paralelo, sem alterar o placar.
2. **SD-01 · Áudio** — Distinguir silêncio, ruído, nota sustentada, variação de volume e nova palhetada. Testar a guia isolada e depois a guitarra limpa por USB. Separar evidências simuladas e físicas. MIDI entra como fonte independente.
3. **TM-01 · Teoria e aprendizagem** — Conferir altura e oitava do exercício. Na F1, posição zero na sexta corda é Mi2, MIDI 40. No núcleo proposto na F2, classe zero é Dó. Testar essa conversão antes de comparar uma execução com o alvo. Aceitar posições equivalentes quando a tarefa avaliar apenas altura.
4. **DE-01 · Direção** — Conferir os resultados por tentativa antes de liberar pontuação. Preservar o [roadmap pedagógico](ROADMAP_MVP.md) e registrar experimentos separadamente.

**Critério de saída.** Uma palhetada válida gera uma decisão. Sustentar a nota não gera outra. O Lá iniciado dentro da janela correta mantém o Dó disponível mesmo quando a confirmação demora. Se o instante for incerto, o aluno pode repetir sem penalidade. A pista e a mensagem de correção usam a mesma decisão.

Na bancada física, conferir 30 segundos de silêncio, três voltas de guia sem guitarra e cinco palhetadas por corda solta. Exigir zero tentativas sem execução e conferir individualmente as 30 palhetadas, inclusive omissões e duplicações. Manter o diagnóstico na sessão e preservar a privacidade do áudio.

## Continuidade

Seguir o [protocolo de desenvolvimento](PROTOCOLO_DE_DESENVOLVIMENTO.md). Antes de uma publicação, revisar o nome provisório na interface e o caminho do Vite, conferir a navegação em computador e celular e validar a saída de áudio separadamente da entrada. Esta decisão registra a direção do trabalho e preserva a aplicação existente.

[Ensaio de engenharia · Como associar a palhetada à nota da pista](DIAGNOSTICO_PALHETADA.md)

[Captura de guitarra · Evidências de bancada e limites do reconhecimento](CAPTURA_GUITARRA.md)

[Central de diagnóstico · Calibração e ensaio com a guitarra](CENTRAL_DIAGNOSTICO.md)
