# Potê Batata Pro | Candidata para homologação

Base de referência histórica `2ff10f3` (17/11/2026), atualizada nesta auditoria pela branch derivada de `main` em `a7796e4` (18/11/2026). O pacote usa `firestore.hardened.rules` para os testes de cotas. A configuração de produção `firebase.json` continua apontando para `firestore.rules`.

A página pública respondeu por HTTPS com o cliente `v4-pulse-20261117`. O acesso de leitura ao inventário privado de contas e metadados foi bloqueado pela revisão automática. Os resultados de compatibilidade abaixo usam contas sintéticas no emulador. As regras realmente implantadas foram verificadas por API autenticada em modo leitura em 18/11: SHA-256 `35bdcf296a11528fe298420e0f56373fe36bb6ee948e9f6eef57eb6f7520224b`, idênticas ao `firestore.rules` de `main` antes da correção F02. As contas atuais não foram inspecionadas nem modificadas.

Na rodada final, a suíte local da beta passou 81/81. O Firestore Emulator registrou 3 testes aprovados com as regras de referência e 7 com a candidata, incluindo os subcasos de contas antigas. A coleta de preços ao vivo ficou fora da suíte local.

## Itens da auditoria

| ID | Estado | Evidência ou pendência de aceite |
| --- | --- | --- |
| F01 | Implementado | Cálculos e reconciliação de pagamentos cobertos pela suíte Node da beta. |
| F02 | Reforçada, backend confiável ainda pendente | Cada pedido que entra em produção exige baixa equivalente ao consumo de ingredientes/bebidas. Mantidas regras Firestore de revisão/pulso atômicos e bloqueio de estoque negativo. Testes Node e Emulator aprovados. Falta proteção autoritativa contra clientes modificados. |
| F03 | Parcial | Compras e ajustes preservam saldos pt-BR. O PDV rejeita valores inválidos sem gravar. Faltam os demais formulários. |
| F04 | Implementado | A suíte preserva markup personalizado e cobre cálculo para receitas novas. |
| F05 | Estorno auditado, dispositivo físico pendente | Conferência de cada ingrediente/bebida devolvido, quantidade e saldo recomposto; cancelamento por perda exige evento de prejuízo. Testes unitários aprovados. Falta teste real entre aparelhos e execução autoritativa. |
| F06 | Parcial — importações não financeiras grandes implementadas | Gravação progressiva segura de receitas, clientes e fornecedores em lotes de até 150 documentos/1,5 MB. Testes com 650 cadastros, falha após 150 e retomada idempotente; 360 cadastros em 3 transações no Firestore Emulator. Pedidos, estoque, financeiro, exclusões e mudanças de configuração acima de 290 seguem bloqueados para preservar atomicidade. Ver `F06_SAFE_BATCHES_20261118.md`. |
| F07 | Implementado | A suíte verifica a disponibilidade dos módulos essenciais. |
| F08 | Pendente | O gerador legado ainda serve de fallback. A remoção depende de validar a página-base e a galeria no fluxo normal. |
| F09 | Parcial | O PDV usa o parser financeiro compartilhado. Restam cálculos e conversões duplicados em outros módulos. |
| F10 | Migração segura implementada, aplicação em contas reais pendente | Backup V1 baixado/reaberto e conferido, todos os 19 grupos preservados inclusive FREE legado, cópia em lotes retomáveis, V2 parcial bloqueado e ativação só após conferência. Falha/retomada testada no Emulator; original V1 nunca apagado. |
| F11 | Parcial | A substituição de um cadastro sujeito a cota verifica o ramo de origem e o de destino. Falta consolidar o contrato de autorização para todos os serviços. |
| F12 | Parcial | Ativos têm pontos únicos de inserção e a inicialização offline está demarcada. Antes das mudanças funcionais, o HTML gerado ficou idêntico byte a byte. Outras substituições do monólito continuam no build. |
| F13 | Implementado | A sincronização incremental reconhece as novas chaves e a suíte verifica o retorno à leitura integral quando se perde um pulso. |
| F14 | Implementado | A suíte cobre renderizações sem emissão de mudança quando os dados ficam iguais. |
| F15 | Pendente | Falta versionar e limitar as dependências entre módulos globais. |
| F16 | Testado | A inserção em uma lacuna saturada com 311 receitas faz duas escritas. A lista inteira volta na ordem esperada e mudanças acima do limite são recusadas. |
| F17 | Parcial — 8 perfis Chrome Android emulados | 320, 360, 375, 390, 430 px, paisagem, tablet e desktop aprovados; 5 vendas PDV simuladas, zero vazamento pré-login ou overflow. Android OS nativo não homologado (AVD ausente e virtualização desabilitada). |
| F18 | Publicado nas regras; testado no Emulator | Inspeção autenticada das regras de produção mostrou proteção de coleções legadas para Free, idêntica à main em `a7796e4`; ataque SDK falhou no Emulator. Homologação em conta real ainda pendente. |
| F19 | Regras publicadas; testes de SDK no Emulator | Quotas por chaves canônicas já estão nas regras ativas. Testes Emulator rejeitam segunda receita Free e permitem Pro; validar fluxos reais, catálogo e tentativas alternativas antes de certificação comercial. |
| F20 | Proteções operacionais reforçadas, conciliação bancária pendente | A conclusão de venda de turno já encerrado agora aceita pagamento tardio e confirmação do pedido na mesma transação, sem duplicar recebimento. Repetições e pagamento previamente confirmado continuam negados. Mantidas validação de valores, turno, pedido, reembolsos e regras Firestore. Regressão completa e Emulator aprovados. Ver `F20_LATE_PAYMENT_SAFETY_20261118.md`. |
| F21 | Pendente | Falta inventariar ativos publicados e decidir a hospedagem do SaaS comercial. |
| F22 | Implementado | Engenharia de cardápio coberta pelos testes da beta. |
| F23 | Emulação de arquivo comprovada, físico pendente | Arquivo de backup JSON da conta correta aceito e arquivo de UID diferente recusado em Chrome headless com input de arquivo real. Backup/restauração de IndexedDB e dispositivo Android físico ainda pendentes. |
| F24 | Implementado com claim; homologação de dispositivo pendente | Conta ADM Google verificada recebeu `potebatataAdmin:true` no Firebase Auth; servidor e módulos de administração agora exigem claim assinada junto ao e-mail e provedor Google. Emulator rejeita mesmo e-mail sem claim ou claim em outra identidade. Backup e rollback preparados. Falta smoke test da central ADM no Android físico. Ver `F24_ADMIN_AUTH_20261118.md`. |
| F25 | Implementado | A suíte cobre apresentação de integrações e estados indisponíveis. |
| F26 | Implementado | Política local de galeria por 42 horas coberta pela suíte. |
| F27 | Parcial — latência/3G e offline emulados | Chrome DevTools simulou rede móvel lenta e perda de conexão, com layout preservado. Falta perfil de CPU/memória e medições de leituras reais no Firestore. |
| F28 | Testado localmente | Antes do login, pedidos e caixa começam zerados. O teste Chrome confere o estado real renderizado. O painel de simulação usa dados próprios. |
| F29 | Publicado/verificado, parcial | Workflow de regras `44224427191` aprovado no GitHub Actions; leitura autenticada do ruleset de produção e hash realizados. Nova proteção de saldo físico publicada em produção com release verificada por API e snapshot de rollback. |
| F30 | Implementado | Casos de isolamento e limpeza do Delivery cobertos pela suíte. |
| F31 | Parcial | Contrato do MaisDelivery tem testes locais. Falta homologar a integração com credenciais sandbox. |
| F32 | Adiado | Galeria continua local. |
| F33 | Parcial — concorrência/isolamento emulados | Duas sessões no Firebase Emulator concorrem por estoque; apenas uma gravação confirma. 8 perfis de Chrome touch testados. Falta homologar aparelhos reais e sincronização entre ramos. |
| F34 | Testado localmente | Fornecedores e Radar usam cache temporário, limite por aba, timeout e alternativas manuais. GPS exige ação explícita. Os testes usam respostas simuladas do Photon. |
| F35 | Parcial — fallback navegador testado | 8 perfis abriram com acessos externos bloqueados, sem erros JS reportados no fluxo simulado; Puppeteer Core versionado no CI. Login Google real e contingência completa de CDN ainda pendentes. |

