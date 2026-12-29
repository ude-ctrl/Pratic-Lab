# Consolidação e estabilização (29/12/2026)

## Objetivo e escopo

Recuperar o carregamento do site público, resolver os avisos da auditoria das dependências e reunir as duas frentes já desenvolvidas sem modificar as regras pedagógicas ou liberar avaliação automática do instrumento.

- Base pública anterior: `875978b60dfdc5ef29670427a0cb557ca2629068`.
- Central de diagnóstico, incluindo a direção de produto, palhetadas e captura: `b35df4c62fb6c63574683f1a66ca7c750827f2cd`.
- Núcleo musical parcial da F2 (PR nº 1): `7a26b8d19e9236d5932be5ec7ddca954c59d9a1c`.

As duas linhas de histórico devem ser preservadas. O PR nº 1 e as branches anteriores não serão excluídos ou fechados antes de concluir a revisão da consolidação.

## Correções

1. O HTML publicado em `/Pratic-Lab/` referenciava os recursos em `/guitalao-web/`, causando uma tela branca. O Vite passa a usar `/Pratic-Lab/`. O nome do pacote acompanha a marca PraticLab, já presente na central.
2. Atualização compatível do lockfile, sem `--force`. O relatório anterior apontava dez vulnerabilidades (uma crítica em cross-spawn e nove moderadas nas ferramentas de desenvolvimento). A nova auditoria local retornou zero apontamentos após as atualizações e a inclusão do Playwright.
3. Os workflows de validação e publicação passam a exigir auditoria de dependências e testes em Chromium do pacote compilado. Playwright é uma dependência exclusivamente de desenvolvimento; não compõe o bundle entregue ao usuário. A URL de teste é o caminho real do repositório, independente do valor declarado no Vite. São verificados carregamento, navegação, persistência do contexto musical, acesso e recarregamento da central e reprodução/parada lógica do WAV em três larguras de tela.
4. O estado da F1 é harmonizado na documentação: existe experiência funcional e confirmação anterior do player WAV no Edge, mas não há homologação integral registrada.

## Evidências locais

- Node 24.
- Instalação, lint, Prettier, 231 testes em 9 arquivos e build de produção aprovados.
- `npm audit --audit-level=moderate`: zero vulnerabilidades conhecidas no relatório da execução.
- O HTML compilado referencia JS e CSS em `/Pratic-Lab/assets/` e os arquivos existem no pacote.
- A instalação do Chromium de teste no executor local foi bloqueada pelo acesso ao CDN. A verificação real dos testes de navegador fica condicionada ao CI do PR; não foi homologada localmente.

## Critérios de aceite e publicação (pendentes)

- Aprovação de todos os passos do CI do commit candidato (incluindo Chromium).
- Revisão do PR consolidado e autorização expressa de publicação. O merge na main dispara GH Pages.
- Após o deploy, verificar diretamente a entrada pública, o carregamento dos assets, links hash e as rotas Estudo, Praticar e Diagnóstico de áudio.
- Verificação visual em desktop e celular, audição em navegador e homologação da F1.
- A central continua experimental, sem pontuação. Realizar o [protocolo da MOSAIC via USB](CENTRAL_DIAGNOSTICO.md), com silêncio, guia isolada e palhetadas por corda; não inferir desempenho físico dos testes sintéticos.

A F2 ainda não contempla acordes, escalas, campo harmônico e afinações. A próxima etapa de desenvolvimento exige critérios próprios, após a estabilização e a homologação pertinentes.
