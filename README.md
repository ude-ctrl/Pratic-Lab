# PraticLab

Plataforma de estudo e prática para quem quer **aprender a tocar, evoluir musicalmente e se divertir com a guitarra**.

A [diretriz de produto e engenharia](docs/DIRECAO_PRATICLAB.md) orienta o trabalho dos agentes e a investigação do reconhecimento de notas.

## Proposta

A plataforma é destinada ao guitarrista autodidata que já consegue acompanhar cifras e tocar músicas simples, mas ainda não compreende de forma organizada teoria, braço, harmonia, escalas e improvisação.

O objetivo é transformar conhecimento fragmentado em autonomia musical: ver, ouvir, compreender e aplicar cada conceito diretamente na guitarra.

## Estrutura principal

- **Estudo:** diagnóstico opcional, mapa de lacunas, conteúdos guiados e navegação livre.
- **Praticar:** sessões de treino, braço e escalas, harmonia, dicionário de acordes e bases para tocar junto.

Não haverá conta, bloqueio de conteúdo ou acompanhamento permanente de progresso na primeira versão. O aluno poderá abrir qualquer conteúdo ou ferramenta diretamente.

## Público inicial

Guitarristas que:

- já leem cifras;
- conhecem acordes básicos;
- conseguem acompanhar músicas simples;
- estudaram assuntos isolados;
- sentem dificuldade para relacionar acordes, escalas e braço.

Uma trilha totalmente iniciante poderá ser adicionada futuramente dentro do modo Estudo.

## Direção técnica

Arquitetura planejada:

- React;
- TypeScript;
- Vite;
- GitHub Pages;
- PWA;
- áudio carregado sob demanda;
- preferências técnicas salvas apenas no dispositivo.

## Estado atual

F0 implementada e F1 disponível para homologação: lição interativa de intervalos, áudio sintetizado e prática com contexto compartilhado. O núcleo musical parcial da F2 e a central experimental de diagnóstico de áudio estão reunidos nesta versão candidata. Veja a [estabilização](docs/ESTABILIZACAO.md) e a [validação da F1](docs/F1_INTERVALOS.md).

## Documentação

- [Visão do produto](docs/VISAO_DO_PRODUTO.md)
- [Arquitetura pedagógica](docs/ARQUITETURA_PEDAGOGICA.md)
- [Arquitetura técnica](docs/ARQUITETURA_TECNICA.md)
- [Auditoria do Piloto](docs/AUDITORIA_DO_PILOTO.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [Protocolo de desenvolvimento](docs/PROTOCOLO_DE_DESENVOLVIMENTO.md)
- [Roadmap do MVP](docs/ROADMAP_MVP.md)
- [Núcleo musical F2](docs/F2_NUCLEO_MUSICAL.md)
- [Central de diagnóstico](docs/CENTRAL_DIAGNOSTICO.md)
- [Estabilização e homologação](docs/ESTABILIZACAO.md)

## Executar e validar

Requer Node 24.

```sh
npm ci
npm run dev
```

```sh
npm run lint
npm test
npm run build
npm audit --audit-level=moderate
npx playwright install chromium
npm run test:browser
```

## Publicação

O workflow do GitHub Pages publica a partir da branch `main`, no endereço [PraticLab](https://ude-ctrl.github.io/Pratic-Lab/). O Vite gera arquivos sob `/Pratic-Lab/`. A validação deve aprovar auditoria de dependências, lint, testes, build e teste do pacote compilado em Chromium antes de publicar. Após o deploy, verificar o endereço público. A captura real da guitarra permanece experimental e não avalia pontuação.