## Aceite para implantação

1. Inventariar contas exclusivamente V1, documentos V2 antigos e contas acima da cota. Validar exportação e restauração num ambiente isolado antes de migrar dados. A proteção do V2 bloqueia a criação de uma conta vazia sobre dados existentes.
2. Validar o leitor das duas famílias de chaves e a sequência de ativação. O cliente publicado precisa reconhecer as chaves novas antes da primeira gravação canônica e as regras candidatas precisam estar ativas quando o cliente começar a substituir registros de cota.
3. Fazer login Google com perfis de teste Free, Pro, Pro vencido e administrador. Conferir estoque, cotas, sincronização, backup e recuperação usando a mesma versão de cliente e regras em homologação.
4. Guardar a versão do site, o conteúdo das regras em produção e o ponto de recuperação dos dados. Após homologar, verificar o deploy e repetir os testes essenciais no ambiente publicado.

Para evidências de auditoria F18/F19/F02/F20/F29, hashes efetivos, bateria de testes e rollback, consulte `SECURITY_AUDIT_20261118.md` (atualizado após o deploy de regras).

## Atualização complementar — 18/11/2026
Relatório financeiro das franquias: botão Relatório somente em conta de franquia Potê Batata ativa na Central ADM; gráficos de vendas/recebimentos/despesas semanais e mensais, métodos de pagamento, estornos, despesas e resultado estimado. Dados consultados por unidade, sem compartilhamento entre franquias. Documento técnico: F02_F05_F10_F20_FRANCHISE_20261118.md.

## Laboratório contínuo de QA mobile — 18/11/2026
Regressão de navegadores e Firebase Emulator automatizada para cada novo push no GitHub, com bloqueio antes da publicação GitHub Pages caso os testes mobile falhem. Resultado local: oito perfis Chrome com touch, cinco vendas automáticas e oito cenários do painel de franquia; 10/10 testes de referência e 10/10 de regras candidatas.
Correções financeiras adicionais: calendário de Brasília nos gráficos diários e proteção contra contagem dupla de recebimento tardio. Detalhes em MOBILE_QA_20261118.md. Esta emulação não substitui Android OS nem backend antifraude.
## Cloudflare Workers — prova de conceito operacional, sem ativação (18/11/2026)

Foi preparado em workers/antifraud um Worker para validar login Firebase e calcular baixa de estoque no servidor, executando produção/cancelamento com transações Firestore idempotentes (estoque, pedido, movimentos, guarda/pulso, auditoria). A versão não muda a interface do sistema oficial nem as regras Firestore vigentes. O interruptor ENABLE_WRITES permanece FALSE.

Validação local: código compilado por Wrangler, endpoint /health HTTP 200 e operações de escrita bloqueadas HTTP 423; 19 testes Node de JWT com assinaturas RSA, concorrência entre clientes, falta de estoque, cancelamento, idempotência e Firestore REST passaram. Fluxo de produção real e conta Cloudflare não foram ativados porque o Wrangler ainda não está autenticado nesta máquina e a conta de serviço do Google não foi configurada como Secret.

