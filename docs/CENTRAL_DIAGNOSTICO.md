# PraticLab · Central de diagnóstico de áudio

**24/12/2026 · Branch de desenvolvimento.** A central conecta o [módulo de captura](CAPTURA_GUITARRA.md) a uma tela de diagnóstico dentro de Praticar. A homologação com a MOSAIC e a publicação continuam pendentes. Nenhuma leitura altera o placar.

## Como testar a guitarra

1. Em **Praticar**, selecione **Diagnóstico de áudio**. A tela mantém o tom e o intervalo na volta ao treino. A lição deixa de tocar ao sair dela.
2. Conecte a guitarra e a interface. Use timbre limpo, fones e uma corda por vez. Desligue a guia e o Loopback da interface.
3. Selecione **Listar entradas**. Quando o navegador oculta os dispositivos, a central solicita acesso temporário ao microfone para obter os nomes e encerra esse acesso. Confira a interface escolhida antes de conectar.
4. Selecione o canal que recebe a guitarra e clique em **Conectar guitarra**. Se o medidor não responder, confira o ganho, desconecte e experimente o outro canal quando houver duas entradas.
5. Abafe as cordas e selecione **Calibrar ruído**. Aguarde três segundos sem tocar. Se o aplicativo detectar nota, saturação, falha na captura ou ruído excessivo, corrija a condição e tente de novo. Uma nova calibração zera as contagens.
6. Toque a quinta corda solta em afinação padrão. Espere Lá2 próximo de 110 Hz. Sustente e abafe. A nota atual deve desaparecer e a última nota deve continuar registrada. Palhete outra vez e observe a contagem.
7. Use **Desconectar** ao terminar. Sair da página, ocultar a aba ou perder o dispositivo encerra a captura. Não há reconexão automática, envio de áudio ou persistência dos dados da sessão.

## O que a tela mede

- O medidor mostra o nível de entrada em dBFS. O traço vertical identifica o limiar de detecção. Silêncio digital pode aparecer como −∞ dBFS, inclusive em um canal sem guitarra.
- A nota atual usa somente alturas confirmadas. Os hertz são estimados a partir da altura e do desvio em cents, tendo Lá4 a 440 Hz como referência. O tempo estável mede a persistência da leitura da mesma nota. Ele não indica a latência da interface.
- A última nota e o contador de palhetadas consideram ataques com altura confirmada. Uma tentativa interrompida sem altura conta como inconclusiva. Blocos saturados e lacunas têm contagens próprias.
- A taxa de análise é a do relógio do navegador. Quando a taxa informada pelo dispositivo é diferente, a tela mostra as duas. Processamento de voz desconhecido gera aviso. Processamento de voz declarado ativo impede a abertura daquela rota.

## Critérios de bancada

O limiar inicial é 0,005 em amplitude normalizada. A [calibração](../src/features/diagnostics/measurements.ts) usa três segundos do relógio de áudio, mede o percentil 95 do nível dos blocos e aplica 3,5 vezes esse valor, com piso de 0,0015. Rejeita percentil acima de 0,02 ou bloco com nível acima de 0,08. São parâmetros experimentais. A mudança de limiar recria a janela de detecção sem reabrir o dispositivo. Falha de calibração restaura o limiar inicial.

O caminho de diagnóstico é carregado sob demanda em `#/praticar/diagnostico`. A atualização periódica da tela ocorre em aproximadamente 16 Hz, com atualizações adicionais para ataques e lacunas. Uma verificação a cada 500 ms encerra a captura se os blocos pararem de chegar por mais de 1,5 s.

## Evidências e pendências

- Na raiz do projeto, com Node 24, executar `npm ci`, `npm run lint`, `npm test`, `npm run build` e `npm run dev`. Usar localhost ou HTTPS. A interface de captura não depende de uma página HTML separada.
- A execução local aprovou 123 testes, incluindo 14 novos [testes da central](../src/features/diagnostics/Diagnostics.test.tsx). A cópia com os quatro arquivos TypeScript do PR nº 1 em `7a26b8d` aprovou 231 testes incluindo os anteriores. As duas compilações e verificações de código passaram.
- O teste local do pacote compilado no Chromium usou uma entrada virtual silenciosa, permissão simulada e o processador de captura do projeto. Verificou ausência de solicitação automática, recusa e nova tentativa, calibração, liberação da entrada e retorno com tom e intervalo preservados. Conferência de largura em 1320, 768, 390 e 320 pixels. Os testes de nota e frequência usaram leituras controladas.
- A [bancada anterior](CAPTURA_GUITARRA.md) encontrou problemas de continuidade. Repetir o ensaio físico primeiro em 44,1 ou 48 kHz. Observar o repouso por 30 s, depois três voltas da guia sem tocar e cinco palhetadas isoladas por corda. Registrar omissões, duplicações, oitavas, saturação e lacunas individualmente. Não usar os resultados sintéticos como evidência de precisão da MOSAIC.
