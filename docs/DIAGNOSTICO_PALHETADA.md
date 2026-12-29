# PraticLab · Como associar a palhetada à nota da pista

**23/12/2026 · Ensaio de engenharia em bancada.** A [diretriz de produto](DIRECAO_PRATICLAB.md) pede que o aluno possa confiar na correção. Este módulo analisa decisões em memória. A tela, a entrada de áudio e o placar da aplicação continuam inalterados.

## O caso que motivou a mudança

Na [contraprova original](https://github.com/ude-ctrl/mosaic-tone-lab/blob/d40bddc3873ce82aed131c5a59c65de8bde3adcc/braco-livre/REV-001/contraprova-ei.cjs), o detector acertava o Lá2 e a aplicação atribuía erro ao Dó3. O ensaio controlado repetido a 48 kHz com a troca manual do alvo mostrou a seguinte sequência.

| Tempo da simulação | Observação |
| --- | --- |
| 200 ms | Última leitura silenciosa. |
| 210 ms | Primeiro bloco com sinal. A bancada iniciou o estímulo em 200 ms. |
| 232 ms | A pista simulada muda para Dó3 após 11.136 quadros de áudio. |
| 260 ms | Confirmação do Lá2, MIDI 45. A troca ocorreu 28 ms antes. |

O [teste](../src/practice/review.test.ts) reproduz os tempos e os estados observados. Ele acrescenta uma segunda palhetada sintética por meio de metadados para confirmar que o Dó3 continua disponível. O módulo associa as duas notas corretamente. Um início que abrange a troca produz uma resposta inconclusiva mesmo quando a altura favorece um dos alvos.

## Como usar na próxima etapa

1. Para uma passagem finita, usar um relógio comum em quadros de áudio inteiros. Cada ocorrência tem identificador único. Recriar os dois módulos com nova geração ao pausar, saltar, trocar o andamento ou reconectar a fonte. Descartar a instância antiga.
2. [createIsolatedNotes](../src/practice/isolatedNotes.ts) recebe blocos contíguos, cada um com estado do sinal e altura MIDI confirmada ou nula. O primeiro bloco ativo após silêncio suficiente delimita o início observado. A confirmação pode chegar depois. Uma nota sustentada só origina nova tentativa após o retorno ao silêncio. Interrupção, perda de blocos e expiração do prazo deixam um motivo no registro quando há uma tentativa pendente.
3. [createReview](../src/practice/review.ts) compara o intervalo possível do início com cada janela, incluindo o começo e excluindo o fim. Só então compara a altura absoluta, incluindo a oitava. Cada tentativa finalizada tem um ID único por geração. Para MIDI ou outra fonte, usar um adaptador próprio que converta o tempo para a mesma referência antes da avaliação.
4. Guardar o resultado apenas na sessão. A tela futura poderá usar `match` e `different-pitch` como avaliações musicais. Sinal incerto, atraso sem altura, repetição, geração anterior, dados inválidos ou execução fora da janela não devem gerar penalidade. A análise aceita correções com outra palhetada. A regra de pontos por alvo fica fora desta etapa.

## Reprodução e limites

Com Node 24, executar na raiz do projeto.

```sh
npm ci
npm run lint
npm test
npm run build
```

- Base de direção em `e8d317d` com 23 testes. A nova bateria acrescentou 29, totalizando 52 aprovados. A varredura de fronteira incluiu 16.938 combinações de posição e atraso, em 44,1, 48 e 96 kHz.
- Em uma cópia de teste, a inclusão dos quatro arquivos TypeScript do [PR nº 1](https://github.com/ude-ctrl/Pratic-Lab/pull/1) em `7a26b8d` produziu 160 testes aprovados. Não houve integração de branches. Nas duas execuções, lint e build passaram e os três arquivos gerados permaneceram idênticos à base.
- O silêncio de 20 ms e o prazo de 100 ms são parâmetros do ensaio de 48 kHz. Ainda faltam dados para calibrar uma interface real. O adaptador pressupõe sinal isolado e altura já estimada. Pode omitir repetições rápidas sem silêncio ou separar indevidamente uma nota que caia abaixo do limiar.
- A próxima prova deve comparar o instante observado com a palhetada real, medir a incerteza da captura e incluir a latência da rota. Uma medida de volume calculada em janela móvel pode incluir amostras de blocos anteriores. Marcar como incerto qualquer início sem limite confiável. Medir silêncio, guia isolada, sustentação, nova palhetada e troca de alvo na MOSAIC por USB antes de usar a avaliação no treino.