O Worker também permanece limitado para o caso de planos Free e exige contas Pro/franquia legítimas; o fluxo de clientes Free não foi afetado. Ainda é necessário vincular a conta Cloudflare Free, homologar contra Firestore real em ambiente de teste, integrar chamadas do aplicativo e então bloquear escrita direta do cliente em regras Firestore, com rollback. Não há custo mensal adicional ativado.

## Ponte de integração pronta (ainda desativada)
O frontend possui `worker_bridge.mjs` com autenticação Firebase, sincronização prévia, UUID persistido em retries, falha fechada e reload V2 após confirmação de produção/cancelamento. Em `firebase_integration.js`, `CLOUD_WORKER_ACTIVE=false` impede sua execução em contas reais. `test_worker_bridge.mjs` validou as respostas, timeouts e duplicidades. O Firestore Emulator passou os testes transacionais de estoque e concorrência em duas regras distintas. **O teste REST de transações na versão Java do Emulator não é confiável** por falha de interpretação de BYTE_STRING; REST é validado em unitários simulados, e Firestore SDK valida transações reais do emulator. Para ligar produção ainda são necessárias credenciais de servidor, testes REST reais em ambiente isolado e regras Firestore que proíbam bypass do cliente. Ver `CLOUDFLARE_BRIDGE_STAGING_20261118.md`.

## Log Mestre — V6 / Cardápio Digital — 24–25/11/2026

Repositório canônico: `pixmcp-cloud/pote-batata-pro-v6-site`, branch `main`. Este arquivo conserva o nome histórico EXECUTION_MASTER_V5.md para preservar o histórico; novas alterações pertencem à V6. Não editar Floot nem contratar serviços adicionais sem solicitação. Prévia: https://pixmcp-cloud.github.io/pote-batata-pro-v6-site/cardapio/ .

- Central de Operações: card Cardápio ao lado de Hub Delivery; gestão e publicação por loja autenticada, com slug exclusivo, seleção de produtos e preços. PRs 22–23.
- Oito imagens oficiais de alimentos, incluindo carne/cheddar, cachorro-quente e pizza; WebP local. PRs 23–24. Ficha de ingredientes recolhida em Ver detalhes, publicação opcional somente dos nomes, sem custos/quantidades. PRs 25–26. Combos retirados do cardápio público, preservados no PDV. PR 27.
- Artes locais de refrigerante lata e água mineral, ficha de bebidas com sabores e temperatura em vez de ingredientes de lanches. PRs 28–31. Gelado (padrão) ou Fora do gelo, sem opção redundante. Sabores Cola, Guaraná, Laranja e Soda; Normal/Zero por SKU, opções sem disponibilidade desabilitadas, preço e identificação da variante na sacola.
- Capa 16:9, abertura CARDÁPIO alternada com cada foto do catálogo; arte dourada 3D enviada pelo proprietário, recorte com topo preservado, vapor animado em quatro camadas. Regra por loja: fotos publicadas do próprio catálogo, sem fotos Potê em lojas comuns; imagens locais JPEG/PNG/WebP compactadas e publicadas mediante confirmação. Sem fotos, permanece a abertura. PR 32.
- Refrigerante 600 ml: nova arte azul REFRI local WebP 256x256, grupo em Bebidas, preço de referência normal R$ 9 e zero R$ 10 (catálogo operacional existente), opções por sabor e versão, Gelado/Fora do gelo. Soda normal demonstrativa; Zero Soda bloqueado quando não cadastrado. Não altera estoque nem preço de SKU real, não cria compra ou venda. Foto gerada genérica, sem marca Pepsi.
- Qualidade: deploys anteriores 45535676229 e 45536060284 bloqueados por navegação Chrome após fechar sacola. PR 31 corrigiu barras fixas, toast e teste real de toque. Merge 55f4cb0c572a4b571737decf7720fede77f2b3a1; teste Chrome em cinco larguras aprovado, publicação posteriormente visualizada pelo proprietário. PR 32 reúne refinamentos, multi-loja e bebidas. Testes anteriores da PR 32 até commit 626c47231ded73763df43701bd4953b3c70533ab aprovados em cardapio/session-isolation/firestore-emulator; a revisão com 600 ml requer nova validação e deploy. Não declarar publicada antes de verificar o workflow final e URL.
- Pendências: estoque exibido na loja é o estado da última publicação (booleano por variante, sem divulgar quantidades); sincronização em tempo real e reserva transacional, checkout real, homologação de contas/lojas reais e dispositivo físico permanecem pendentes. Não alterar dados privados ou regras Firestore para esta entrega. Sem custos adicionais planejados.

## Cardápio V6 — confirmação e água (25/11/2026)
Modal aprovado: X fixo cancela os itens ainda não confirmados, Adicionar prepara a seleção e Confirmar grava uma única vez na sacola e fecha; Confirmar direto também inclui seleção válida. Cabeçalho/rodapé fixos fora da rolagem. Água mineral agrupada por volume com seletor Sem gás/Com gás; SKU e preço próprios (demonstração R$4/R$5 por 500 ml), bloqueio de variante sem estoque publicado. Sem pedidos reais, cobrança ou alteração do estoque. Correção em PR independente da arquitetura de planos.

## Cardápio V6 — remoção visível na sacola (25/11/2026)
Diagnóstico: lista flexível de produtos e formulário com rolagens independentes comprimiam as linhas em telas móveis, escondendo Remover. Correção: uma única rolagem abaixo do cabeçalho, itens sem compressão, botão vermelho Remover por linha, atualização imediata dos totais e aviso. Teste Chrome inclui hit-test real e remoção de duas águas com gás, preservando os outros itens. PR separada; publicação somente após testes.

## Cardápio V6 — engrenagem e gestão da vitrine (25/11/2026)
Engrenagem ao lado de Compartilhar abre menu do lojista: link, visibilidade de produtos, publicação/detalhes, marca. Encaminha ao painel autenticado do próprio PDV, inclusive a partir de loja pública; valida proprietário do slug. Alteração de link por transação Firestore, novo endereço livre e desativação do anterior atômicos, sem apagar dados privados. Busca, seleção em massa, ocultar por desmarcação e republicação, aviso de ingredientes, atualização e retirada do ar. Não há alterações de regras nesta etapa. Ocultar todos exige retirar do ar, porque publicação vazia não é aceita. Testes Chrome e revisão de acesso; não confundir com checkout real ou publicação já confirmada.

## V6 — Oferta de conversão FREE (25/11/2026)
Oferta interna premium após carregamento de sessão Google FREE: 30 segundos de regressiva, X liberado ao final; pode sair da conta a qualquer momento. Exibição única por sessão no navegador, sem repetir em navegação/refresh, novo login após logout reexibe. PRO, teste ativo, vitalício, franquia e ADM isentos. CTA WhatsApp oficial, sem cobrança automática nem preço inventado. Benefícios apresentados sem prometer recursos ainda em homologação. Sem anúncios externos, dados adicionais ou créditos IA. Teste de regressiva, troca de sessão e ativação PRO incluído. Implementação candidata separada da mudança estrutural FREE/PRO.

Revisão aprovada da oferta FREE: substitui os 30s por 15s no primeiro acesso identificado neste navegador, 10s nos logins seguintes e 5s a cada 50 cliques válidos de interação. Campanhas rotativas; cliques sintéticos, propaganda, controles desabilitados e digitação não contam. Oferta recorrente fica pendente até a Home sem modal ou bloqueio de sincronização, nunca interrompe pedidos/caixa. Contador local por sessão/conta; sem rastreamento externo, sem cobrança. PRO, franquia, ADM e licenças ativas isentos. Primeiro acesso não é sincronizado entre dispositivos.

## V6 — publicação e APK (25/11/2026)
PR 37 aprovada e integrada em 8b34afd; QA sessão, cardápio e Firestore passaram. Deploy Pages 45547528344 falhou no contrato de bootstrap por marcador de cache do login: o teste da oferta 15/10/5s passou, mas o novo sufixo havia removido a referência à moderação por UID. Corrigido marcador preservando moderation-20261121 e acrescentando free-offer-2; sem redução de testes. Firebase Hosting oficial pdv.livresom.com ainda não atualizado: Desktop Commander atingiu cota mensal, ferramenta instruiu não repetir/reconectar. Floot Potê Batata Pro 0ac73184-2ba0-41f8-9a16-fd1d03017e6d publicado em batata.floot.app desde 21/11; OfficialPdvFrame carrega exclusivamente pdv.livresom.com. APK instalado via WebAPK/PWA é contêiner do mesmo domínio, não uma cópia dos módulos. Floot informa 2/2 builds nativos gratuitos restantes até 01/12; não gastar uma compilação de versão funcionalmente antiga nem mudar origem de autenticação. Prioridade: confirmar deploy GitHub, publicar Firebase Hosting a partir do commit homologado e validar login FREE/PRO, cardápio e atualização no APK existente; se necessário, build Android após paridade. Nenhum serviço pago, mudança de banco ou regra de segurança.

## V6 — correção imediata FREE e Ver meu cardápio (25/11/2026)
Capturas do lojista mostram UI anterior com troca livre e Lancheria disponível, porque PR38 não foi implantada (regras novas exigem Firebase Hosting/Firestore). Correção compatível com regras atuais: bloqueio no cliente por segmento comercial existente e escolha guardada por UID no navegador; Lancheria sempre PRO, PRO/ADM preservados, sem novos campos Firestore ou dados apagados. Bloqueio definitivo contra SDK/alteração de dispositivo ainda requer PR38 e regras de servidor. Botão Ver meu cardápio abaixo da demonstração em todos os segmentos: verifica dono, segmento e publicação atual; abre catálogo real, não demonstração, ou abre gerenciador com aviso. Slug separado por UID/segmento, migração do link legado somente se o catálogo for do mesmo ramo; não sobrescrever cardápio de outro segmento. Links personalizados desconhecidos em outro aparelho exigem informar o slug. Testes de acesso e catálogo adicionados. PR38 deve ser reconciliada com esta correção antes de ativação.

## V6 — atalhos acionáveis na vitrine interna (25/11/2026)
Substituídos rótulos sem ação Vitrine Pública Simulada / Configure o WhatsApp em Marca por botões Configurar/Editar WhatsApp (abre Marca e focaliza brandPhone), Editar identidade da loja e Configurar cardápio (gerenciador autenticado). Mesmo componente atende todos os segmentos; sem alterar dados ou regras. Teste de contrato do cardápio ampliado. PR39 integrada em 6733794 após três checks aprovados; nova correção independente.


## V6 — artes do Negócio e seis segmentos (25/11/2026)
Artes aprovadas pelo proprietário: Negócio (loja/PDV/gráficos), Batataria, Pizzaria, Hamburgueria, Hot Dog, Lancheria e Pastelaria. Sete WebP próprios de 720×540, cerca de 335 KB no total, em `assets/generic/business-*.webp`, já incluídos pela cópia recursiva existente do build. Card da Central usa imagem independente do ramo; seletor e banner de universo usam as capas correspondentes. Cache do JS versionado; teste de integridade das imagens e renderização acrescentado a `test_business_setup.js`. Preservados identidade/logos, receitas, estoque, regras FREE/PRO/ADM, banco e layout. Sem Floot, serviços pagos ou mudança de Firestore. Base anterior: `0d1ae6b9c9429e8e3c77613c1c058b165f26e601`. A validação de CI e deploy Pages deve ser conferida após a integração; Firebase Hosting oficial depende de implantação própria.

## V6 — Card Negócio: layout aprovado (25/11/2026)
- Central de Operações: título ampliado e centralizado no bloco esquerdo superior, linha dourada e identificação do ramo ampliada no rodapé; imagem oficial do segmento ativo à direita. Sem segmento: arte genérica Negócio.
- Seis capas reaproveitadas da PR #41, sem alterações de marca, permissões, dados, estoque ou demais cards. CSS responsivo e versões de JS/CSS alteradas para evitar cache antigo.
- Regressão em test_business_setup.js: seis ramos, fallback e troca de imagem/texto. Homologação CI e deploy pendentes no momento deste registro.

## V6 — auditoria do teclado contextual (25/11/2026)
- PR #42 integrada à main em 3a563ba após os três checks aprovados; publicação Pages em acompanhamento.
- Erro reportado: Instagram abre teclado numérico. Causa: regex antiga aceitava fragmentos gram, pix, stock, payment, time etc. Falsos positivos também em chave PIX do motoboy, referência de pagamento ADM, nomes de fornecedores em entradas de estoque, observações de perdas e motivo de ajuste.
- Classificação passa a usar metadados explícitos, tipos nativos e identificadores específicos; texto por padrão, telefone e valores preservados. Instagram recebe inputmode text explicitamente. Cache JS versionado. Teste de regressão ampliado; sem alterações de persistência ou regras.

## V6 — marca comercial PDV MULTIVERSAL (25/11/2026)
Identidade aprovada: PDV MULTIVERSAL — Todos os segmentos. Uma única plataforma. Emblema preto metálico PDV com MULTIVERSAL. Login, título, metadados, menu e card Caixa PDV ajustados. Card Meu Negócio, rótulo RAMO acima do segmento em caixa alta, foto oficial do segmento mantida. Contas e marca Potê Batata da matriz/franquia preservadas. PR #43 de teclado integrada em 8d4a0aa. Não renomear repositório, domínio, chaves de persistência ou arquivos históricos. QA e publicação a verificar.

### V6 — correção de publicação MULTIVERSAL (25/11/2026)
PR #44 integrada em acaf857; deploy 45559555758 interrompido por teste de contrato visual que exigia a URL literal do PNG antigo. O teste de marca, ícones e metadados passou. Atualizado contrato para exigir o SVG MULTIVERSAL versionado no código-fonte e HTML gerado e verificar o texto da arte, preservando as demais assertivas de PDV, acesso, relatórios e PNG PWA. Sem remoção de testes ou alteração operacional. Nova publicação a conferir.

## NÚCLEOBIT — identidade institucional aprovada (26/11/2026)

- Marca institucional aprovada: NÚCLEOBIT, sem TECH. Conceito: núcleo da inteligência digital; software, IA, automação e plataformas digitais. Slogan sugerido: “O núcleo da inovação digital.”
- Domínio pretendido oficial: nucleobit.com.br. Proprietário informou pedido de registro aceito pela Hostinger em 25/11/2026 às 23:40 (Brasília); ativação, titularidade final e custo efetivo ainda não confirmados.
- Identidade visual aprovada em 26/11/2026 às 01:11 (Brasília): monograma circular NB conforme imagens enviadas pelo proprietário. Versão 2D institucional em preto, azul royal, branco e aro dourado; versão premium emblema dourado 3D; versão animada para vinhetas. Preservar desenho, geometria, cores e proporções da referência aprovada, não das versões rejeitadas.
- Referências da conversa: 1001899325.jpg (2D), 1001899324.jpg (3D), 1001899334.gif e 1001899335.mp4 (mídias animadas). Arquivos binários não adicionados ao GitHub neste registro. Paleta hexadecimal e manual vetorial ainda não homologados.
- PDV MULTIVERSAL e Brasil Infláveis mantêm suas marcas de produto. NÚCLEOBIT é a marca institucional pretendida do ecossistema. Não alterar domínio, DNS, repositório ou produção sem autorização e homologação.
- INPI pendente de verificação. Monitoramento de unctus.com.br permanece independente, sem compra automática.

### Voice Studio e Brasil Infláveis — decisões recentes
- ElevenLabs Starter: primeira geração e download de MP3 confirmados pelo proprietário. Nome personalizado, prévias em português sem débito de IA COIN, cache por voz e proteção contra duplicidade. PR #59: favoritos locais por conta/navegador e 11 frases neutras sorteadas na primeira amostra, reutilizada posteriormente. Integração à main e quatro checks aprovados reportados na conversa; publicação e primeira execução real dessa revisão ainda não verificadas neste registro. Piloto restrito ao ADM; clonagem exclusiva do ADM, liberação comercial pendente.
- Brasil Infláveis: reaproveitar Voice Studio e assinatura existente, adaptando autenticação e carteira. Tostão Promo vale metade do Coin comercial (2 Promo = 1 Coin). Proposta de 1–5 Coin para 15–75 segundos, preço e pagamento misto não homologados. Repositório do Brasil Infláveis ainda não acessível pela conexão anterior; integração não executada. Fluxo: GitHub primeiro, sincronização posterior no PC, testes e publicação autorizada.
- Nenhuma contratação adicional, migração ou alteração de código efetuada neste registro.

## NÚCLEOBIT — nova marca PDV e execução por etapas (26/11/2026)

- Nome comercial confirmado pelo proprietário: **PDV NÚCLEOBIT**, substituindo PDV MULTIVERSAL. NÚCLEOBIT é a marca institucional; Brasil Infláveis mantém a marca própria. Instagram institucional: https://www.instagram.com/nucleo.bit/.
- Preservar repositório, histórico, identificadores internos, banco, contas, permissões e domínio operacional atual. Mudança pública de marca deverá ser homologada em branch antes de publicação. Não renomear infraestrutura por consequência automática da marca.
- Voice Studio Brasil Infláveis: política isolada de Tostões em `feat/brasil-inflaveis-voice-tostao`, commit `5825c5634d94df01ab100d15dcae8ef1519f7bf8`; 107 verificações puras aprovadas antes dos commits. Tarifa e pagamento misto propostos, integração D1 e provedor pendentes. Repositório original do Brasil Infláveis ainda indisponível; Desktop Commander atingiu limite mensal. Sem contratação adicional.

### Sequência proposta, uma ação por autorização
A01 — registrar identidade, Instagram, decisões e plano neste log (concluída com este commit).
A02 — inventariar ocorrências de PDV MULTIVERSAL, arquivos visuais, metadados, títulos, login e testes, sem mudar código.
A03 — adaptar marca pública para PDV NÚCLEOBIT em branch isolada, preservando a identidade visual aprovada e os identificadores técnicos.
A04 — testar regressões e gerar prévia para aprovação, sem publicação oficial.
A05 — verificar domínio institucional e preparar arquitetura de domínios/subdomínios; não alterar DNS sem autorização.
A06 — preparar contrato de serviço de voz compartilhado entre produtos, isolamento de contas, cotas e custos.
A07 — ampliar testes e homologação da carteira Tostão em ambiente isolado.
A08 — recuperar e disponibilizar o código original do Brasil Infláveis em GitHub privado quando acessível, com backup e sem deploy.
A09 — integrar Voice Studio no Brasil Infláveis, usando a assinatura existente e carteira própria.
A10 — homologar e publicar separadamente cada produto somente mediante aprovação específica.

Ao concluir cada ação: informar resultado verificável, alterações, testes, impedimentos, custo adicional, próxima ação e oferecer Sim/Não para prosseguir. Não iniciar a próxima ação sem resposta afirmativa do proprietário.

### A02 — inventário da marca anterior (26/11/2026)

- Árvore Git de referência 04eb1aab1cfb7cc7273ee565c46ff7785a475dd6: 551 entradas, 528 arquivos, sem truncamento. Busca textual indexada não retornou resultados; auditoria por leitura direta de arquivos relevantes e histórico das PRs #44 e #45. Não se afirma varredura textual exaustiva dos 528 arquivos.
- Referências confirmadas: make_beta.py (login, título, cabeçalho, metadados OG, descrição, favicon, manifest e versões de cache); source/pote_app_base.html linha 368 (arte versionada do card Caixa PDV); business_setup.js linhas 117–126 (favicon, menu ADM e rodapé); floating_menu.js linha 17; business_setup.css linha 148 (comentário); assets/brand/manifest.webmanifest (nome PWA); assets/brand/pdv-icon.svg e pdv-share.svg (textos/arte antiga); render_multiversal_brand.py (geração 64/180/192/512 PNG e JPG de compartilhamento a partir dos SVGs); .github/workflows/deploy.yml (geração e testes); test_business_setup.js, test_pdv_brand.cjs e test_pdv_visible_contract.cjs (contratos de marca/cache).
- build_hosting.py usa receita de deploy.yml; manter compatibilidade do build. README.md e firebase.json não apresentaram as expressões pesquisadas na leitura direta. Arquivos raster de marca existem na árvore, não inspecionados visualmente; regenerar conforme arte aprovada. Preservar nomes internos, domínio atual, projeto Firebase, carteira, estoque, autenticação, rotas, identidade do lojista e marca Potê Batata/franquias. Manter registros históricos MULTIVERSAL.
- Atenção: descrição SEO aparece em duas inserções do gerador; revisar duplicação. Atualizar testes de marca de forma específica, sem retirar verificações de segurança, gráficos ou PDV. Cache precisa ser versionado. Não inventar/recriar o monograma aprovado: originais binários precisam estar acessíveis para aplicação visual fiel.
- Resultado A02: inventário técnico direcionado concluído, cobertura textual integral e inspeção de arte binária ainda não comprovadas. Nenhuma mudança funcional, publicação, deploy manual ou contratação. Próxima ação A03 somente após Sim: implementar marca em branch isolada, com verificação adicional de ocorrências e arte disponível.


### A03-A05 - PDV NucleoBit / Hostinger (2026-12-01)

- Proprietario confirmou nucleobit.com.br como dominio oficial. nucleobit.com e externo; nao alterado. Plano Unlimited existente; novo site PHP/HTML criado sem compra. Brasil Inflaveis e dominio legado pdv.livresom.com preservados.
- Branch isolada release/nucleobit-20261201 a partir de b35437cec18cbc150925d2d17104434f17e8333f. Marca textual NUCLEOBIT nos SVG, manifesto, login, menu e testes; geometria anterior mantida (originais NB aprovados indisponiveis nesta sessao). Metadados OG e cache atualizados para o novo dominio. Build local suporta comandos Node e fallback resvg quando Cairo nao esta instalado.
- Build aprovado: 135 copias, 251 arquivos, 892 itens Garimpo, 12/12 testes de voz/politica, cardapio, marca, business setup e contrato visual aprovados. ZIP SHA256 D5EF064C0CE20089BD6E49C15525FDFBD24733325F45ECB473EE14650B7D8746.
- Commander: Hostinger upload 100%, painel informou site pronto. HTTPS em nucleobit.com.br: raiz, beta.html, cardapio/, manifest, voice_ai.js e firebase_app.mjs HTTP 200 e bytes iguais ao build local. JPEG OG HTTP 200 com bytes diferentes (possivel otimizacao de imagem; verificar dimensoes). Novo site, nenhum site anterior listado nesse dominio para sobrescrever. ZIP local preservado; nao houve backup remoto anterior. Nenhuma alteracao de dados, regras ou monetizacao.
- PENDENCIA: Firebase Auth authorizedDomains consultado no endpoint publico do projeto potobatata-b71f3; novo dominio ainda ausente. Google login nao homologado. Workers possuem ALLOWED_ORIGINS legado; verificar CORS e acesso sem ativar cobrancas. Nao declarar homologacao comercial completa. Proximo passo: incluir dominio autorizado via console Firebase, testar login e integracoes, corrigir MIME/preview se necessario; manter legado. Nenhuma despesa adicional autorizada ou contratada.

#### Complemento de homologacao Hostinger / Firebase Auth (01/12/2026)

- Console Firebase: nucleobit.com.br adicionado aos dominios autorizados; consulta independente Identity Toolkit confirmou AUTH_DOMAIN_CONFIRMED=True e LEGACY_PRESERVED=True. Nao foram removidos dominios nem alteradas regras/dados.
- Detectado MIME incorreto text/plain em .mjs e .webmanifest. Criado hostinger.htaccess (modelo versionado); aplicado como public_html/.htaccess no novo site via Commander, sem sobrescrita de arquivo preexistente indicada. Reteste HTTPS: raiz, beta.html e cardapio/ HTTP 200, no-store/nosniff; .mjs HTTP 200 application/javascript, cache 300s e CORS; manifest HTTP 200 application/manifest+json. JPEG OG HTTP 200 image/jpeg, 1200x630.
- Tela real do Chrome exibiu PDV NUCLEOBIT e botao Google. Clique nao comprovou conclusao de OAuth; teste isolado Chrome headless nao disponibilizou endpoint CDP. Nao homologar login de ponta a ponta, sincronizacao de dados, CORS dos Workers, APK ou monetizacao. Manter branch de release ate validar integracoes. Proximo passo: diagnostico JS em navegador limpo, login Google com conta QA autorizada, verificacao de Worker/CORS e regressao sem alterar dados reais. Custo adicional R$0.

### A05.1 - Homologacao de dominio e contratos (01/12/2026)

- Somente Desktop Commander. Base 88c86a492892123e057a5c5591f2eba0cf2d781c. Hostinger preservada; nenhum pedido, pagamento, registro comercial ou geracao de voz real.
- Chrome real em perfil isolado, site publicado: test_v5_browser_smoke.cjs com POTE_TEST_URL=https://nucleobit.com.br/ aprovado em 320/375/412/834/1366px; zero excecoes JS, console errors, HTTP errors e falhas de rede; gate Google preservado e V5 carregada.
- test_nucleobit_public_deploy.cjs: sete recursos HTTPS 200; seis comparacoes byte a byte com build local; MIME/caches/nosniff conforme .htaccess; JPEG valido (CDN otimiza imagem); Firebase Auth autorizou dominio novo e legado. test_nucleobit_oauth_browser.cjs: clique real no Google chegou a accounts.google.com/v3/signin/identifier sem erro JS; sem inserir credenciais, consentir ou efetuar login de conta real.
- 15 contratos iniciais: 14 aprovados; test_security_contract.js exigia V1/V2 removidas por corte V5. Corrigido teste legado para exigir bloqueio V2 e uso V5; regras Firestore inalteradas. Reteste legado, V5 e contrato F05 aprovados. Auth V5 e isolamento por UID em memoria, menu publico, limites FREE, cancelamento/estorno, guards, caixa e sequencia de pedidos aprovados.
- Browser local isolado: cardapio 320/375/430/834/1366 (busca, adicionais, agua com/sem gas, confirmacao/cancelamento, sacola/remocao, entrega); Caixa visivel, guiado, vendas automaticas, recuperacao mobile aprovados. Dados ficticios, sem checkout real.
- Origens permitidas adicionadas de forma aditiva em tres configs Worker, voice_backend/server.mjs e voice_pilot.mjs. Mantidos flags, claims, UID, licencas e bloqueio de escrita; nenhuma implantacao remota do Worker. 65/65 testes Worker locais, incluindo CORS novo, legado, rejeicao .com externo, acesso sem token e fail-closed; 12/12 testes policy de voz aprovados. Dependencias de cache npm offline. Health e OPTIONS remotos retornaram 403 em staging/live/QA inclusive origem antiga; nao afirmar que deploy ou integracao remota esta homologada. Flags frontend CLOUD_WORKER_ACTIVE e F05_INVENTORY_WORKER_ACTIVE permanecem false.
- APK PDV nao localizado em Downloads/repo pesquisados; adb indisponivel. Nenhum teste nativo nem alteracao Floot. Emulador Firestore completo nao executado nesta etapa; testes de regras versionadas e integracao simulada nao equivalem a producao. Login Google real completo e sincronizacao entre dispositivos exigem conta QA autorizada sem risco patrimonial. Proximo: homologar conta QA, diagnosticar 403 remoto (sem ativar recursos), testar APK e consolidar branch apenas apos verificacoes. Custo adicional R$0.

### A05.2 - Worker staging e compatibilidade Floot (01/12/2026)

- Commander exclusivo, base 4706ea8df3963caf983223984e3af5068f0c2ec7. curl.exe confirmou health staging HTTP 200, antigo CORS 204 e novo 403 origin_not_allowed; live F05 health 200 com escrita ja habilitada historicamente, antigo 204 e novo 403; QA health 200 readonly e rota de estoque 404. Os 403 generalizados da consulta Python anterior nao representavam a disponibilidade real.
- Wrangler autenticado, dry-run OK, staging anterior 8ca4ccd6-2cfa-4f66-ae76-2fe5f4f892ab. Deploy apenas staging via wrangler.voice-pilot.toml --keep-vars, versao 0da46f64-1dbd-4f4a-a0bb-d8d0f23c3253. Quatro bindings secretos preservados por nome, sem ler valores. Health estoque writesEnabled=false, voz scope adm-only e stockWrites=false; CORS OPTIONS para estoque e voz novo/legado 204, dominio externo .com 403; POST voz sem token 401 e estoque 423. Nenhuma chamada paga de voz, nenhum segredo rotacionado, nenhuma ativacao. Worker F05 live separado preservado sem mudanca porque ja possui escrita habilitada e o frontend oficial mantem flags false; QA separado tambem preservado.
- Floot publicado em batata.floot.app referenciava pdv.livresom.com, que ainda servia revisao antiga. Firebase CLI autenticado; backup integral do Hosting por clone live -> nucleobit-pre-20261201 (https://potobatata-b71f3--nucleobit-pre-20261201-kn2di7lx.web.app). Antes do deploy, raiz dos dois enderecos antigos e backup com SHA256 identico 96039af5a30e6e24b003ffd8f8215ebeb44a2300e56b89249f84210526db8942. Deploy --only hosting concluido com 244 arquivos (filtros Firebase); nenhuma regra, Auth ou Firestore publicada. Dominio legado preservado e atualizado ao build ja homologado na Hostinger.
- 15 verificacoes de paridade: raiz, beta, cardapio, firebase_app.mjs e manifest em pdv.livresom.com, web.app e nucleobit.com.br, HTTP 200 e bytes identicos ao build. Chrome real no dominio legado 5/5 resolucoes, sem erros, sem overflow, gate Google preservado. Floot navegador real em viewport 390x844: iframe legado carregou titulo PDV NUCLEOBIT, botao Google visivel, clique chegou accounts.google.com, zero pageerrors. Teste reproduzivel test_nucleobit_floot_browser.cjs. Nao foi gerado APK nem modificado projeto Floot; nao foi localizado APK PDV nem adb/emulador Android no PC. Teste web do wrapper nao equivale a instalacao nativa.
- Login Google chega ao provedor tanto no dominio novo como no wrapper; sessao completa com conta QA e sincronizacao real nao homologadas. Nao usar conta comercial/ADM para dados de teste. Proximo passo: teste em dispositivo Android real com conta QA autorizada, verificacao de sincronizacao e consolidacao de main com cuidado com deploy automatico. Sem compra, cobranca ou monetizacao nova; nenhum dado comercial alterado.

### A05.3 - Homologacao avancada e consolidacao oficial (01/12/2026)

- Commander exclusivo. Base 1fef69b27db85782e73f72c1242515e9a153fe06. Java 21.0.8 localizado no Android Studio; dependencias Firestore instaladas do cache npm offline. Emulador oficial local demo-pote-hardening, sem acesso ao banco de producao.
- Regras versionadas: 7/7 aprovados (auth E2E 44 verificacoes, 3 contas, 15 sessoes, 5 primeiros logins paralelos; estoque, concorrencia, offline e recuperacao, moderacao, carteira e cardapio). F05 cutover: 3/3 aprovados. Candidato hardened: 6 aprovados, 1 skip previsto, zero falhas; total 16 aprovados e 1 skip. Conflitos REST 409 de teste resolvidos com idempotencia. Nenhuma regra candidata publicada.
- Duas referencias residuais MULTIVERSAL no Voice Studio/carteira e comentario CSS corrigidos; cache de voice_ai.js versionado. Build 135 copias / 251 entradas, testes de marca, bootstrap e Creative Studio aprovados, 12/12 policy. Catalogo Garimpo anterior preservado do ZIP para evitar alterar precos incidentalmente.
- Backup local original ZIP preservado. Hostinger public_html: quatro arquivos substituidos (index.html, beta.html, business_setup.css, voice_ai.js). Firebase deploy --only hosting concluido (244 arquivos, 3 alterados enviados). Paridade byte a byte 15/15 (5 arquivos x 3 dominios), HTTPS, MIME e Firebase Auth confirmados. OAuth direto aprovado; wrapper Floot teve uma falha transitoria de abertura do popup, reteste aprovado sem erro JS. Sem credenciais inseridas, sem sessao completa Google de producao.
- Pipeline de deploy do piloto de voz passou a exigir workflow_dispatch manual, evitando redeploy/rotacao automatica de segredos ao consolidar main. Promocao solicitada pelo proprietario apenas por fast-forward, sem force; commit com skip ci para nao consumir minutos nem duplicar deploys ja testados/publicados pelo Commander. Confirmar hash remoto antes de declarar consolidacao.
- APK nativo/ADB e conta Google de QA dedicada indisponiveis; teste fisico Android e OAuth completo ainda pendentes. Nenhuma geracao de voz, compra, alteracao de banco, ativacao de monetizacao ou cobranca. Proximo passo: homologar em Android real com conta QA separada e recuperar artes originais NB.
